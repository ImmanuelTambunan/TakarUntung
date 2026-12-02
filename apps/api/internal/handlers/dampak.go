package handlers

import (
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ListDampak GET /dampak?dari=&bahan_id=&page= : riwayat Efek Domino Harga (DMP-01).
func (h *Handler) ListDampak(c *gin.Context) {
	p := httpx.Paginate(c)
	q := h.scoped(c).Model(&models.DampakHarga{})
	if d := c.Query("dari"); d != "" {
		q = q.Where("created_at >= ?", d)
	}
	if b := c.Query("bahan_id"); b != "" {
		q = q.Where("bahan_id = ?", b)
	}
	if c.Query("hanya_terdampak") == "1" {
		q = q.Where("jumlah_terdampak > 0")
	}
	q = q.Session(&gorm.Session{})
	var total int64
	q.Count(&total)
	var list []models.DampakHarga
	err := q.Preload("Bahan").Preload("Produk").Preload("Produk.Produk").
		Order("created_at DESC").Offset(p.Offset()).Limit(p.PerPage).Find(&list).Error
	if err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(list))
	for i := range list {
		services.UrutkanDampak(list[i].Produk)
		out = append(out, dampakView(&list[i], list[i].Bahan))
	}
	httpx.List(c, out, p, total)
}
