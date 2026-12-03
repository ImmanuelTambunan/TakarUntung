// Package router memetakan endpoint REST /api/v1 (Bab IX PRD) ke handler.
package router

import (
	"net/http"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/handlers"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	mw "github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func New(db *gorm.DB, cfg config.Config) *gin.Engine {
	if cfg.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger(), mw.Recover(), mw.CORS(cfg.CORSOrigins))
	r.NoRoute(func(c *gin.Context) {
		httpx.Error(c, http.StatusNotFound, "not_found", "Endpoint tidak ditemukan.", nil)
	})

	h := handlers.New(db, cfg)
	api := r.Group("/api/v1")

	api.GET("/health", func(c *gin.Context) {
		status := "ok"
		if sqlDB, err := db.DB(); err != nil || sqlDB.Ping() != nil {
			status = "db_unreachable"
		}
		httpx.OK(c, gin.H{"status": status, "time": time.Now()})
	})
	api.GET("/meta/jenis-usaha", h.JenisUsaha)
	api.POST("/auth/register", h.Register)
	api.POST("/auth/login", h.Login)

	// Katalog publik (KTL-01): tanpa login, hanya harga jual yang tampil.
	api.GET("/publik/katalog/:slug", h.KatalogPublik)

	// Semua rute di bawah memerlukan token Bearer.
	auth := api.Group("", mw.RequireAuth(db))
	auth.POST("/auth/logout", h.Logout)
	auth.GET("/auth/me", h.Me)

	// Admin platform (ADM-01): statistik agregat, penangguhan usaha, template resep.
	adm := auth.Group("/admin", mw.AdminOnly())
	adm.GET("/ringkasan", h.AdminRingkasan)
	adm.GET("/usaha", h.AdminListUsaha)
	adm.PATCH("/usaha/:id", h.AdminTangguhkanUsaha)
	adm.GET("/template-resep", h.AdminListTemplate)
	adm.POST("/template-resep", h.AdminCreateTemplate)
	adm.PUT("/template-resep/:id", h.AdminUpdateTemplate)
	adm.DELETE("/template-resep/:id", h.AdminDeleteTemplate)

	// Rute data usaha: hanya pemilik dan staf, admin ditolak.
	a := auth.Group("", mw.UsahaMember())
	owner := a.Group("", mw.OwnerOnly())

	owner.DELETE("/akun", h.HapusAkun)

	a.GET("/usaha", h.GetUsaha)
	owner.PUT("/usaha", h.UpdateUsaha)

	// Bahan (BHN-01, BHN-02, DMP-01)
	a.GET("/bahan", h.ListBahan)
	owner.POST("/bahan", h.CreateBahan)
	owner.POST("/bahan/impor", h.ImporBahan)
	a.GET("/bahan/:id", h.GetBahan)
	owner.PUT("/bahan/:id", h.UpdateBahan)
	owner.DELETE("/bahan/:id", h.DeleteBahan)
	owner.GET("/bahan/:id/harga", h.RiwayatHarga)
	owner.POST("/bahan/:id/harga", h.CatatHarga)

	// Produk (PRD-01, PRD-02, KAL-01, KAL-02, SIM-01). Staf hanya boleh membaca daftar.
	a.GET("/produk", h.ListProduk)
	owner.POST("/produk", h.CreateProduk)
	owner.GET("/produk/:id", h.GetProduk)
	owner.PUT("/produk/:id", h.UpdateProduk)
	owner.DELETE("/produk/:id", h.DeleteProduk)
	owner.PUT("/produk/:id/resep", h.SimpanResep)
	owner.GET("/produk/:id/rekomendasi-harga", h.RekomendasiHarga)
	owner.POST("/produk/:id/simulasi", h.Simulasi)
	owner.GET("/produk/:id/hpp-riwayat", h.HppRiwayat)

	owner.GET("/template-resep", h.ListTemplatePemilik)
	owner.POST("/template-resep/:id/pakai", h.PakaiTemplate)

	owner.GET("/dampak", h.ListDampak)

	// Penjualan (PNJ-01) dapat dicatat pemilik dan staf.
	a.GET("/penjualan", h.ListPenjualan)
	a.POST("/penjualan", h.CreatePenjualan)
	owner.DELETE("/penjualan/:id", h.DeletePenjualan)

	a.GET("/dashboard/ringkasan", h.Ringkasan)
	owner.GET("/dashboard/insight", h.Insight)

	owner.GET("/notifikasi", h.ListNotifikasi)
	owner.PATCH("/notifikasi/baca-semua", h.BacaSemuaNotifikasi)
	owner.PATCH("/notifikasi/:id/baca", h.BacaNotifikasi)

	owner.GET("/staf", h.ListStaf)
	owner.POST("/staf", h.CreateStaf)
	owner.DELETE("/staf/:id", h.DeleteStaf)

	owner.GET("/laporan/produk.csv", h.EksporProduk)

	return r
}
