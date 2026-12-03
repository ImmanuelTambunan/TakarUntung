package handlers

import (
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
)

// Angka dikirim dengan 2 desimal; pembulatan ke rupiah penuh dilakukan saat ditampilkan.
func r2(d decimal.Decimal) decimal.Decimal { return d.Round(2) }

func r2p(d *decimal.Decimal) *decimal.Decimal {
	if d == nil {
		return nil
	}
	v := d.Round(2)
	return &v
}

func hasilView(h costing.Hasil) gin.H {
	items := make([]gin.H, 0, len(h.Items))
	for _, it := range h.Items {
		items = append(items, gin.H{
			"bahan_id":        it.BahanID,
			"nama":            it.Nama,
			"tipe":            it.Tipe,
			"biaya_per_batch": r2(it.BiayaPerBatch),
			"biaya_per_unit":  r2(it.BiayaPerUnit),
			"porsi_persen":    r2(it.PorsiPersen),
			"harga_kosong":    it.HargaKosong,
		})
	}
	out := gin.H{
		"ada_resep":     h.AdaResep,
		"hpp":           r2(h.HPP),
		"laba_per_unit": r2(h.LabaPerUnit),
		"margin":        r2(h.Margin),
		"status":        h.Status,
		"target_margin": r2(h.TargetMargin),
		"rincian": gin.H{
			"bahan":    r2(h.Rincian.Bahan),
			"tenaga":   r2(h.Rincian.Tenaga),
			"overhead": r2(h.Rincian.Overhead),
			"kemasan":  r2(h.Rincian.Kemasan),
			"platform": r2(h.Rincian.Platform),
		},
		"items":                    items,
		"total_bahan_batch":        r2(h.TotalBahanBatch),
		"tenaga_batch":             r2(h.TenagaBatch),
		"harga_rekomendasi":        r2p(h.HargaRekomendasi),
		"harga_rekomendasi_mentah": r2p(h.HargaRekMentah),
		"harga_kosong":             h.HargaKosong,
	}
	if h.RekomendasiGalat != "" {
		out["rekomendasi_galat"] = h.RekomendasiGalat
	}
	return out
}

// produkRingkas dipakai daftar produk: memakai kolom cache agar cepat.
func produkRingkas(u *models.Usaha, p *models.Produk, jumlahResep int64) gin.H {
	var laba *decimal.Decimal
	if p.HppTerkini != nil {
		f := p.BiayaPlatformPersen.Div(decimal.NewFromInt(100))
		l := p.HargaJual.Mul(decimal.NewFromInt(1).Sub(f)).Sub(*p.HppTerkini).Round(2)
		laba = &l
	}
	return gin.H{
		"id":                    p.ID,
		"nama":                  p.Nama,
		"unit_per_batch":        p.UnitPerBatch,
		"harga_jual":            p.HargaJual,
		"biaya_platform_persen": p.BiayaPlatformPersen,
		"target_margin":         p.TargetMargin,
		"target_margin_efektif": services.TargetEfektif(u, p),
		"menit_kerja_per_batch": p.MenitKerjaPerBatch,
		"overhead_per_batch":    p.OverheadPerBatch,
		"aktif":                 p.Aktif,
		"tampil_katalog":        p.TampilKatalog,
		"deskripsi":             p.Deskripsi,
		"hpp":                   r2p(p.HppTerkini),
		"margin":                r2p(p.MarginTerkini),
		"laba_per_unit":         laba,
		"status":                p.StatusMargin,
		"jumlah_bahan":          jumlahResep,
		"updated_at":            p.UpdatedAt,
	}
}

func bahanView(b *models.Bahan, dipakai int64) gin.H {
	return gin.H{
		"id":               b.ID,
		"nama":             b.Nama,
		"tipe":             b.Tipe,
		"satuan_dasar":     b.SatuanDasar,
		"harga_per_satuan": b.HargaPerSatuan,
		"aktif":            b.Aktif,
		"dipakai_produk":   dipakai,
		"updated_at":       b.UpdatedAt,
	}
}

func hargaView(h *models.HargaBahan) gin.H {
	return gin.H{
		"id":               h.ID,
		"harga_beli":       h.HargaBeli,
		"jumlah_beli":      h.JumlahBeli,
		"harga_per_satuan": h.HargaPerSatuan,
		"tanggal":          fmtDate(h.Tanggal),
		"catatan":          h.Catatan,
		"created_at":       h.CreatedAt,
	}
}

func dampakView(ev *models.DampakHarga, bahan *models.Bahan) gin.H {
	items := make([]gin.H, 0, len(ev.Produk))
	for _, it := range ev.Produk {
		nama := ""
		if it.Produk != nil {
			nama = it.Produk.Nama
		}
		items = append(items, gin.H{
			"produk_id":   it.ProdukID,
			"nama":        nama,
			"hpp_lama":    r2p(it.HppLama),
			"hpp_baru":    r2p(it.HppBaru),
			"margin_lama": r2p(it.MarginLama),
			"margin_baru": r2p(it.MarginBaru),
			"status_lama": it.StatusLama,
			"status_baru": it.StatusBaru,
			"harga_jual":  it.HargaJual,
			"harga_saran": r2p(it.HargaSaran),
		})
	}
	bv := gin.H{"id": ev.BahanID}
	if bahan != nil {
		bv = gin.H{"id": bahan.ID, "nama": bahan.Nama, "tipe": bahan.Tipe, "satuan_dasar": bahan.SatuanDasar}
	}
	bv["harga_lama"] = r2p(ev.HargaLama)
	bv["harga_baru"] = r2(ev.HargaBaru)
	bv["perubahan_persen"] = ev.PerubahanPersen
	return gin.H{
		"id":               ev.ID,
		"bahan":            bv,
		"jumlah_terdampak": ev.JumlahTerdampak,
		"produk_terdampak": items,
		"created_at":       ev.CreatedAt,
	}
}

func userView(u *models.User) gin.H {
	return gin.H{"id": u.ID, "nama": u.Nama, "email": u.Email, "role": u.Role}
}

func usahaView(u *models.Usaha) gin.H {
	return gin.H{
		"id":                     u.ID,
		"nama":                   u.Nama,
		"jenis":                  u.Jenis,
		"kota":                   u.Kota,
		"target_margin":          u.TargetMargin,
		"tarif_tenaga_per_menit": u.TarifTenagaPerMenit,
		"biaya_tetap_bulanan":    u.BiayaTetapBulanan,
		"pembulatan_harga":       u.PembulatanHarga,
		"onboarding_selesai":     u.OnboardingSelesai,
		"katalog_aktif":          u.KatalogAktif,
		"katalog_slug":           u.KatalogSlug,
		"whatsapp":               u.Whatsapp,
		"katalog_deskripsi":      u.KatalogDeskripsi,
	}
}
