package handlers

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"regexp"
	"strings"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// IMP-01: impor bahan dari CSV. Kolom: nama, tipe, satuan, jumlah_beli, harga_beli.
// Satuan adalah satuan beli (g, kg, ml, liter, pcs, lusin); satuan dasar diturunkan darinya.

const (
	imporMaksBaris = 300
	imporMaksByte  = 200 * 1024

	AksiBaru     = "baru"
	AksiPerbarui = "perbarui_harga"
	AksiLewati   = "lewati"
	AksiGalat    = "galat"
)

// satuanBeli memetakan tulisan satuan yang umum ke satuan input dan satuan dasarnya.
var satuanBeli = map[string][2]string{
	"g": {"g", "g"}, "gr": {"g", "g"}, "gram": {"g", "g"},
	"kg": {"kg", "g"}, "kilo": {"kg", "g"}, "kilogram": {"kg", "g"},
	"ml": {"ml", "ml"}, "mililiter": {"ml", "ml"},
	"l": {"l", "ml"}, "lt": {"l", "ml"}, "ltr": {"l", "ml"}, "liter": {"l", "ml"},
	"pcs": {"pcs", "pcs"}, "pc": {"pcs", "pcs"}, "buah": {"pcs", "pcs"}, "biji": {"pcs", "pcs"}, "lembar": {"pcs", "pcs"},
	"lusin": {"lusin", "pcs"},
}

var kolomAlias = map[string]string{
	"nama": "nama", "nama_bahan": "nama", "bahan": "nama",
	"tipe": "tipe", "jenis": "tipe",
	"satuan": "satuan", "satuan_beli": "satuan",
	"jumlah_beli": "jumlah_beli", "jumlah": "jumlah_beli", "isi": "jumlah_beli",
	"harga_beli": "harga_beli", "harga": "harga_beli",
}

// BarisImpor adalah hasil pemeriksaan satu baris CSV.
type BarisImpor struct {
	Baris          int              `json:"baris"`
	Nama           string           `json:"nama"`
	Tipe           string           `json:"tipe"`
	SatuanDasar    string           `json:"satuan_dasar"`
	SatuanBeli     string           `json:"satuan_beli"`
	JumlahBeli     *decimal.Decimal `json:"jumlah_beli"`
	HargaBeli      *decimal.Decimal `json:"harga_beli"`
	HargaPerSatuan *decimal.Decimal `json:"harga_per_satuan"`
	Aksi           string           `json:"aksi"`
	Pesan          string           `json:"pesan"`

	bahanID     string
	jumlahDasar decimal.Decimal
}

var ribuanTitik = regexp.MustCompile(`^\d{1,3}(\.\d{3})+$`)

// ParseAngka membaca angka gaya Indonesia maupun internasional:
// "36000", "36.000", "Rp 36.000", "1,5", "1.250,50", "2.5".
func ParseAngka(s string) (decimal.Decimal, bool) {
	s = strings.TrimSpace(s)
	s = strings.TrimPrefix(strings.TrimPrefix(s, "Rp"), "rp")
	s = strings.ReplaceAll(strings.ReplaceAll(s, " ", ""), "\u00a0", "")
	if s == "" {
		return decimal.Zero, false
	}
	hasDot, hasComma := strings.Contains(s, "."), strings.Contains(s, ",")
	switch {
	case hasDot && hasComma:
		if strings.LastIndex(s, ",") > strings.LastIndex(s, ".") {
			s = strings.ReplaceAll(s, ".", "")
			s = strings.ReplaceAll(s, ",", ".")
		} else {
			s = strings.ReplaceAll(s, ",", "")
		}
	case hasComma:
		s = strings.ReplaceAll(s, ",", ".")
	case hasDot && ribuanTitik.MatchString(s):
		s = strings.ReplaceAll(s, ".", "")
	}
	d, err := decimal.NewFromString(s)
	if err != nil {
		return decimal.Zero, false
	}
	return d, true
}

