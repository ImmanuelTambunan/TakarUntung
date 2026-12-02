// Package httpx menyeragamkan format respons JSON (Bab IX PRD).
//
//	Sukses: {"data": ..., "meta": {...}}
//	Galat:  {"message": "...", "code": "...", "errors": {"kolom": ["..."]}}
package httpx

import (
	"math"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type ErrorBody struct {
	Message string              `json:"message"`
	Code    string              `json:"code"`
	Errors  map[string][]string `json:"errors,omitempty"`
}

func OK(c *gin.Context, data any) { c.JSON(http.StatusOK, gin.H{"data": data}) }

func Created(c *gin.Context, data any) { c.JSON(http.StatusCreated, gin.H{"data": data}) }

func NoContent(c *gin.Context) { c.Status(http.StatusNoContent) }

func List(c *gin.Context, data any, p Page, total int64) {
	c.JSON(http.StatusOK, gin.H{"data": data, "meta": gin.H{
		"page":      p.Page,
		"per_page":  p.PerPage,
		"total":     total,
		"last_page": int(math.Max(1, math.Ceil(float64(total)/float64(p.PerPage)))),
	}})
}

func Error(c *gin.Context, status int, code, message string, errs map[string][]string) {
	c.AbortWithStatusJSON(status, ErrorBody{Message: message, Code: code, Errors: errs})
}

func Unauthorized(c *gin.Context) {
	Error(c, http.StatusUnauthorized, "unauthenticated", "Sesi tidak valid. Silakan masuk kembali.", nil)
}

func Forbidden(c *gin.Context) {
	Error(c, http.StatusForbidden, "forbidden", "Peran Anda tidak berhak membuka halaman atau data ini.", nil)
}

func NotFound(c *gin.Context, what string) {
	Error(c, http.StatusNotFound, "not_found", what+" tidak ditemukan.", nil)
}

func Conflict(c *gin.Context, code, message string) {
	Error(c, http.StatusConflict, code, message, nil)
}

func Invalid(c *gin.Context, errs map[string][]string) {
	Error(c, http.StatusUnprocessableEntity, "validation_error", "Data tidak valid.", errs)
}

func ServerError(c *gin.Context) {
	Error(c, http.StatusInternalServerError, "server_error", "Terjadi galat pada server. Coba lagi beberapa saat.", nil)
}

func BadJSON(c *gin.Context) {
	Error(c, http.StatusUnprocessableEntity, "validation_error", "Format data tidak dapat dibaca.", nil)
}

// Page adalah parameter paginasi ?page=1&per_page=20 (maks. 100).
type Page struct {
	Page    int
	PerPage int
}

func (p Page) Offset() int { return (p.Page - 1) * p.PerPage }

func Paginate(c *gin.Context) Page {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	per, _ := strconv.Atoi(c.DefaultQuery("per_page", "20"))
	if page < 1 {
		page = 1
	}
	if per < 1 {
		per = 20
	}
	if per > 100 {
		per = 100
	}
	return Page{Page: page, PerPage: per}
}
