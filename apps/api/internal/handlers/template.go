package handlers

import (
	"net/http"
	"strings"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// Pemilik memakai template resep dari admin (ADM-01) untuk membuat produk lebih cepat.

// bahanUsahaByNama memetakan nama bahan (huruf kecil) ke bahan milik usaha.
func (h *Handler) bahanUsahaByNama(c *gin.Context) map[string]models.Bahan {
	var list []models.Bahan
	h.scoped(c).Find(&list)
	out := make(map[string]models.Bahan, len(list))
	for _, b := range list {
		out[strings.ToLower(b.Nama)] = b
	}
	return out
}

// ListTemplatePemilik GET /template-resep: template aktif, ditandai bahan mana yang sudah dimiliki.
func (h *Handler) ListTemplatePemilik(c *gin.Context) {
	var list []models.TemplateResep
	if err := h.DB.Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("urutan") }).
		Where("aktif = ?", true).Order("nama").Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	usaha, _ := h.usaha(c)
	punya := h.bahanUsahaByNama(c)
	out := make([]gin.H, 0, len(list))
	for i := range list {
		row := templateView(&list[i])
		items := row["items"].([]gin.H)
		for j, it := range list[i].Items {
			b, ok := punya[strings.ToLower(it.NamaBahan)]
			items[j]["tersedia"] = ok && b.SatuanDasar == it.SatuanDasar
			items[j]["ada_harga"] = ok && b.HargaPerSatuan != nil
		}
		// Template dengan jenis usaha yang sama ditampilkan lebih dulu oleh antarmuka.
		row["cocok_jenis"] = usaha != nil && usaha.Jenis == list[i].Jenis
		delete(row, "aktif")
		out = append(out, row)
	}
	httpx.OK(c, out)
}

type pakaiTemplateReq struct {
	Nama      *string          `json:"nama"`
	HargaJual *decimal.Decimal `json:"harga_jual"`
}

// PakaiTemplate POST /template-resep/{id}/pakai: buat produk beserta resepnya dari template.
// Bahan yang belum ada dibuat tanpa harga, lalu dilaporkan agar pemilik mengisi harganya.
func (h *Handler) PakaiTemplate(c *gin.Context) {
	t, ok := h.findTemplate(c, true)
	if !ok {
		return
	}
	var req pakaiTemplateReq
	if !bind(c, &req) {
		return
	}
	nama := t.Nama
	if req.Nama != nil && strings.TrimSpace(*req.Nama) != "" {
		nama = strings.TrimSpace(*req.Nama)
	}
	p := models.Produk{
		UsahaID:             middleware.UsahaID(c),
		BiayaPlatformPersen: decimal.Zero,
		OverheadPerBatch:    decimal.Zero,
		MenitKerjaPerBatch:  t.MenitKerjaPerBatch,
		Aktif:               true,
		TampilKatalog:       true,
		StatusMargin:        models.StatusBelumAdaResep,
	}
	unit := t.UnitPerBatch
	v := h.validateProduk(c, &produkReq{Nama: &nama, UnitPerBatch: &unit, HargaJual: req.HargaJual}, &p, true)

	punya := h.bahanUsahaByNama(c)
	for _, it := range t.Items {
		if b, ok := punya[strings.ToLower(it.NamaBahan)]; ok && b.SatuanDasar != it.SatuanDasar {
			v.Add("items", b.Nama+" sudah ada dengan satuan "+b.SatuanDasar+", berbeda dari template ("+it.SatuanDasar+"). Ganti nama bahan Anda atau susun resep manual.")
		}
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	bahanBaru := []string{}
	tanpaHarga := []string{}
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Omit("ResepItems").Create(&p).Error; err != nil {
			return err
		}
		now := time.Now()
		for i, it := range t.Items {
			b, ok := punya[strings.ToLower(it.NamaBahan)]
			if !ok {
				b = models.Bahan{UsahaID: usaha.ID, Nama: it.NamaBahan, Tipe: it.Tipe, SatuanDasar: it.SatuanDasar, Aktif: true}
				if err := tx.Create(&b).Error; err != nil {
					return err
				}
				bahanBaru = append(bahanBaru, b.Nama)
			}
			if b.HargaPerSatuan == nil {
				tanpaHarga = append(tanpaHarga, b.Nama)
			}
			basis := it.Basis
			if b.Tipe == models.TipeKemasan {
				basis = models.BasisPerUnit
			}
			row := models.ResepItem{ProdukID: p.ID, BahanID: b.ID, Takaran: it.Takaran, Basis: basis,
				CreatedAt: now.Add(time.Duration(i) * time.Millisecond)}
			if err := tx.Omit("Bahan").Create(&row).Error; err != nil {
				return err
			}
		}
		_, _, err := services.Recalc(tx, usaha, &p, models.PemicuResep, nil, true)
		return err
	})
	if isDuplicate(err) {
		httpx.Invalid(c, map[string][]string{"nama": {"Nama produk sudah ada."}})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": gin.H{
		"produk":            produkRingkas(usaha, &p, int64(len(t.Items))),
		"bahan_baru":        bahanBaru,
		"bahan_tanpa_harga": tanpaHarga,
	}})
}