// BacaCSVBahan memecah isi CSV menjadi baris yang sudah divalidasi formatnya (tanpa basis data).
func BacaCSVBahan(isi string) ([]BarisImpor, error) {
	isi = strings.TrimPrefix(isi, "\ufeff")
	if strings.TrimSpace(isi) == "" {
		return nil, errors.New("Berkas CSV kosong.")
	}
	pertama := strings.SplitN(isi, "\n", 2)[0]
	r := csv.NewReader(strings.NewReader(isi))
	if strings.Count(pertama, ";") > strings.Count(pertama, ",") {
		r.Comma = ';' // Excel berbahasa Indonesia menyimpan CSV dengan titik koma
	}
	r.FieldsPerRecord = -1
	r.TrimLeadingSpace = true

	header, err := r.Read()
	if err != nil {
		return nil, errors.New("Baris judul kolom tidak terbaca.")
	}
	idx := map[string]int{}
	for i, h := range header {
		k := strings.ReplaceAll(strings.ToLower(strings.TrimSpace(h)), " ", "_")
		if alias, ok := kolomAlias[k]; ok {
			if _, dup := idx[alias]; !dup {
				idx[alias] = i
			}
		}
	}
	for _, wajib := range []string{"nama", "satuan"} {
		if _, ok := idx[wajib]; !ok {
			return nil, fmt.Errorf("Kolom %q tidak ditemukan. Gunakan judul kolom: nama, tipe, satuan, jumlah_beli, harga_beli.", wajib)
		}
	}
	ambil := func(rec []string, k string) string {
		i, ok := idx[k]
		if !ok || i >= len(rec) {
			return ""
		}
		return strings.TrimSpace(rec[i])
	}

	var out []BarisImpor
	nomor := 1
	for {
		rec, err := r.Read()
		if err == io.EOF {
			break
		}
		nomor++
		if err != nil {
			out = append(out, BarisImpor{Baris: nomor, Aksi: AksiGalat, Pesan: "Baris tidak dapat dibaca (periksa tanda kutip)."})
			continue
		}
		kosong := true
		for _, f := range rec {
			if strings.TrimSpace(f) != "" {
				kosong = false
				break
			}
		}
		if kosong {
			continue
		}
		if len(out) >= imporMaksBaris {
			return nil, fmt.Errorf("Maksimal %d bahan per impor.", imporMaksBaris)
		}
		out = append(out, periksaBaris(nomor, ambil(rec, "nama"), ambil(rec, "tipe"), ambil(rec, "satuan"),
			ambil(rec, "jumlah_beli"), ambil(rec, "harga_beli")))
	}
	if len(out) == 0 {
		return nil, errors.New("Tidak ada baris bahan di bawah judul kolom.")
	}
	return out, nil
}

func periksaBaris(nomor int, nama, tipe, satuan, jumlah, harga string) BarisImpor {
	b := BarisImpor{Baris: nomor, Nama: nama, Aksi: AksiBaru}
	var galat []string
	if nama == "" {
		galat = append(galat, "nama kosong")
	} else if len([]rune(nama)) > 120 {
		galat = append(galat, "nama lebih dari 120 karakter")
	}
	switch strings.ToLower(tipe) {
	case "", "bahan", "bahan baku":
		b.Tipe = models.TipeBahan
	case "kemasan":
		b.Tipe = models.TipeKemasan
	default:
		galat = append(galat, "tipe harus bahan atau kemasan")
	}
	if s, ok := satuanBeli[strings.ToLower(satuan)]; ok {
		b.SatuanBeli, b.SatuanDasar = s[0], s[1]
	} else {
		galat = append(galat, "satuan harus g, kg, ml, liter, pcs, atau lusin")
	}
	if jumlah != "" || harga != "" {
		j, okJ := ParseAngka(jumlah)
		h, okH := ParseAngka(harga)
		if !okJ || !j.IsPositive() {
			galat = append(galat, "jumlah beli harus angka lebih dari 0")
		}
		if !okH || !h.IsPositive() {
			galat = append(galat, "harga beli harus angka lebih dari 0")
		}
		if okJ && okH && j.IsPositive() && h.IsPositive() && b.SatuanDasar != "" {
			b.JumlahBeli, b.HargaBeli = &j, &h
			b.jumlahDasar, _ = costing.KonversiKeSatuanDasar(j, b.SatuanBeli, b.SatuanDasar)
			hp := costing.HargaPerSatuanDasar(h, b.jumlahDasar)
			b.HargaPerSatuan = &hp
		}
	}
	if len(galat) > 0 {
		b.Aksi = AksiGalat
		b.Pesan = kapital(strings.Join(galat, "; ")) + "."
	}
	return b
}

