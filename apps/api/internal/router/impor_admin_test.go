package router

import (
	"strings"
	"testing"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/handlers"
)

func TestParseAngka(t *testing.T) {
	cases := map[string]string{
		"36000":     "36000",
		"36.000":    "36000",
		"Rp 36.000": "36000",
		"1,5":       "1.5",
		"2.5":       "2.5",
		"1.250,50":  "1250.5",
		"1,250.50":  "1250.5",
		"1.000.000": "1000000",
	}
	for in, want := range cases {
		got, ok := handlers.ParseAngka(in)
		if !ok || got.String() != want {
			t.Errorf("ParseAngka(%q) = %s,%v ingin %s", in, got, ok, want)
		}
	}
	for _, in := range []string{"", "abc", "1..2"} {
		if _, ok := handlers.ParseAngka(in); ok {
			t.Errorf("ParseAngka(%q) seharusnya gagal", in)
		}
	}
}

func TestBacaCSVBahan(t *testing.T) {
	// Titik koma (Excel Indonesia), BOM, judul alias, baris kosong diabaikan.
	isi := "\ufeffNama Bahan;Jenis;Satuan;Jumlah;Harga\nGula pasir;bahan;kg;1;18.000\n\nKotak kue;kemasan;pcs;50;Rp 75.000\nGaram;;gram;;\n"
	rows, err := handlers.BacaCSVBahan(isi)
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 3 {
		t.Fatalf("%d baris, ingin 3", len(rows))
	}
	if rows[0].SatuanDasar != "g" || rows[0].HargaPerSatuan.String() != "18" {
		t.Errorf("gula: satuan %s harga/satuan %v", rows[0].SatuanDasar, rows[0].HargaPerSatuan)
	}
	if rows[1].Tipe != "kemasan" || rows[1].HargaPerSatuan.String() != "1500" {
		t.Errorf("kotak: %+v", rows[1])
	}
	if rows[2].Aksi != handlers.AksiBaru || rows[2].HargaBeli != nil {
		t.Errorf("garam tanpa harga harus tetap valid: %+v", rows[2])
	}

	rows, _ = handlers.BacaCSVBahan("nama,satuan,jumlah_beli,harga_beli\n,kg,1,1000\nTelur,butir,10,20000\nSusu,l,0,5000\n")
	for _, r := range rows {
		if r.Aksi != handlers.AksiGalat {
			t.Errorf("baris %d seharusnya galat: %+v", r.Baris, r)
		}
	}
	if _, err := handlers.BacaCSVBahan("bahan;harga\nGula;1000"); err == nil {
		t.Error("tanpa kolom satuan seharusnya ditolak")
	}
}

// IMP-01: pratinjau, penolakan bila ada galat, simpan, dan Efek Domino untuk bahan yang sudah ada.
func TestImporBahan(t *testing.T) {
	r := setup(t)
	sari := login(t, r, "sari@contoh.id", "rahasia123")
	dimas := login(t, r, "dimas@contoh.id", "rahasia123")

	expect(t, "staf ditolak", dimas.do("POST", "/bahan/impor", map[string]any{"csv": "nama,satuan\nGula,kg"}), 403)
	expect(t, "csv kosong", sari.do("POST", "/bahan/impor", map[string]any{"csv": "  "}), 422)

	csv := "nama;tipe;satuan;jumlah_beli;harga_beli\n" +
		"Gula pasir;bahan;kg;1;18000\n" + // baru
		"minyak goreng;bahan;liter;2;44.000\n" + // sudah ada: harga baru
		"Tempe;bahan;kg;1;12000\n" + // sudah ada dengan harga sama
		"Kacang tanah;bahan;pcs;1;1000\n" + // satuan tidak cocok
		"Gula pasir;bahan;kg;1;19000\n" // duplikat di berkas
	pv := sari.do("POST", "/bahan/impor", map[string]any{"csv": csv})
	expect(t, "pratinjau", pv, 200)
	ring := pv.data()["ringkasan"].(map[string]any)
	if num(ring["baru"]) != 1 || num(ring["perbarui_harga"]) != 1 || num(ring["lewati"]) != 1 || num(ring["galat"]) != 2 {
		t.Fatalf("ringkasan pratinjau: %v", ring)
	}
	expect(t, "simpan ditolak saat ada galat", sari.do("POST", "/bahan/impor", map[string]any{"csv": csv, "simpan": true}), 422)

	jumlahAwal := len(sari.do("GET", "/bahan?per_page=100", nil).list())
	csv = "nama;tipe;satuan;jumlah_beli;harga_beli\nGula pasir;bahan;kg;1;18000\nminyak goreng;bahan;liter;2;44.000\nKotak kue;kemasan;pcs;50;75000\nGaram;bahan;g;;\n"
	sv := sari.do("POST", "/bahan/impor", map[string]any{"csv": csv, "simpan": true})
	expect(t, "simpan", sv, 201)
	list := sari.do("GET", "/bahan?per_page=100", nil).list()
	if len(list) != jumlahAwal+3 {
		t.Fatalf("jumlah bahan %d, ingin %d", len(list), jumlahAwal+3)
	}
	for _, x := range list {
		m := x.(map[string]any)
		switch m["nama"] {
		case "Gula pasir":
			near(t, "gula per gram", num(m["harga_per_satuan"]), 18)
		case "Minyak goreng":
			near(t, "minyak per ml", num(m["harga_per_satuan"]), 22)
		case "Garam":
			if m["harga_per_satuan"] != nil {
				t.Error("garam seharusnya belum berharga")
			}
		}
	}
	// Harga minyak baru tercatat sebagai dampak (DMP-01).
	dampak := sari.do("GET", "/dampak", nil).list()
	if len(dampak) == 0 || !strings.Contains(toJSON(dampak[0]), "Minyak goreng") {
		t.Errorf("dampak harga minyak tidak tercatat: %v", dampak)
	}
	// Unggah ulang berkas yang sama: semua dilewati, tidak ada yang disimpan.
	expect(t, "unggah ulang", sari.do("POST", "/bahan/impor", map[string]any{"csv": csv, "simpan": true}), 422)
}

