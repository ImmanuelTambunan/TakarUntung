package services

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// Ambang bawaan insight berbasis aturan (PNJ-02). Dapat diubah di sini.
var (
	AmbangPenurunanMargin = decimal.NewFromInt(5)  // poin persen dalam 30 hari
	AmbangPorsiBahan      = decimal.NewFromInt(40) // persen dari HPP
)

type Insight struct {
	Tipe     string `json:"tipe"`
	Judul    string `json:"judul"`
	Pesan    string `json:"pesan"`
	ProdukID string `json:"produk_id"`
	BahanID  string `json:"bahan_id,omitempty"`
}

type PenjualanProduk struct {
	ProdukID string          `json:"produk_id"`
	Nama     string          `json:"nama"`
	Jumlah   int             `json:"jumlah"`
	Omzet    decimal.Decimal `json:"omzet"`
	Laba     decimal.Decimal `json:"laba"`
}

// RingkasanPenjualan menghitung laba aktual per produk dalam periode.
func RingkasanPenjualan(db *gorm.DB, usahaID string, dari time.Time) ([]PenjualanProduk, error) {
	var rows []models.Penjualan
	if err := db.Preload("Produk").Where("usaha_id = ? AND tanggal >= ?", usahaID, dari.Format("2006-01-02")).Find(&rows).Error; err != nil {
		return nil, err
	}
	agg := map[string]*PenjualanProduk{}
	for _, r := range rows {
		a, ok := agg[r.ProdukID]
		if !ok {
			nama := ""
			if r.Produk != nil {
				nama = r.Produk.Nama
			}
			a = &PenjualanProduk{ProdukID: r.ProdukID, Nama: nama}
			agg[r.ProdukID] = a
		}
		a.Jumlah += r.Jumlah
		a.Omzet = a.Omzet.Add(r.HargaJualSnapshot.Mul(decimal.NewFromInt(int64(r.Jumlah))))
		a.Laba = a.Laba.Add(costing.LabaAktual(r.Jumlah, r.HargaJualSnapshot, r.BiayaPlatformPersenSnapshot, r.HppSnapshot))
	}
	out := make([]PenjualanProduk, 0, len(agg))
	for _, a := range agg {
		a.Omzet, a.Laba = a.Omzet.Round(2), a.Laba.Round(2)
		out = append(out, *a)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Jumlah > out[j].Jumlah })
	return out, nil
}

// BuatInsight menerapkan tiga aturan: produk terlaris bermargin tipis, margin turun
// lebih dari 5 poin dalam 30 hari, dan bahan penyumbang lebih dari 40% biaya.
// Setiap insight menyebut angka dan produk yang mendasarinya.
func BuatInsight(db *gorm.DB, u *models.Usaha, penjualan []PenjualanProduk) ([]Insight, error) {
	out := []Insight{}
	var produk []models.Produk
	if err := db.Where("usaha_id = ? AND aktif = ? AND hpp_terkini IS NOT NULL", u.ID, true).Find(&produk).Error; err != nil {
		return nil, err
	}
	byID := map[string]*models.Produk{}
	for i := range produk {
		byID[produk[i].ID] = &produk[i]
	}

	// 1. Produk terlaris dengan margin tipis atau rugi.
	if len(penjualan) > 0 {
		top := penjualan[0]
		if p, ok := byID[top.ProdukID]; ok && (p.StatusMargin == models.StatusTipis || p.StatusMargin == models.StatusRugi) {
			out = append(out, Insight{
				Tipe:     "terlaris_margin_tipis",
				Judul:    "Produk terlaris, margin kecil",
				Pesan:    fmt.Sprintf("%s paling laku (%d terjual) tetapi marginnya hanya %s%%. Kenaikan harga kecil berdampak besar pada laba total.", p.Nama, top.Jumlah, idDec(p.MarginTerkini.Round(2))),
				ProdukID: p.ID,
			})
		}
	}

	// 2. Margin turun lebih dari ambang dalam 30 hari.
	batas := time.Now().AddDate(0, 0, -30)
	for _, p := range produk {
		var awal models.HppRiwayat
		err := db.Where("produk_id = ? AND dihitung_pada < ?", p.ID, batas).Order("dihitung_pada DESC").First(&awal).Error
		if err == gorm.ErrRecordNotFound {
			err = db.Where("produk_id = ? AND dihitung_pada >= ?", p.ID, batas).Order("dihitung_pada ASC").First(&awal).Error
		}
		if err != nil || p.MarginTerkini == nil {
			continue
		}
		turun := awal.Margin.Sub(*p.MarginTerkini)
		if turun.GreaterThan(AmbangPenurunanMargin) {
			out = append(out, Insight{
				Tipe:     "margin_turun",
				Judul:    "Margin turun tajam",
				Pesan:    fmt.Sprintf("Margin %s turun %s poin dalam 30 hari (dari %s%% ke %s%%).", p.Nama, idDec(turun.Round(2)), idDec(awal.Margin.Round(2)), idDec(p.MarginTerkini.Round(2))),
				ProdukID: p.ID,
			})
		}
	}

	// 3. Bahan penyumbang lebih dari ambang persen HPP.
	for i := range produk {
		p := &produk[i]
		hasil, _, err := HitungProduk(db, u, p)
		if err != nil {
			return nil, err
		}
		for _, it := range hasil.Items {
			if it.PorsiPersen.GreaterThan(AmbangPorsiBahan) {
				out = append(out, Insight{
					Tipe:     "bahan_dominan",
					Judul:    "Bahan paling menentukan",
					Pesan:    fmt.Sprintf("%s menyumbang %s%% modal %s. Pantau harganya lebih sering.", it.Nama, idDec(it.PorsiPersen.Round(1)), p.Nama),
					ProdukID: p.ID,
					BahanID:  it.BahanID,
				})
			}
		}
	}
	return out, nil
}

// idDec menulis desimal dengan koma sesuai format Indonesia (4,72).
func idDec(d decimal.Decimal) string { return strings.Replace(d.String(), ".", ",", 1) }