func kapital(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

type imporReq struct {
	CSV    string `json:"csv"`
	Simpan bool   `json:"simpan"`
}

// ImporBahan POST /bahan/impor: {"csv": "...", "simpan": false} memberi pratinjau,
// "simpan": true menyimpan semua baris sekaligus (ditolak bila masih ada baris bergalat).
func (h *Handler) ImporBahan(c *gin.Context) {
	var req imporReq
	if !bind(c, &req) {
		return
	}
	if len(req.CSV) > imporMaksByte {
		httpx.Invalid(c, map[string][]string{"csv": {"Ukuran berkas maksimal 200 KB."}})
		return
	}
	baris, err := BacaCSVBahan(req.CSV)
	if err != nil {
		httpx.Invalid(c, map[string][]string{"csv": {err.Error()}})
		return
	}

	// Cocokkan dengan bahan yang sudah ada (tanpa membedakan huruf besar/kecil).
	var ada []models.Bahan
	h.scoped(c).Find(&ada)
	byNama := map[string]models.Bahan{}
	for _, b := range ada {
		byNama[strings.ToLower(b.Nama)] = b
	}
	dilihat := map[string]int{}
	for i := range baris {
		b := &baris[i]
		if b.Aksi == AksiGalat {
			continue
		}
		key := strings.ToLower(b.Nama)
		if prev, dup := dilihat[key]; dup {
			b.Aksi, b.Pesan = AksiGalat, fmt.Sprintf("Nama sama dengan baris %d.", prev)
			continue
		}
		dilihat[key] = b.Baris
		lama, sudah := byNama[key]
		if !sudah {
			if b.HargaBeli == nil {
				b.Pesan = "Bahan baru tanpa harga; isi harganya nanti di halaman Bahan."
			}
			continue
		}
		b.bahanID = lama.ID
		b.Nama = lama.Nama
		switch {
		case lama.SatuanDasar != b.SatuanDasar:
			b.Aksi, b.Pesan = AksiGalat, fmt.Sprintf("Bahan sudah ada dengan satuan %s; satuan CSV tidak cocok.", lama.SatuanDasar)
		case b.HargaBeli == nil:
			b.Aksi, b.Pesan = AksiLewati, "Sudah ada; tidak ada harga baru."
		case lama.HargaPerSatuan != nil && lama.HargaPerSatuan.Equal(*b.HargaPerSatuan):
			b.Aksi, b.Pesan = AksiLewati, "Sudah ada dengan harga yang sama."
		default:
			b.Tipe = lama.Tipe
			b.Aksi, b.Pesan = AksiPerbarui, "Sudah ada; harga baru dicatat dan produk pemakainya dihitung ulang."
		}
	}

	ringkas := map[string]int{AksiBaru: 0, AksiPerbarui: 0, AksiLewati: 0, AksiGalat: 0}
	for _, b := range baris {
		ringkas[b.Aksi]++
	}
	hasil := gin.H{"baris": baris, "ringkasan": ringkas, "disimpan": false}
	if !req.Simpan {
		httpx.OK(c, hasil)
		return
	}
	if ringkas[AksiGalat] > 0 {
		httpx.Error(c, 422, "csv_invalid", fmt.Sprintf("%d baris masih bergalat. Perbaiki berkas lalu unggah ulang.", ringkas[AksiGalat]), nil)
		return
	}
	if ringkas[AksiBaru]+ringkas[AksiPerbarui] == 0 {
		httpx.Error(c, 422, "csv_kosong", "Tidak ada bahan baru atau harga baru untuk disimpan.", nil)
		return
	}

	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	uid := middleware.CurrentUser(c).ID
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		for i := range baris {
			b := &baris[i]
			switch b.Aksi {
			case AksiBaru:
				bahan := models.Bahan{UsahaID: usaha.ID, Nama: b.Nama, Tipe: b.Tipe, SatuanDasar: b.SatuanDasar, Aktif: true}
				if err := tx.Create(&bahan).Error; err != nil {
					return err
				}
				if b.HargaBeli == nil {
					continue
				}
				hb := models.HargaBahan{BahanID: bahan.ID, HargaBeli: *b.HargaBeli, JumlahBeli: b.jumlahDasar,
					HargaPerSatuan: *b.HargaPerSatuan, Tanggal: today(), Catatan: strPtr("Impor CSV"), DibuatOleh: &uid}
				if err := tx.Create(&hb).Error; err != nil {
					return err
				}
				if err := tx.Model(&bahan).Update("harga_per_satuan", hb.HargaPerSatuan).Error; err != nil {
					return err
				}
			case AksiPerbarui:
				var bahan models.Bahan
				if err := tx.First(&bahan, "id = ?", b.bahanID).Error; err != nil {
					return err
				}
				hb := models.HargaBahan{BahanID: bahan.ID, HargaBeli: *b.HargaBeli, JumlahBeli: b.jumlahDasar,
					HargaPerSatuan: *b.HargaPerSatuan, Tanggal: today(), Catatan: strPtr("Impor CSV"), DibuatOleh: &uid}
				if err := tx.Create(&hb).Error; err != nil {
					return err
				}
				// Harga baru menjalankan Efek Domino seperti pencatatan manual (DMP-01).
				if _, err := services.TerapkanHargaBaru(tx, usaha, &bahan, &hb); err != nil {
					return err
				}
			}
		}
		return nil
	})
	if isDuplicate(err) {
		httpx.Error(c, 409, "duplicate", "Ada bahan yang baru saja ditambahkan dengan nama sama. Unggah ulang untuk memeriksa lagi.", nil)
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	hasil["disimpan"] = true
	httpx.Created(c, hasil)
}

func strPtr(s string) *string { return &s }
