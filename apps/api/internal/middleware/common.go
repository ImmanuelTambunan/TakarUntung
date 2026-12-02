package middleware

import (
	"log"
	"net/http"
	"runtime/debug"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/gin-gonic/gin"
)

// Recover mengubah panic menjadi galat 500 JSON tanpa membocorkan jejak tumpukan ke klien.
func Recover() gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if r := recover(); r != nil {
				log.Printf("panic: %v\n%s", r, debug.Stack())
				httpx.ServerError(c)
			}
		}()
		c.Next()
	}
}

// CORS hanya mengizinkan domain frontend yang terdaftar di CORS_ORIGINS.
func CORS(origins []string) gin.HandlerFunc {
	allowed := map[string]bool{}
	for _, o := range origins {
		allowed[o] = true
	}
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if origin != "" && (allowed[origin] || allowed["*"]) {
			h := c.Writer.Header()
			h.Set("Access-Control-Allow-Origin", origin)
			h.Set("Vary", "Origin")
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept")
			h.Set("Access-Control-Expose-Headers", "Content-Disposition")
			h.Set("Access-Control-Max-Age", "600")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}
