package router

// Uji integrasi API terhadap MySQL sungguhan (Bab XI PRD, TC-001 s.d. TC-023).
// Dijalankan bila variabel TEST_DB_DATABASE diisi, contoh:
//
//	TEST_DB_DATABASE=takaruntung_test go test ./...
//
// Basis data uji akan DIHAPUS dan dibuat ulang. Jangan arahkan ke basis data utama.

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/database"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/seed"
	"github.com/gin-gonic/gin"
)

type client struct {
	t     *testing.T
	r     http.Handler
	token string
}

type resp struct {
	Code int
	Body map[string]any
}

func (c *client) do(method, path string, body any) resp {
	c.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, "/api/v1"+path, &buf)
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "10.0.0.1:1234"
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	w := httptest.NewRecorder()
	c.r.ServeHTTP(w, req)
	out := resp{Code: w.Code, Body: map[string]any{}}
	json.Unmarshal(w.Body.Bytes(), &out.Body)
	return out
}

func (r resp) data() map[string]any { m, _ := r.Body["data"].(map[string]any); return m }
func (r resp) list() []any          { l, _ := r.Body["data"].([]any); return l }

func num(v any) float64 {
	f, _ := v.(float64)
	return f
}

func setup(t *testing.T) http.Handler {
	t.Helper()
	name := os.Getenv("TEST_DB_DATABASE")
	if name == "" {
		t.Skip("TEST_DB_DATABASE tidak diisi; uji integrasi dilewati")
	}
	os.Setenv("DB_DATABASE", name)
	cfg := config.Load()
	db, err := database.Open(cfg.DSN(), false)
	if err != nil {
		t.Fatalf("koneksi MySQL: %v", err)
	}
	if _, err := database.Fresh(db); err != nil {
		t.Fatalf("migrasi: %v", err)
	}
	if err := seed.Run(db); err != nil {
		t.Fatalf("seed: %v", err)
	}
	gin.SetMode(gin.TestMode)
	return New(db, cfg)
}

func login(t *testing.T, r http.Handler, email, pass string) *client {
	c := &client{t: t, r: r}
	res := c.do("POST", "/auth/login", map[string]any{"email": email, "password": pass})
	if res.Code != 200 {
		t.Fatalf("login %s: %d %v", email, res.Code, res.Body)
	}
	c.token = res.data()["token"].(string)
	return c
}

func expect(t *testing.T, label string, res resp, code int) {
	t.Helper()
	if res.Code != code {
		t.Fatalf("%s: status %d, ingin %d. body: %v", label, res.Code, code, res.Body)
	}
}

func near(t *testing.T, label string, got, want float64) {
	t.Helper()
	if d := got - want; d > 0.005 || d < -0.005 {
		t.Errorf("%s = %v, ingin %v", label, got, want)
	}
}

func findID(t *testing.T, list []any, nama string) string {
	t.Helper()
	for _, x := range list {
		m := x.(map[string]any)
		if m["nama"] == nama {
			return m["id"].(string)
		}
	}
	t.Fatalf("%s tidak ditemukan", nama)
	return ""
}

