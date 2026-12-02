package handlers

import (
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

func penjualanView(pj *models.Penjualan) gin.H {
	nama := ""
	if pj.Produk != nil {
		nama = pj.Produk.Nama
	}
	return gin.H{
		"id":                             pj.ID,
		"produk_id":                      pj.ProdukID,
		"produk_nama":                    nama,
		"tanggal":                        fmtDate(pj.Tanggal),
		"jumlah":                         pj.Jumlah,
		"harga_jual_snapshot":            pj.HargaJualSnapshot,
		"biaya_platform_persen_snapshot": pj.BiayaPlatformPersenSnapshot,
		"hpp_snapshot":                   r2(pj.HppSnapshot),
		"omzet":                          pj.HargaJualSnapshot.Mul(decimal.NewFromInt(int64(pj.Jumlah))),
		"laba":                           r2(costing.LabaAktual(pj.Jumlah, pj.HargaJualSnapshot, pj.BiayaPlatformPersenSnapshot, pj.HppSnapshot)),
		"created_at":                     pj.CreatedAt,
	}
}

// ListPenjualan GET /penjualan?dari=&sampai=&produk_id= (PNJ-01).
func (h *Handler) ListPenjualan(c *gin.Context) {
	p := httpx.Paginate(c)
	q := h.scoped(c).Model(&models.Penjualan{})
	if d := c.Query("dari"); d != "" {
		q = q.Where("tanggal >= ?", d)
	}
	if s := c.Query("sampai"); s != "" {
		q = q.Where("tanggal <= ?", s)
	}
	if id := c.Query("produk_id"); id != "" {
		q = q.Where("produk_id = ?", id)
	}
	q = q.Session(&gorm.Session{})
	var all []models.Penjualan
	if err := q.Find(&all).Error; err != nil {
		fail(c, err)
		return
	}
	jumlah, omzet, laba := 0, decimal.Zero, decimal.Zero
	for _, pj := range all {
		jumlah += pj.Jumlah
		omzet = omzet.Add(pj.HargaJualSnapshot.Mul(decimal.NewFromInt(int64(pj.Jumlah))))
		laba = laba.Add(costing.LabaAktual(pj.Jumlah, pj.HargaJualSnapshot, pj.BiayaPlatformPersenSnapshot, pj.HppSnapshot))
	}

	var list []models.Penjualan
	if err := q.Preload("Produk").Order("tanggal DESC, created_at DESC").Offset(p.Offset()).Limit(p.PerPage).Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(list))
	for i := range list {
		out = append(out, penjualanView(&list[i]))
	}
	c.JSON(200, gin.H{"data": out, "meta": gin.H{
		"page": p.Page, "per_page": p.PerPage, "total": len(all),
		"ringkasan": gin.H{"jumlah_terjual": jumlah, "omzet": r2(omzet), "laba": r2(laba)},
	}})
}

type penjualanReq struct {
	ProdukID string `json:"produk_id"`
	Tanggal  string `json:"tanggal"`
	Jumlah   *int   `json:"jumlah"`
}

// CreatePenjualan POST /penjualan (PNJ-01): menyimpan snapshot harga jual, platform, dan HPP saat itu,
// sehingga perubahan harga bahan sesudahnya tidak mengubah laba penjualan lama.
func (h *Handler) CreatePenjualan(c *gin.Context) {
	var req penjualanReq
	if !bind(c, &req) {
		return
	}
	v := httpx.NewValidator()
	tanggal := v.Date("tanggal", req.Tanggal, true)
	if req.Jumlah == nil || *req.Jumlah < 1 {
		v.Add("jumlah", "Jumlah terjual minimal 1.")
	}
	var p models.Produk
	if v.Required("produk_id", req.ProdukID, "Produk") {
		if err := h.scoped(c).First(&p, "id = ?", req.ProdukID).Error; err != nil {
			if isNotFound(err) {
				httpx.NotFound(c, "Produk")
				return
			}
			fail(c, err)
			return
		}
		if !p.Aktif {
			v.Add("produk_id", p.Nama+" sedang nonaktif.")
		} else if p.HppTerkini == nil {
			v.Add("produk_id", p.Nama+" belum punya resep, sehingga labanya belum dapat dihitung.")
		}
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	uid := middleware.CurrentUser(c).ID
	pj := models.Penjualan{
		UsahaID:                     middleware.UsahaID(c),
		ProdukID:                    p.ID,
		Tanggal:                     tanggal,
		Jumlah:                      *req.Jumlah,
		HargaJualSnapshot:           p.HargaJual,
		BiayaPlatformPersenSnapshot: p.BiayaPlatformPersen,
		HppSnapshot:                 *p.HppTerkini,
		DibuatOleh:                  &uid,
	}
	if err := h.DB.Omit("Produk").Create(&pj).Error; err != nil {
		fail(c, err)
		return
	}
	pj.Produk = &p
	httpx.Created(c, penjualanView(&pj))
}

// DeletePenjualan DELETE /penjualan/{id}.
func (h *Handler) DeletePenjualan(c *gin.Context) {
	res := h.scoped(c).Where("id = ?", c.Param("id")).Delete(&models.Penjualan{})
	if res.Error != nil {
		fail(c, res.Error)
		return
	}
	if res.RowsAffected == 0 {
		httpx.NotFound(c, "Catatan penjualan")
		return
	}
	httpx.NoContent(c)
}
