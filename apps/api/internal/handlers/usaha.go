package handlers

import (
	"errors"
	"strings"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/auth"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// GetUsaha GET /usaha (USH-01).
func (h *Handler) GetUsaha(c *gin.Context) {
	u, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	httpx.OK(c, usahaView(u))
}

type usahaReq struct {
	Nama                *string          `json:"nama"`
	Jenis               *string          `json:"jenis"`
	Kota                *string          `json:"kota"`
	TargetMargin        *decimal.Decimal `json:"target_margin"`
	TarifTenagaPerMenit *decimal.Decimal `json:"tarif_tenaga_per_menit"`
	BiayaTetapBulanan   *decimal.Decimal `json:"biaya_tetap_bulanan"`
	PembulatanHarga     *int             `json:"pembulatan_harga"`
	OnboardingSelesai   *bool            `json:"onboarding_selesai"`
	KatalogAktif        *bool            `json:"katalog_aktif"`
	KatalogSlug         *string          `json:"katalog_slug"`
	Whatsapp            *string          `json:"whatsapp"`
	KatalogDeskripsi    *string          `json:"katalog_deskripsi"`
}

// UpdateUsaha PUT /usaha (USH-01). Mengubah tarif tenaga atau target margin
// memicu hitung ulang HPP semua produk.
func (h *Handler) UpdateUsaha(c *gin.Context) {
	var req usahaReq
	if !bind(c, &req) {
		return
	}
	u, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}

	v := httpx.NewValidator()
	if req.Nama != nil {
		n := strings.TrimSpace(*req.Nama)
		if v.Required("nama", n, "Nama usaha") {
			v.MaxLen("nama", n, 120, "Nama usaha")
		}
		u.Nama = n
	}
	if req.Jenis != nil {
		v.In("jenis", *req.Jenis, jenisKeys(), "Jenis usaha")
		u.Jenis = *req.Jenis
	}
	if req.Kota != nil {
		k := strings.TrimSpace(*req.Kota)
		v.MaxLen("kota", k, 80, "Kota")
		u.Kota = &k
	}
	if req.TargetMargin != nil {
		v.DecimalRange("target_margin", req.TargetMargin, "Target margin", httpx.Dec("1"), httpx.Dec("90"), true)
	}
	if req.TarifTenagaPerMenit != nil {
		v.DecimalRange("tarif_tenaga_per_menit", req.TarifTenagaPerMenit, "Tarif tenaga", httpx.Dec("0"), nil, true)
	}
	if req.BiayaTetapBulanan != nil {
		v.DecimalRange("biaya_tetap_bulanan", req.BiayaTetapBulanan, "Biaya tetap bulanan", httpx.Dec("0"), nil, true)
	}
	if req.PembulatanHarga != nil && (*req.PembulatanHarga < 1 || *req.PembulatanHarga > 100000) {
		v.Add("pembulatan_harga", "Kelipatan pembulatan antara 1 dan 100.000.")
	}
	h.validateKatalog(c, v, &req, u)
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	recalc := false
	if req.TargetMargin != nil && !req.TargetMargin.Equal(u.TargetMargin) {
		u.TargetMargin, recalc = *req.TargetMargin, true
	}
	if req.TarifTenagaPerMenit != nil && !req.TarifTenagaPerMenit.Equal(u.TarifTenagaPerMenit) {
		u.TarifTenagaPerMenit, recalc = *req.TarifTenagaPerMenit, true
	}
	if req.BiayaTetapBulanan != nil {
		u.BiayaTetapBulanan = *req.BiayaTetapBulanan
	}
	if req.PembulatanHarga != nil {
		u.PembulatanHarga = *req.PembulatanHarga
	}
	if req.OnboardingSelesai != nil {
		u.OnboardingSelesai = *req.OnboardingSelesai
	}

	dihitung := 0
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(u).Error; err != nil {
			if isDuplicate(err) {
				return errSlugDipakai
			}
			return err
		}
		if recalc {
			dihitung, err = services.RecalcSemua(tx, u, models.PemicuParameter)
			return err
		}
		return nil
	})
	if errors.Is(err, errSlugDipakai) {
		httpx.Invalid(c, map[string][]string{"katalog_slug": {"Alamat katalog sudah dipakai usaha lain."}})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	out := usahaView(u)
	out["produk_dihitung_ulang"] = dihitung
	httpx.OK(c, out)
}

// ListStaf GET /staf (AUTH-03).
func (h *Handler) ListStaf(c *gin.Context) {
	var users []models.User
	if err := h.scoped(c).Order("role, created_at").Find(&users).Error; err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(users))
	for i := range users {
		out = append(out, userView(&users[i]))
	}
	httpx.OK(c, out)
}

type stafReq struct {
	Nama     string `json:"nama"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

// CreateStaf POST /staf (AUTH-03): pemilik membuat akun staf.
func (h *Handler) CreateStaf(c *gin.Context) {
	var req stafReq
	if !bind(c, &req) {
		return
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Nama = strings.TrimSpace(req.Nama)
	v := httpx.NewValidator()
	if v.Required("nama", req.Nama, "Nama") {
		v.MaxLen("nama", req.Nama, 100, "Nama")
	}
	if v.Required("email", req.Email, "Email") {
		v.Email("email", req.Email)
	}
	if len(req.Password) < 8 {
		v.Add("password", "Kata sandi minimal 8 karakter.")
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	hash, err := auth.HashPassword(req.Password)
	if err != nil {
		fail(c, err)
		return
	}
	u := models.User{UsahaID: middleware.UsahaID(c), Nama: req.Nama, Email: req.Email, Password: hash, Role: models.RoleStaff}
	if err := h.DB.Create(&u).Error; err != nil {
		if isDuplicate(err) {
			httpx.Invalid(c, map[string][]string{"email": {"Email sudah terdaftar."}})
			return
		}
		fail(c, err)
		return
	}
	httpx.Created(c, userView(&u))
}

// DeleteStaf DELETE /staf/{id}.
func (h *Handler) DeleteStaf(c *gin.Context) {
	res := h.scoped(c).Where("id = ? AND role = ?", c.Param("id"), models.RoleStaff).Delete(&models.User{})
	if res.Error != nil {
		fail(c, res.Error)
		return
	}
	if res.RowsAffected == 0 {
		httpx.NotFound(c, "Akun staf")
		return
	}
	httpx.NoContent(c)
}