func TestAPI(t *testing.T) {
	r := setup(t)
	anon := &client{t: t, r: r}
	today := time.Now().Format("2006-01-02")

	// TC-001: registrasi valid
	reg := anon.do("POST", "/auth/register", map[string]any{
		"nama": "Budi", "email": "budi@contoh.id", "password": "rahasia123", "nama_usaha": "Kue Budi", "jenis_usaha": "kue",
	})
	expect(t, "TC-001", reg, 201)
	if _, ok := reg.data()["user"].(map[string]any)["password"]; ok {
		t.Error("TC-001: kata sandi muncul di respons")
	}
	budi := &client{t: t, r: r, token: reg.data()["token"].(string)}

	// TC-002: email duplikat
	dup := anon.do("POST", "/auth/register", map[string]any{
		"nama": "Sari", "email": "sari@contoh.id", "password": "rahasia123", "nama_usaha": "X", "jenis_usaha": "camilan",
	})
	expect(t, "TC-002", dup, 422)
	if dup.Body["errors"].(map[string]any)["email"] == nil {
		t.Error("TC-002: pesan galat tidak di kolom email")
	}

	// TC-019: dashboard pengguna baru tanpa galat, menunjukkan langkah pertama
	dash := budi.do("GET", "/dashboard/ringkasan", nil)
	expect(t, "TC-019", dash, 200)
	if dash.data()["langkah"].(map[string]any)["punya_bahan"] != false {
		t.Error("TC-019: langkah pertama tidak ditandai")
	}

	// TC-003, TC-004, TC-005: login, kata sandi salah, batas laju
	sari := login(t, r, "sari@contoh.id", "rahasia123")
	salah := anon.do("POST", "/auth/login", map[string]any{"email": "budi@contoh.id", "password": "salah-sekali"})
	expect(t, "TC-004", salah, 401)
	for i := 0; i < 4; i++ {
		anon.do("POST", "/auth/login", map[string]any{"email": "budi@contoh.id", "password": "salah-sekali"})
	}
	expect(t, "TC-005", anon.do("POST", "/auth/login", map[string]any{"email": "budi@contoh.id", "password": "salah-sekali"}), 429)

	bahan := sari.do("GET", "/bahan?per_page=100", nil).list()
	minyak, pouch := findID(t, bahan, "Minyak goreng"), findID(t, bahan, "Kantong standing pouch")
	produk := sari.do("GET", "/produk?per_page=100", nil).list()
	original := findID(t, produk, "Keripik Tempe Original")

	// TC-006: IDOR, pengguna lain mendapat 404 dan data tidak berubah
	expect(t, "TC-006 GET", budi.do("GET", "/produk/"+original, nil), 404)
	expect(t, "TC-006 PUT", budi.do("PUT", "/produk/"+original, map[string]any{"harga_jual": 1}), 404)
	expect(t, "TC-006 DELETE", budi.do("DELETE", "/produk/"+original, nil), 404)
	expect(t, "TC-006 bahan", budi.do("POST", "/bahan/"+minyak+"/harga", map[string]any{"harga_beli": 1, "jumlah_beli": 1, "tanggal": today}), 404)

	// TC-007: nama bahan duplikat (huruf kecil)
	expect(t, "TC-007", sari.do("POST", "/bahan", map[string]any{"nama": "tempe", "tipe": "bahan", "satuan_dasar": "g"}), 422)

	// TC-008: hapus bahan terpakai -> 409 menyebut produk
	del := sari.do("DELETE", "/bahan/"+minyak, nil)
	expect(t, "TC-008", del, 409)
	if len(del.Body["produk"].([]any)) == 0 {
		t.Error("TC-008: produk pemakai tidak disebut")
	}

	// TC-009: Rp36.000 untuk 2 liter = Rp18 per ml
	budiBahan := budi.do("POST", "/bahan", map[string]any{"nama": "Minyak", "tipe": "bahan", "satuan_dasar": "ml"})
	expect(t, "TC-009 buat", budiBahan, 201)
	h := budi.do("POST", "/bahan/"+budiBahan.data()["id"].(string)+"/harga", map[string]any{
		"harga_beli": 36000, "jumlah_beli": 2, "satuan_input": "l", "tanggal": today,
	})
	expect(t, "TC-009", h, 201)
	near(t, "TC-009 harga/ml", num(h.data()["harga"].(map[string]any)["harga_per_satuan"]), 18)

	// TC-010, TC-012: HPP dan rincian data contoh
	det := sari.do("GET", "/produk/"+original, nil)
	expect(t, "TC-010", det, 200)
	hasil := det.data()["hasil"].(map[string]any)
	near(t, "TC-010 HPP", num(hasil["hpp"]), 7675)
	near(t, "TC-012 laba", num(hasil["laba_per_unit"]), 425)
	near(t, "TC-012 margin", num(hasil["margin"]), 4.72)
	if hasil["status"] != "tipis" {
		t.Errorf("TC-012 status = %v", hasil["status"])
	}
	rinc := hasil["rincian"].(map[string]any)
	for k, v := range map[string]float64{"bahan": 3025, "tenaga": 3000, "overhead": 750, "kemasan": 900, "platform": 900} {
		near(t, "TC-012 rincian "+k, num(rinc[k]), v)
	}

	// TC-011: bahan sama dua kali -> 422, resep tidak berubah
	resep := det.data()["resep"].([]any)
	first := resep[0].(map[string]any)
	expect(t, "TC-011", sari.do("PUT", "/produk/"+original+"/resep", map[string]any{
		"items": []any{
			map[string]any{"bahan_id": first["bahan_id"], "takaran": 1, "basis": "per_batch"},
			map[string]any{"bahan_id": first["bahan_id"], "takaran": 2, "basis": "per_batch"},
		},
	}), 422)
	near(t, "TC-011 HPP tetap", num(sari.do("GET", "/produk/"+original, nil).data()["hpp"]), 7675)

	// TC-013, TC-014: rekomendasi harga
	rek := sari.do("GET", "/produk/"+original+"/rekomendasi-harga", nil)
	expect(t, "TC-013", rek, 200)
	near(t, "TC-013 rekomendasi", num(rek.data()["harga_rekomendasi"]), 13000)
	p80 := sari.do("POST", "/produk", map[string]any{"nama": "Uji Platform", "unit_per_batch": 1, "harga_jual": 1000, "biaya_platform_persen": 80})
	expect(t, "TC-014 buat", p80, 201)
	idp80 := p80.data()["id"].(string)
	sari.do("PUT", "/produk/"+idp80+"/resep", map[string]any{"items": []any{map[string]any{"bahan_id": minyak, "takaran": 1, "basis": "per_unit"}}})
	expect(t, "TC-014", sari.do("GET", "/produk/"+idp80+"/rekomendasi-harga?target_margin=30", nil), 422)
	sari.do("DELETE", "/produk/"+idp80, nil)

	// TC-017, TC-018: simulasi tanpa menyimpan
	sim := sari.do("POST", "/produk/"+original+"/simulasi", map[string]any{
		"perubahan_bahan": []any{map[string]any{"bahan_id": minyak, "persen": 20}, map[string]any{"bahan_id": pouch, "persen": 30}},
	})
	expect(t, "TC-018", sim, 200)
	s := sim.data()["simulasi"].(map[string]any)
	near(t, "TC-018 HPP", num(s["hpp"]), 8155)
	near(t, "TC-018 laba", num(s["laba_per_unit"]), -55)
	near(t, "TC-018 margin", num(s["margin"]), -0.61)
	near(t, "TC-018 rekomendasi", num(s["harga_rekomendasi"]), 14000)
	if s["status"] != "rugi" {
		t.Errorf("TC-018 status = %v", s["status"])
	}
	near(t, "TC-017 HPP tersimpan tetap", num(sari.do("GET", "/produk/"+original, nil).data()["hpp"]), 7675)

	// TC-015: minyak Rp42.000 / 2 liter -> HPP 7.900, margin 2,22%, harga saran 13.500
	dm := sari.do("POST", "/bahan/"+minyak+"/harga", map[string]any{"harga_beli": 42000, "jumlah_beli": 2000, "satuan_input": "ml", "tanggal": today})
	expect(t, "TC-015", dm, 201)
	dampak := dm.data()["dampak"].(map[string]any)
	near(t, "TC-015 harga baru", num(dampak["bahan"].(map[string]any)["harga_baru"]), 21)
	var kt map[string]any
	for _, x := range dampak["produk_terdampak"].([]any) {
		if x.(map[string]any)["produk_id"] == original {
			kt = x.(map[string]any)
		}
	}
	if kt == nil {
		t.Fatal("TC-015: produk tidak muncul di daftar dampak")
	}
	near(t, "TC-015 HPP lama", num(kt["hpp_lama"]), 7675)
	near(t, "TC-015 HPP baru", num(kt["hpp_baru"]), 7900)
	near(t, "TC-015 margin baru", num(kt["margin_baru"]), 2.22)
	near(t, "TC-015 harga saran", num(kt["harga_saran"]), 13500)

	// ALT-5: catatan identik dalam 1 menit -> 409
	expect(t, "ALT-5", sari.do("POST", "/bahan/"+minyak+"/harga", map[string]any{"harga_beli": 42000, "jumlah_beli": 2000, "satuan_input": "ml", "tanggal": today}), 409)

	// TC-021: catat 35 bungkus lalu harga bahan berubah, laba penjualan tetap 7.000
	pj := sari.do("POST", "/penjualan", map[string]any{"produk_id": original, "tanggal": today, "jumlah": 35})
	expect(t, "TC-021 catat", pj, 201)
	near(t, "TC-021 laba", num(pj.data()["laba"]), 7000)
	pjID := pj.data()["id"].(string)

	// TC-016: kantong Rp700 -> Rp910: HPP 8.110, laba -10, Rugi paling atas, notifikasi dibuat
	dk := sari.do("POST", "/bahan/"+pouch+"/harga", map[string]any{"harga_beli": 91000, "jumlah_beli": 100, "tanggal": today})
	expect(t, "TC-016", dk, 201)
	top := dk.data()["dampak"].(map[string]any)["produk_terdampak"].([]any)[0].(map[string]any)
	if top["produk_id"] != original || top["status_baru"] != "rugi" {
		t.Errorf("TC-016: produk teratas %v status %v", top["produk_id"], top["status_baru"])
	}
	near(t, "TC-016 HPP", num(top["hpp_baru"]), 8110)
	notif := sari.do("GET", "/notifikasi?belum_dibaca=1", nil)
	found := false
	for _, n := range notif.list() {
		m := n.(map[string]any)
		if m["produk_id"] == original && m["tipe"] == "margin_rugi" {
			found = true
		}
	}
	if !found {
		t.Error("TC-016: notifikasi rugi tidak dibuat")
	}
	det = sari.do("GET", "/produk/"+original, nil)
	near(t, "TC-016 laba", num(det.data()["hasil"].(map[string]any)["laba_per_unit"]), -10)

	// TC-021 lanjutan: laba penjualan lama tidak berubah
	for _, x := range sari.do("GET", "/penjualan?per_page=100", nil).list() {
		m := x.(map[string]any)
		if m["id"] == pjID {
			near(t, "TC-021 laba snapshot", num(m["laba"]), 7000)
		}
	}

	// TC-020: kartu ringkasan sama dengan hitungan manual dari daftar produk
	ring := sari.do("GET", "/dashboard/ringkasan", nil).data()
	manual := map[string]float64{}
	for _, x := range sari.do("GET", "/produk?per_page=100&aktif=1", nil).list() {
		manual[x.(map[string]any)["status"].(string)]++
	}
	st := ring["status"].(map[string]any)
	for _, k := range []string{"sehat", "tipis", "rugi"} {
		if num(st[k]) != manual[k] {
			t.Errorf("TC-020 %s: kartu %v, manual %v", k, st[k], manual[k])
		}
	}
	low := ring["margin_terendah"].([]any)
	for i := 1; i < len(low); i++ {
		if num(low[i].(map[string]any)["margin"]) < num(low[i-1].(map[string]any)["margin"]) {
			t.Error("TC-020: margin terendah tidak terurut")
		}
	}

	// TC-022: titik impas (dengan kondisi awal 1.412 diuji di unit test); kini laba negatif -> tidak tercapai
	if det.data()["bep"].(map[string]any)["tercapai"] != false {
		t.Error("TC-022: BEP seharusnya tidak tercapai saat rugi")
	}

	// USH-01: ubah tarif tenaga memicu hitung ulang semua produk
	up := sari.do("PUT", "/usaha", map[string]any{"tarif_tenaga_per_menit": 400})
	expect(t, "USH-01", up, 200)
	near(t, "USH-01 HPP setelah tarif turun", num(sari.do("GET", "/produk/"+original, nil).data()["hpp"]), 8110-600)
	expect(t, "USH-01 target invalid", sari.do("PUT", "/usaha", map[string]any{"target_margin": 95}), 422)

	// TC-023: staf membuka halaman resep -> 403; staf boleh mencatat penjualan
	staf := login(t, r, seed.StafEmail, seed.DemoPassword)
	expect(t, "TC-023", staf.do("GET", "/produk/"+original, nil), 403)
	expect(t, "TC-023 resep", staf.do("PUT", "/produk/"+original+"/resep", map[string]any{"items": []any{}}), 403)
	expect(t, "AUTH-03 staf daftar produk", staf.do("GET", "/produk", nil), 200)
	expect(t, "AUTH-03 staf catat penjualan", staf.do("POST", "/penjualan", map[string]any{"produk_id": original, "tanggal": today, "jumlah": 2}), 201)

	// Penjualan menahan hapus produk (409)
	expect(t, "PRD-01 hapus produk berpenjualan", sari.do("DELETE", "/produk/"+original, nil), 409)

	// Insight dan dampak
	ins := sari.do("GET", "/dashboard/insight", nil)
	expect(t, "PNJ-02", ins, 200)
	if len(ins.data()["insight"].([]any)) == 0 {
		t.Error("PNJ-02: tidak ada insight")
	}
	expect(t, "DMP-01 daftar", sari.do("GET", "/dampak", nil), 200)

	// AUTH-02: setelah logout token lama memberi 401
	expect(t, "logout", sari.do("POST", "/auth/logout", nil), 204)
	expect(t, "token lama", sari.do("GET", "/auth/me", nil), 401)

	// Galat selalu JSON terstruktur
	nf := anon.do("GET", "/tidak-ada", nil)
	if nf.Code != 404 || nf.Body["code"] != "not_found" {
		t.Errorf("galat tidak terstruktur: %d %v", nf.Code, nf.Body)
	}
}
