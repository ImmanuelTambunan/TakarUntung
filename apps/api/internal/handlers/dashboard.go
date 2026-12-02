package handlers

import (
	"encoding/csv"
	"fmt"
	"strconv"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
)

// Ringkasan GET /dashboard/ringkasan (DSH-01).
func (h *Handler) Ringkasan(c *gin.Context) {
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	var produk []models.Produk
	if err := h.scoped(c).Where("aktif = ?", true).Find(&produk).Error; err != nil {
		fail(c, err)
		return
	}
	count := map[string]int{models.StatusSehat: 0, models.StatusTipis: 0, models.StatusRugi: 0, models.StatusBelumAdaResep: 0}
	terhitung := []models.Produk{}
	for _, p := range produk {
		count[p.StatusMargin]++
		if p.MarginTerkini != nil {
			terhitung = append(terhitung, p)
		}
	}
	// urutkan margin terendah (insertion sort kecil, maksimal puluhan produk)
	for i := 1; i < len(terhitung); i++ {
		for j := i; j > 0 && terhitung[j].MarginTerkini.LessThan(*terhitung[j-1].MarginTerkini); j-- {
			terhitung[j], terhitung[j-1] = terhitung[j-1], terhitung[j]
		}
	}
	if len(terhitung) > 5 {
		terhitung = terhitung[:5]
	}
	terendah := make([]gin.H, 0, len(terhitung))
	for i := range terhitung {
		terendah = append(terendah, produkRingkas(usaha, &terhitung[i], 0))
	}

	var jumlahBahan, bahanTanpaHarga, notif int64
	h.scoped(c).Model(&models.Bahan{}).Count(&jumlahBahan)
	h.scoped(c).Model(&models.Bahan{}).Where("harga_per_satuan IS NULL").Count(&bahanTanpaHarga)
	h.scoped(c).Model(&models.Notifikasi{}).Where("dibaca_pada IS NULL").Count(&notif)

	var dampak []models.DampakHarga
	h.scoped(c).Where("jumlah_terdampak > 0").Preload("Bahan").Preload("Produk").Preload("Produk.Produk").
		Order("created_at DESC").Limit(3).Find(&dampak)
	dv := make([]gin.H, 0, len(dampak))
	for i := range dampak {
		services.UrutkanDampak(dampak[i].Produk)
		dv = append(dv, dampakView(&dampak[i], dampak[i].Bahan))
	}

	httpx.OK(c, gin.H{
		"usaha":                 usahaView(usaha),
		"jumlah_produk":         len(produk),
		"status":                count,
		"margin_terendah":       terendah,
		"dampak_terbaru":        dv,
		"jumlah_bahan":          jumlahBahan,
		"bahan_tanpa_harga":     bahanTanpaHarga,
		"notifikasi_belum_baca": notif,
		"langkah": gin.H{
			"punya_bahan":  jumlahBahan > 0,
			"punya_produk": len(produk) > 0,
			"punya_resep":  len(produk)-count[models.StatusBelumAdaResep] > 0,
		},
	})
}

// Insight GET /dashboard/insight?periode=30 (PNJ-02, BEP-01).
func (h *Handler) Insight(c *gin.Context) {
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	periode, _ := strconv.Atoi(c.DefaultQuery("periode", "30"))
	if periode < 1 || periode > 365 {
		periode = 30
	}
	dari := today().AddDate(0, 0, -(periode - 1))
	penjualan, err := services.RingkasanPenjualan(h.DB, usaha.ID, dari)
	if err != nil {
		fail(c, err)
		return
	}
	insight, err := services.BuatInsight(h.DB, usaha, penjualan)
	if err != nil {
		fail(c, err)
		return
	}
	total := gin.H{"jumlah": 0, "omzet": decimal.Zero, "laba": decimal.Zero}
	jumlah, omzet, laba := 0, decimal.Zero, decimal.Zero
	for _, p := range penjualan {
		jumlah += p.Jumlah
		omzet = omzet.Add(p.Omzet)
		laba = laba.Add(p.Laba)
	}
	total["jumlah"], total["omzet"], total["laba"] = jumlah, omzet, laba
	// Laba bersih bulanan perkiraan = laba kotor periode dikurangi biaya tetap proporsional.
	tetap := usaha.BiayaTetapBulanan.Mul(decimal.NewFromInt(int64(periode))).Div(decimal.NewFromInt(30)).Round(2)
	total["biaya_tetap_periode"] = tetap
	total["laba_bersih"] = laba.Sub(tetap)

	var produk []models.Produk
	h.scoped(c).Where("aktif = ? AND hpp_terkini IS NOT NULL", true).Order("nama").Find(&produk)
	bep := make([]gin.H, 0, len(produk))
	for i := range produk {
		p := &produk[i]
		row := produkRingkas(usaha, p, 0)
		var unit *decimal.Decimal
		if l, ok := row["laba_per_unit"].(*decimal.Decimal); ok && l != nil {
			unit = costing.BEP(usaha.BiayaTetapBulanan, *l)
		}
		bep = append(bep, gin.H{"produk_id": p.ID, "nama": p.Nama, "laba_per_unit": row["laba_per_unit"], "unit_per_bulan": unit, "tercapai": unit != nil})
	}

	httpx.OK(c, gin.H{
		"periode_hari":        periode,
		"dari":                fmtDate(dari),
		"total":               total,
		"per_produk":          penjualan,
		"insight":             insight,
		"bep":                 bep,
		"biaya_tetap_bulanan": usaha.BiayaTetapBulanan,
	})
}

