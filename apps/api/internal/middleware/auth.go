// Package middleware berisi autentikasi, otorisasi peran, batas laju, CORS, dan pemulihan galat.
package middleware

import (
	"strings"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/auth"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	ctxUser    = "auth.user"
	ctxTokenID = "auth.token_id"
)

// RequireAuth memeriksa header Authorization: Bearer <token>.
func RequireAuth(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			httpx.Unauthorized(c)
			return
		}
		tok, user, err := auth.Resolve(db, strings.TrimPrefix(h, "Bearer "))
		if err != nil {
			httpx.Unauthorized(c)
			return
		}
		// Usaha yang ditangguhkan admin tidak dapat dipakai, termasuk token yang masih berlaku.
		if user.Role != models.RoleAdmin && UsahaDitangguhkan(db, user.UsahaID) {
			Ditangguhkan(c)
			return
		}
		c.Set(ctxUser, user)
		c.Set(ctxTokenID, tok.ID)
		c.Next()
	}
}

// UsahaDitangguhkan bernilai true bila admin menangguhkan usaha ini (ADM-01).
func UsahaDitangguhkan(db *gorm.DB, usahaID string) bool {
	var n int64
	db.Model(&models.Usaha{}).Where("id = ? AND ditangguhkan_pada IS NOT NULL", usahaID).Count(&n)
	return n > 0
}

// Ditangguhkan menulis 403 dengan kode khusus agar antarmuka bisa menampilkan pesan yang jelas.
func Ditangguhkan(c *gin.Context) {
	httpx.Error(c, 403, "usaha_ditangguhkan",
		"Akun usaha ini sedang ditangguhkan oleh pengelola TakarUntung. Hubungi pengelola untuk membukanya kembali.", nil)
}

// UsahaMember hanya meloloskan pemilik dan staf; admin tidak dapat membuka data usaha mana pun.
func UsahaMember() gin.HandlerFunc {
	return func(c *gin.Context) {
		if CurrentUser(c).Role == models.RoleAdmin {
			httpx.Forbidden(c)
			return
		}
		c.Next()
	}
}

// AdminOnly membatasi rute /admin untuk pengelola platform (ADM-01).
func AdminOnly() gin.HandlerFunc {
	return func(c *gin.Context) {
		if CurrentUser(c).Role != models.RoleAdmin {
			httpx.Forbidden(c)
			return
		}
		c.Next()
	}
}

// OwnerOnly menolak staf dengan 403 (AUTH-03, ALT-6).
func OwnerOnly() gin.HandlerFunc {
	return func(c *gin.Context) {
		if CurrentUser(c).Role != models.RoleOwner {
			httpx.Forbidden(c)
			return
		}
		c.Next()
	}
}

func CurrentUser(c *gin.Context) *models.User {
	u, _ := c.Get(ctxUser)
	return u.(*models.User)
}

// UsahaID adalah kunci isolasi data (AUTH-04): setiap query dibatasi dengan nilai ini.
func UsahaID(c *gin.Context) string { return CurrentUser(c).UsahaID }

func TokenID(c *gin.Context) string { return c.GetString(ctxTokenID) }
