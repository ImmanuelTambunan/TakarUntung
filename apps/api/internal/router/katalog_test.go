package router

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/handlers"
)

func TestNormalisasiWhatsapp(t *testing.T) {
	cases := map[string]string{
		"0812-3456-7890":    "6281234567890",
		"+62 812 3456 7890": "6281234567890",
		"812345678":         "62812345678",
		"6281234567890":     "6281234567890",
		"12345":             "",
		"0812":              "",
		"44 7700 900123":    "",
	}
	for in, want := range cases {
		if got := handlers.NormalisasiWhatsapp(in); got != want {
			t.Errorf("NormalisasiWhatsapp(%q) = %q, ingin %q", in, got, want)
		}
	}
}

// KTL-01: katalog publik tanpa login, hanya harga jual yang tampil.
func TestKatalogPublik(t *testing.T) {
	r := setup(t)
	anon := &client{t: t, r: r}

	// Katalog demo aktif dan tidak membocorkan HPP/margin.
	k := anon.do("GET", "/publik/katalog/keripik-bu-sari", nil)
	expect(t, "KTL-01 katalog demo", k, 200)
	produk := k.data()["produk"].([]any)
	if len(produk) != 4 {
		t.Fatalf("KTL-01: %d produk, ingin 4", len(produk))
	}
	raw := strings.ToLower(toJSON(k.Body))
	for _, rahasia := range []string{"hpp", "margin", "resep", "laba", "usaha_id"} {
		if strings.Contains(raw, rahasia) {
			t.Errorf("KTL-01: respons publik memuat %q", rahasia)
		}
	}
	if k.data()["usaha"].(map[string]any)["whatsapp"] != "6287859409481" {
		t.Error("KTL-01: nomor WhatsApp tidak dikirim")
	}

	sari := login(t, r, "sari@contoh.id", "rahasia123")
	pid := findID(t, sari.do("GET", "/produk", nil).list(), "Stik Tempe Balado")

	// Produk yang disembunyikan tidak tampil.
	expect(t, "sembunyikan produk", sari.do("PUT", "/produk/"+pid, map[string]any{"tampil_katalog": false, "deskripsi": "  "}), 200)
	k = anon.do("GET", "/publik/katalog/keripik-bu-sari", nil)
	if n := len(k.data()["produk"].([]any)); n != 3 {
		t.Errorf("KTL-01: produk tersembunyi masih tampil (%d)", n)
	}

	// Validasi isian katalog.
	bad := sari.do("PUT", "/usaha", map[string]any{"katalog_slug": "Ab", "whatsapp": "123"})
	expect(t, "slug & WA tidak valid", bad, 422)
	errs := bad.Body["errors"].(map[string]any)
	if errs["katalog_slug"] == nil || errs["whatsapp"] == nil {
		t.Errorf("galat validasi tidak lengkap: %v", errs)
	}
	expect(t, "slug dicadangkan", sari.do("PUT", "/usaha", map[string]any{"katalog_slug": "admin"}), 422)

	// Nomor dinormalisasi; slug baru langsung berlaku dan slug lama 404.
	ok := sari.do("PUT", "/usaha", map[string]any{"katalog_slug": "bu-sari-semarang", "whatsapp": "0812-3456-7890"})
	expect(t, "ubah katalog", ok, 200)
	if ok.data()["whatsapp"] != "6281234567890" {
		t.Errorf("WA tidak dinormalisasi: %v", ok.data()["whatsapp"])
	}
	expect(t, "slug lama", anon.do("GET", "/publik/katalog/keripik-bu-sari", nil), 404)
	expect(t, "slug baru", anon.do("GET", "/publik/katalog/bu-sari-semarang", nil), 200)

	// Slug unik antarusaha.
	reg := anon.do("POST", "/auth/register", map[string]any{
		"nama": "Rina", "email": "rina@contoh.id", "password": "rahasia123", "nama_usaha": "Kue Rina", "jenis_usaha": "kue",
	})
	expect(t, "register", reg, 201)
	rina := &client{t: t, r: r, token: reg.data()["token"].(string)}
	dup := rina.do("PUT", "/usaha", map[string]any{"katalog_slug": "bu-sari-semarang", "whatsapp": "081299990000", "katalog_aktif": true})
	expect(t, "slug dipakai", dup, 422)

	// Mengaktifkan tanpa nomor WhatsApp ditolak.
	expect(t, "aktif tanpa WA", rina.do("PUT", "/usaha", map[string]any{"katalog_slug": "kue-rina", "katalog_aktif": true}), 422)

	// Katalog nonaktif tidak dapat dibuka publik.
	expect(t, "nonaktifkan", sari.do("PUT", "/usaha", map[string]any{"katalog_aktif": false}), 200)
	expect(t, "katalog nonaktif", anon.do("GET", "/publik/katalog/bu-sari-semarang", nil), 404)
}

func toJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}
