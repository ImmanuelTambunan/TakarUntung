package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
)

// Katalog publik (KTL-01): etalase produk aktif yang dapat dibuka pembeli tanpa login.
// Pembeli memesan lewat WhatsApp usaha. HPP, margin, dan resep tidak pernah dikirim.

var (
	errSlugDipakai = errors.New("slug katalog dipakai")
	reSlug         = regexp.MustCompile(`^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$`)
	reNonDigit     = regexp.MustCompile(`\D`)
)

// slugDicadangkan tidak boleh dipakai karena mudah disalahartikan sebagai halaman resmi.
var slugDicadangkan = map[string]bool{"admin": true, "api": true, "masuk": true, "daftar": true, "takaruntung": true}

// NormalisasiWhatsapp mengubah 08xx, +62 8xx, atau 62 8xx menjadi format wa.me (62...).
// Mengembalikan string kosong bila tidak valid.
func NormalisasiWhatsapp(raw string) string {
	d := reNonDigit.ReplaceAllString(raw, "")
	switch {
	case strings.HasPrefix(d, "0"):
		d = "62" + d[1:]
	case strings.HasPrefix(d, "8"):
		d = "62" + d
	}
	if !strings.HasPrefix(d, "62") || len(d) < 10 || len(d) > 15 {
		return ""
	}
	return d
}

func kosongJadiNil(s string) *string {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	return &s
}

// validateKatalog memeriksa dan menerapkan isian katalog dari PUT /usaha.
func (h *Handler) validateKatalog(c *gin.Context, v *httpx.Validator, req *usahaReq, u *models.Usaha) {
	if req.KatalogSlug != nil {
		slug := strings.ToLower(strings.TrimSpace(*req.KatalogSlug))
		switch {
		case slug == "":
			u.KatalogSlug = nil
		case !reSlug.MatchString(slug):
			v.Add("katalog_slug", "Alamat katalog 3-40 karakter: huruf kecil, angka, dan tanda hubung.")
		case slugDicadangkan[slug]:
			v.Add("katalog_slug", "Alamat katalog ini tidak dapat dipakai.")
		default:
			u.KatalogSlug = &slug
		}
	}
	if req.Whatsapp != nil {
		if strings.TrimSpace(*req.Whatsapp) == "" {
			u.Whatsapp = nil
		} else if wa := NormalisasiWhatsapp(*req.Whatsapp); wa == "" {
			v.Add("whatsapp", "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.")
		} else {
			u.Whatsapp = &wa
		}
	}
	if req.KatalogDeskripsi != nil {
		d := strings.TrimSpace(*req.KatalogDeskripsi)
		v.MaxLen("katalog_deskripsi", d, 280, "Deskripsi katalog")
		u.KatalogDeskripsi = kosongJadiNil(d)
	}
	if req.KatalogAktif != nil {
		u.KatalogAktif = *req.KatalogAktif
	}
	if u.KatalogAktif {
		if u.KatalogSlug == nil && v.Errors["katalog_slug"] == nil {
			v.Add("katalog_slug", "Isi alamat katalog sebelum katalog diaktifkan.")
		}
		if u.Whatsapp == nil && v.Errors["whatsapp"] == nil {
			v.Add("whatsapp", "Isi nomor WhatsApp agar pembeli dapat memesan.")
		}
	}
}

// KatalogPublik GET /publik/katalog/{slug}: tanpa token.
func (h *Handler) KatalogPublik(c *gin.Context) {
	if ok, retry := h.Publik.Allow(c.ClientIP()); !ok {
		c.Header("Retry-After", fmt.Sprint(retry))
		httpx.Error(c, http.StatusTooManyRequests, "too_many_requests", "Terlalu banyak permintaan. Coba lagi sebentar.", nil)
		return
	}
	slug := strings.ToLower(c.Param("slug"))
	var u models.Usaha
	if !reSlug.MatchString(slug) ||
		h.DB.Where("katalog_slug = ? AND katalog_aktif = ? AND ditangguhkan_pada IS NULL", slug, true).First(&u).Error != nil {
		httpx.NotFound(c, "Katalog")
		return
	}
	var produk []models.Produk
	if err := h.DB.Where("usaha_id = ? AND aktif = ? AND tampil_katalog = ?", u.ID, true, true).
		Order("nama").Find(&produk).Error; err != nil {
		fail(c, err)
		return
	}
	items := make([]gin.H, 0, len(produk))
	for _, p := range produk {
		items = append(items, gin.H{"id": p.ID, "nama": p.Nama, "deskripsi": p.Deskripsi, "harga_jual": p.HargaJual})
	}
	c.Header("Cache-Control", "public, max-age=60")
	httpx.OK(c, gin.H{
		"usaha": gin.H{
			"nama":      u.Nama,
			"jenis":     u.Jenis,
			"kota":      u.Kota,
			"deskripsi": u.KatalogDeskripsi,
			"whatsapp":  u.Whatsapp,
			"slug":      u.KatalogSlug,
		},
		"produk": items,
	})
}