// ListNotifikasi GET /notifikasi?belum_dibaca=1 (NTF-01).
func (h *Handler) ListNotifikasi(c *gin.Context) {
	q := h.scoped(c)
	if c.Query("belum_dibaca") == "1" {
		q = q.Where("dibaca_pada IS NULL")
	}
	var list []models.Notifikasi
	if err := q.Order("created_at DESC").Limit(50).Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	var belum int64
	h.scoped(c).Model(&models.Notifikasi{}).Where("dibaca_pada IS NULL").Count(&belum)
	c.JSON(200, gin.H{"data": list, "meta": gin.H{"belum_dibaca": belum}})
}

// BacaNotifikasi PATCH /notifikasi/{id}/baca.
func (h *Handler) BacaNotifikasi(c *gin.Context) {
	var n models.Notifikasi
	if err := h.scoped(c).First(&n, "id = ?", c.Param("id")).Error; err != nil {
		if isNotFound(err) {
			httpx.NotFound(c, "Notifikasi")
			return
		}
		fail(c, err)
		return
	}
	if n.DibacaPada == nil {
		now := time.Now()
		n.DibacaPada = &now
		h.DB.Model(&n).Update("dibaca_pada", now)
	}
	httpx.OK(c, n)
}

// BacaSemuaNotifikasi PATCH /notifikasi/baca-semua.
func (h *Handler) BacaSemuaNotifikasi(c *gin.Context) {
	res := h.DB.Model(&models.Notifikasi{}).Where("usaha_id = ? AND dibaca_pada IS NULL", middleware.UsahaID(c)).
		Update("dibaca_pada", time.Now())
	if res.Error != nil {
		fail(c, res.Error)
		return
	}
	httpx.OK(c, gin.H{"ditandai": res.RowsAffected})
}

// EksporProduk GET /laporan/produk.csv (EXP-01): ringkasan HPP dan margin semua produk.
func (h *Handler) EksporProduk(c *gin.Context) {
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	var produk []models.Produk
	if err := h.scoped(c).Order("nama").Find(&produk).Error; err != nil {
		fail(c, err)
		return
	}
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="takaruntung-produk-%s.csv"`, time.Now().Format("2006-01-02")))
	c.Writer.Write([]byte("\xEF\xBB\xBF")) // BOM agar Excel membaca UTF-8
	w := csv.NewWriter(c.Writer)
	w.Comma = ';'
	w.Write([]string{"Produk", "Status", "Harga jual", "HPP", "Laba per unit", "Margin (%)", "Target margin (%)", "Harga rekomendasi", "Aktif"})
	for i := range produk {
		p := &produk[i]
		hasil, _, err := services.HitungProduk(h.DB, usaha, p)
		if err != nil {
			continue
		}
		rek := ""
		if hasil.HargaRekomendasi != nil {
			rek = hasil.HargaRekomendasi.String()
		}
		aktif := "ya"
		if !p.Aktif {
			aktif = "tidak"
		}
		w.Write([]string{
			p.Nama, hasil.Status, p.HargaJual.StringFixed(0), hasil.HPP.StringFixed(0), hasil.LabaPerUnit.StringFixed(0),
			hasil.Margin.StringFixed(2), hasil.TargetMargin.StringFixed(2), rek, aktif,
		})
	}
	w.Flush()
}