// ADM-01: peran admin, isolasi data, statistik, penangguhan, dan template resep.
func TestAdmin(t *testing.T) {
	r := setup(t)
	anon := &client{t: t, r: r}
	res := anon.do("POST", "/auth/login", map[string]any{"email": "admin@takaruntung.id", "password": "rahasia123"})
	expect(t, "login admin", res, 200)
	if res.data()["usaha"] != nil || res.data()["user"].(map[string]any)["role"] != "admin" {
		t.Fatalf("login admin: %v", res.data())
	}
	admin := &client{t: t, r: r, token: res.data()["token"].(string)}
	sari := login(t, r, "sari@contoh.id", "rahasia123")

	// Admin tidak dapat membuka data usaha; pemilik tidak dapat membuka rute admin.
	expect(t, "admin /bahan", admin.do("GET", "/bahan", nil), 403)
	expect(t, "admin /produk", admin.do("GET", "/produk", nil), 403)
	expect(t, "pemilik /admin", sari.do("GET", "/admin/ringkasan", nil), 403)
	expect(t, "me admin", admin.do("GET", "/auth/me", nil), 200)

	rk := admin.do("GET", "/admin/ringkasan", nil)
	expect(t, "ringkasan", rk, 200)
	if num(rk.data()["usaha_total"]) != 1 || num(rk.data()["pengguna"].(map[string]any)["staf"]) != 1 {
		t.Errorf("ringkasan: %v", rk.data())
	}

	us := admin.do("GET", "/admin/usaha?q=sari", nil)
	expect(t, "daftar usaha", us, 200)
	if len(us.list()) != 1 {
		t.Fatalf("daftar usaha: %v", us.Body)
	}
	row := us.list()[0].(map[string]any)
	raw := strings.ToLower(toJSON(row))
	for _, rahasia := range []string{"hpp", "margin", "harga", "laba", "password"} {
		if strings.Contains(raw, rahasia) {
			t.Errorf("daftar usaha admin memuat %q", rahasia)
		}
	}
	usahaID := row["id"].(string)

	// Penangguhan: token lama langsung tidak berlaku, login ditolak, lalu dibuka kembali.
	expect(t, "tangguhkan", admin.do("PATCH", "/admin/usaha/"+usahaID, map[string]any{"ditangguhkan": true}), 200)
	ditolak := sari.do("GET", "/produk", nil)
	if ditolak.Code != 403 || ditolak.Body["code"] != "usaha_ditangguhkan" {
		t.Errorf("token usaha ditangguhkan masih berlaku: %d %v", ditolak.Code, ditolak.Body)
	}
	lg := anon.do("POST", "/auth/login", map[string]any{"email": "sari@contoh.id", "password": "rahasia123"})
	if lg.Code != 403 || lg.Body["code"] != "usaha_ditangguhkan" {
		t.Errorf("login usaha ditangguhkan: %d %v", lg.Code, lg.Body)
	}
	expect(t, "katalog usaha ditangguhkan", anon.do("GET", "/publik/katalog/keripik-bu-sari", nil), 404)
	expect(t, "buka", admin.do("PATCH", "/admin/usaha/"+usahaID, map[string]any{"ditangguhkan": false}), 200)
	sari = login(t, r, "sari@contoh.id", "rahasia123")
	expect(t, "usaha tidak ada", admin.do("PATCH", "/admin/usaha/tidak-ada", map[string]any{"ditangguhkan": true}), 404)

	// Template: validasi, buat, ubah, dan hapus.
	bad := admin.do("POST", "/admin/template-resep", map[string]any{"nama": "", "jenis": "x", "unit_per_batch": 0,
		"items": []any{map[string]any{"nama_bahan": "Kotak", "tipe": "kemasan", "satuan_dasar": "pcs", "takaran": 1, "basis": "per_batch"}}})
	expect(t, "template tidak valid", bad, 422)
	errs := bad.Body["errors"].(map[string]any)
	for _, k := range []string{"nama", "jenis", "unit_per_batch", "items.0.basis"} {
		if errs[k] == nil {
			t.Errorf("galat %s tidak muncul: %v", k, errs)
		}
	}
	tpl := admin.do("POST", "/admin/template-resep", map[string]any{"nama": "Donat Kentang", "jenis": "kue", "unit_per_batch": 12, "menit_kerja_per_batch": 60,
		"items": []any{
			map[string]any{"nama_bahan": "Tepung terigu", "tipe": "bahan", "satuan_dasar": "g", "takaran": 500, "basis": "per_batch"},
			map[string]any{"nama_bahan": "Kentang", "tipe": "bahan", "satuan_dasar": "g", "takaran": 200, "basis": "per_batch"},
		}})
	expect(t, "buat template", tpl, 201)
	tplID := tpl.data()["id"].(string)
	expect(t, "nama template duplikat", admin.do("POST", "/admin/template-resep", map[string]any{"nama": "donat kentang", "jenis": "kue", "unit_per_batch": 1,
		"items": []any{map[string]any{"nama_bahan": "A", "tipe": "bahan", "satuan_dasar": "g", "takaran": 1, "basis": "per_batch"}}}), 422)
	expect(t, "nonaktifkan template", admin.do("PUT", "/admin/template-resep/"+tplID, map[string]any{"aktif": false}), 200)
	if n := len(admin.do("GET", "/admin/template-resep", nil).list()); n != 5 {
		t.Errorf("admin melihat %d template, ingin 5", n)
	}

	// Pemilik hanya melihat template aktif dan bahan yang sudah dimilikinya ditandai.
	daftar := sari.do("GET", "/template-resep", nil)
	expect(t, "template pemilik", daftar, 200)
	if len(daftar.list()) != 4 {
		t.Fatalf("pemilik melihat %d template, ingin 4", len(daftar.list()))
	}
	expect(t, "template nonaktif", sari.do("POST", "/template-resep/"+tplID+"/pakai", map[string]any{"harga_jual": 5000}), 404)
	keripik := findID(t, daftar.list(), "Keripik Tempe")
	brownies := findID(t, daftar.list(), "Brownies Panggang")

	// Semua bahan keripik sudah ada: produk langsung punya HPP.
	pk := sari.do("POST", "/template-resep/"+keripik+"/pakai", map[string]any{"harga_jual": 13000})
	expect(t, "pakai template keripik", pk, 201)
	if len(pk.data()["bahan_baru"].([]any)) != 0 || pk.data()["produk"].(map[string]any)["hpp"] == nil {
		t.Errorf("template keripik: %v", pk.data())
	}
	expect(t, "nama produk sama", sari.do("POST", "/template-resep/"+keripik+"/pakai", map[string]any{"harga_jual": 13000}), 422)
	expect(t, "harga jual wajib", sari.do("POST", "/template-resep/"+brownies+"/pakai", map[string]any{}), 422)

	// Bahan brownies belum ada: dibuat tanpa harga dan dilaporkan.
	pb := sari.do("POST", "/template-resep/"+brownies+"/pakai", map[string]any{"nama": "Brownies Bu Sari", "harga_jual": 8000})
	expect(t, "pakai template brownies", pb, 201)
	if n := len(pb.data()["bahan_baru"].([]any)); n != 6 {
		t.Errorf("bahan baru %d, ingin 6", n)
	}
	if n := len(pb.data()["bahan_tanpa_harga"].([]any)); n != 6 {
		t.Errorf("bahan tanpa harga %d, ingin 6", n)
	}

	expect(t, "hapus template", admin.do("DELETE", "/admin/template-resep/"+tplID, nil), 204)
	expect(t, "staf ke template", login(t, r, "dimas@contoh.id", "rahasia123").do("GET", "/template-resep", nil), 403)
}
