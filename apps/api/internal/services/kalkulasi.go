// Package services berisi logika bisnis yang membaca/menulis basis data:
// hitung ulang produk, Efek Domino Harga, dan insight. Rumus murni ada di paket costing.
package services

import (
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// TargetEfektif memakai target margin produk bila diisi, selain itu target bawaan usaha.
func TargetEfektif(u *models.Usaha, p *models.Produk) decimal.Decimal {
	if p.TargetMargin != nil {
		return *p.TargetMargin
	}
	return u.TargetMargin
}

// LoadResep memuat baris resep produk beserta data bahannya.
func LoadResep(db *gorm.DB, produkID string) ([]models.ResepItem, error) {
	var items []models.ResepItem
	err := db.Preload("Bahan").Where("produk_id = ?", produkID).Order("created_at, id").Find(&items).Error
	return items, err
}

// HargaOverride memungkinkan simulasi mengganti harga bahan tanpa menyimpan apa pun.
type HargaOverride map[string]decimal.Decimal

// BuildInput menyusun masukan mesin hitung dari data tersimpan.
func BuildInput(u *models.Usaha, p *models.Produk, items []models.ResepItem, override HargaOverride) costing.Input {
	in := costing.Input{
		UnitPerBatch:        p.UnitPerBatch,
		MenitKerjaPerBatch:  p.MenitKerjaPerBatch,
		TarifTenagaPerMenit: u.TarifTenagaPerMenit,
		OverheadPerBatch:    p.OverheadPerBatch,
		HargaJual:           p.HargaJual,
		BiayaPlatformPersen: p.BiayaPlatformPersen,
		TargetMargin:        TargetEfektif(u, p),
		PembulatanHarga:     int64(u.PembulatanHarga),
	}
	for _, it := range items {
		ci := costing.Item{BahanID: it.BahanID, Takaran: it.Takaran, Basis: it.Basis}
		if it.Bahan != nil {
			ci.Nama = it.Bahan.Nama
			ci.Tipe = it.Bahan.Tipe
			ci.Satuan = it.Bahan.SatuanDasar
			ci.HargaPerSatuan = it.Bahan.HargaPerSatuan
		}
		if h, ok := override[it.BahanID]; ok {
			h := h
			ci.HargaPerSatuan = &h
		}
		in.Items = append(in.Items, ci)
	}
	return in
}

// HitungProduk menghitung hasil terkini produk dari data tersimpan.
func HitungProduk(db *gorm.DB, u *models.Usaha, p *models.Produk) (costing.Hasil, []models.ResepItem, error) {
	items, err := LoadResep(db, p.ID)
	if err != nil {
		return costing.Hasil{}, nil, err
	}
	return costing.Hitung(BuildInput(u, p, items, nil)), items, nil
}

// Snapshot adalah nilai cache produk sebelum dihitung ulang.
type Snapshot struct {
	Hpp    *decimal.Decimal
	Margin *decimal.Decimal
	Status string
}

// Recalc menghitung ulang produk, memperbarui kolom cache (hpp_terkini, margin_terkini,
// status_margin), dan menulis hpp_riwayat bila ada perubahan (atau selalu bila force).
func Recalc(tx *gorm.DB, u *models.Usaha, p *models.Produk, pemicu string, bahanID *string, force bool) (Snapshot, costing.Hasil, error) {
	before := Snapshot{Hpp: p.HppTerkini, Margin: p.MarginTerkini, Status: p.StatusMargin}
	hasil, _, err := HitungProduk(tx, u, p)
	if err != nil {
		return before, hasil, err
	}

	updates := map[string]any{"status_margin": hasil.Status}
	if hasil.AdaResep {
		hpp, margin := hasil.HPP.Round(4), hasil.Margin.Round(4)
		updates["hpp_terkini"] = hpp
		updates["margin_terkini"] = margin
		p.HppTerkini, p.MarginTerkini = &hpp, &margin
	} else {
		updates["hpp_terkini"] = nil
		updates["margin_terkini"] = nil
		p.HppTerkini, p.MarginTerkini = nil, nil
	}
	p.StatusMargin = hasil.Status
	if err := tx.Model(&models.Produk{}).Where("id = ?", p.ID).Updates(updates).Error; err != nil {
		return before, hasil, err
	}

	changed := before.Status != hasil.Status || !decEq(before.Hpp, p.HppTerkini) || !decEq(before.Margin, p.MarginTerkini)
	if hasil.AdaResep && (changed || force) {
		r := models.HppRiwayat{
			ProdukID:     p.ID,
			Hpp:          *p.HppTerkini,
			HargaJual:    p.HargaJual,
			Margin:       *p.MarginTerkini,
			Status:       hasil.Status,
			Pemicu:       pemicu,
			BahanID:      bahanID,
			DihitungPada: time.Now(),
		}
		if err := tx.Create(&r).Error; err != nil {
			return before, hasil, err
		}
	}
	return before, hasil, nil
}

// RecalcSemua menghitung ulang semua produk usaha (dipakai saat parameter usaha berubah).
func RecalcSemua(tx *gorm.DB, u *models.Usaha, pemicu string) (int, error) {
	var produk []models.Produk
	if err := tx.Where("usaha_id = ?", u.ID).Find(&produk).Error; err != nil {
		return 0, err
	}
	for i := range produk {
		if _, _, err := Recalc(tx, u, &produk[i], pemicu, nil, false); err != nil {
			return 0, err
		}
	}
	return len(produk), nil
}

func decEq(a, b *decimal.Decimal) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return a.Equal(*b)
}
