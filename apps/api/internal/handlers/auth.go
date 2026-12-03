package handlers

import (
	"fmt"
	"net/http"
	"sort"
	"strings"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/auth"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

type registerReq struct {
	Nama       string `json:"nama"`
	Email      string `json:"email"`
	Password   string `json:"password"`
	NamaUsaha  string `json:"nama_usaha"`
	JenisUsaha string `json:"jenis_usaha"`
}

func jenisKeys() []string {
	keys := make([]string, 0, len(models.JenisUsaha))
	for k := range models.JenisUsaha {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

// JenisUsaha GET /meta/jenis-usaha: daftar tetap jenis usaha untuk formulir registrasi.
func (h *Handler) JenisUsaha(c *gin.Context) {
	out := []gin.H{}
	for _, k := range jenisKeys() {
		out = append(out, gin.H{"value": k, "label": models.JenisUsaha[k]})
	}
	httpx.OK(c, out)
}

// Register POST /auth/register (AUTH-01): membuat usaha dan pemilik dalam satu transaksi.
func (h *Handler) Register(c *gin.Context) {
	var req registerReq
	if !bind(c, &req) {
		return
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	req.Nama = strings.TrimSpace(req.Nama)
	req.NamaUsaha = strings.TrimSpace(req.NamaUsaha)

	v := httpx.NewValidator()
	if v.Required("nama", req.Nama, "Nama") {
		v.MaxLen("nama", req.Nama, 100, "Nama")
	}
	if v.Required("email", req.Email, "Email") {
		v.Email("email", req.Email)
		v.MaxLen("email", req.Email, 150, "Email")
	}
	if len(req.Password) < 8 {
		v.Add("password", "Kata sandi minimal 8 karakter.")
	}
	if v.Required("nama_usaha", req.NamaUsaha, "Nama usaha") {
		v.MaxLen("nama_usaha", req.NamaUsaha, 120, "Nama usaha")
	}
	if v.Required("jenis_usaha", req.JenisUsaha, "Jenis usaha") {
		v.In("jenis_usaha", req.JenisUsaha, jenisKeys(), "Jenis usaha")
	}
	if !v.Has("email") {
		var n int64
		h.DB.Model(&models.User{}).Where("email = ?", req.Email).Count(&n)
		if n > 0 {
			v.Add("email", "Email sudah terdaftar.")
		}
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
	usaha := models.Usaha{
		Nama:                req.NamaUsaha,
		Jenis:               req.JenisUsaha,
		TargetMargin:        decimal.NewFromInt(30),
		TarifTenagaPerMenit: decimal.Zero,
		BiayaTetapBulanan:   decimal.Zero,
		PembulatanHarga:     500,
	}
	user := models.User{Nama: req.Nama, Email: req.Email, Password: hash, Role: models.RoleOwner}
	var token string
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&usaha).Error; err != nil {
			return err
		}
		user.UsahaID = usaha.ID
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
		token, err = auth.IssueToken(tx, user.ID, h.Cfg.TokenTTL)
		return err
	})
	if isDuplicate(err) {
		httpx.Invalid(c, map[string][]string{"email": {"Email sudah terdaftar."}})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	httpx.Created(c, gin.H{"token": token, "user": userView(&user), "usaha": usahaView(&usaha)})
}

type loginReq struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Login POST /auth/login (AUTH-02). Maksimal 5 percobaan per menit per IP dan email.
func (h *Handler) Login(c *gin.Context) {
	var req loginReq
	if !bind(c, &req) {
		return
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	v := httpx.NewValidator()
	v.Required("email", req.Email, "Email")
	v.Required("password", req.Password, "Kata sandi")
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	key := c.ClientIP() + "|" + req.Email
	if ok, retry := h.Limiter.Allow(key); !ok {
		c.Header("Retry-After", fmt.Sprint(retry))
		httpx.Error(c, http.StatusTooManyRequests, "too_many_attempts",
			fmt.Sprintf("Terlalu banyak percobaan. Coba lagi dalam %d detik.", retry), nil)
		return
	}

	var user models.User
	if err := h.DB.Where("email = ?", req.Email).First(&user).Error; err != nil || !auth.CheckPassword(user.Password, req.Password) {
		// Pesan generik: tidak menyebut apakah email terdaftar.
		httpx.Error(c, http.StatusUnauthorized, "invalid_credentials", "Email atau kata sandi salah.", nil)
		return
	}
	h.Limiter.Reset(key)
	if user.Role != models.RoleAdmin && middleware.UsahaDitangguhkan(h.DB, user.UsahaID) {
		middleware.Ditangguhkan(c)
		return
	}

	token, err := auth.IssueToken(h.DB, user.ID, h.Cfg.TokenTTL)
	if err != nil {
		fail(c, err)
		return
	}
	if user.Role == models.RoleAdmin {
		httpx.OK(c, gin.H{"token": token, "user": userView(&user), "usaha": nil})
		return
	}
	var usaha models.Usaha
	h.DB.First(&usaha, "id = ?", user.UsahaID)
	httpx.OK(c, gin.H{"token": token, "user": userView(&user), "usaha": usahaView(&usaha)})
}

// Logout POST /auth/logout: mencabut token yang sedang dipakai.
func (h *Handler) Logout(c *gin.Context) {
	if err := auth.Revoke(h.DB, middleware.TokenID(c)); err != nil {
		fail(c, err)
		return
	}
	httpx.NoContent(c)
}

// Me GET /auth/me: profil, peran, dan usaha.
func (h *Handler) Me(c *gin.Context) {
	u := middleware.CurrentUser(c)
	if u.Role == models.RoleAdmin {
		httpx.OK(c, gin.H{"user": userView(u), "usaha": nil})
		return
	}
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	httpx.OK(c, gin.H{"user": userView(u), "usaha": usahaView(usaha)})
}

// HapusAkun DELETE /akun: pemilik menghapus usaha beserta seluruh datanya (Data Privacy).
func (h *Handler) HapusAkun(c *gin.Context) {
	usahaID := middleware.UsahaID(c)
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		// penjualan dihapus lebih dulu karena FK ke produk bersifat RESTRICT.
		if err := tx.Where("usaha_id = ?", usahaID).Delete(&models.Penjualan{}).Error; err != nil {
			return err
		}
		if err := tx.Where("produk_id IN (?)", tx.Model(&models.Produk{}).Select("id").Where("usaha_id = ?", usahaID)).
			Delete(&models.ResepItem{}).Error; err != nil {
			return err
		}
		return tx.Delete(&models.Usaha{}, "id = ?", usahaID).Error
	})
	if err != nil {
		fail(c, err)
		return
	}
	httpx.NoContent(c)
}
