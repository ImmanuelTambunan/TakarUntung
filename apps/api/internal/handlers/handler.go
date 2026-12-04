// Package handlers berisi controller tipis per sumber daya (Bab IX PRD).
// Setiap query dibatasi usaha_id milik pengguna (AUTH-04): ID milik usaha lain selalu 404.
package handlers

import (
	"errors"
	"log"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/go-sql-driver/mysql"
	"gorm.io/gorm"
)

type Handler struct {
	DB      *gorm.DB
	Cfg     config.Config
	Limiter *middleware.LoginLimiter
	// Publik membatasi permintaan katalog publik per IP (tanpa login).
	Publik *middleware.LoginLimiter
}

func New(db *gorm.DB, cfg config.Config) *Handler {
	return &Handler{DB: db, Cfg: cfg, Limiter: middleware.NewLoginLimiter(5, time.Minute), Publik: middleware.NewLoginLimiter(120, time.Minute)}
}

// scoped membatasi query ke usaha milik pengguna yang sedang masuk.
func (h *Handler) scoped(c *gin.Context) *gorm.DB {
	return h.DB.Where("usaha_id = ?", middleware.UsahaID(c))
}

func (h *Handler) usaha(c *gin.Context) (*models.Usaha, error) {
	var u models.Usaha
	err := h.DB.First(&u, "id = ?", middleware.UsahaID(c)).Error
	return &u, err
}

// fail menulis galat 500 generik dan mencatat detailnya di log server saja.
func fail(c *gin.Context, err error) {
	log.Printf("galat %s %s: %v", c.Request.Method, c.Request.URL.Path, err)
	httpx.ServerError(c)
}

func isNotFound(err error) bool { return errors.Is(err, gorm.ErrRecordNotFound) }

func isDuplicate(err error) bool {
	var me *mysql.MySQLError
	return errors.As(err, &me) && me.Number == 1062
}

func bind(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil {
		httpx.BadJSON(c)
		return false
	}
	return true
}

func fmtDate(t time.Time) string { return t.Format("2006-01-02") }
