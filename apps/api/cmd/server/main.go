// Server API TakarUntung.
//
//	go run ./cmd/server
package main

import (
	"log"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/database"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/router"
)

func main() {
	cfg := config.Load()
	db, err := database.Open(cfg.DSN(), false)
	if err != nil {
		log.Fatalf("tidak dapat terhubung ke MySQL (%s:%s/%s): %v", cfg.DBHost, cfg.DBPort, cfg.DBName, err)
	}
	if applied, err := database.Migrate(db); err != nil {
		log.Fatalf("migrasi gagal: %v", err)
	} else if len(applied) > 0 {
		log.Printf("migrasi dijalankan: %v", applied)
	}

	r := router.New(db, cfg)
	log.Printf("API TakarUntung berjalan di http://localhost:%s/api/v1", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatal(err)
	}
}
