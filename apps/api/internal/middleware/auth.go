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
		c.Set(ctxUser, user)
		c.Set(ctxTokenID, tok.ID)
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
