// Perintah migrasi basis data.
//
//	go run ./cmd/migrate          # jalankan migrasi yang belum dijalankan
//	go run ./cmd/migrate fresh    # hapus semua tabel lalu migrasi ulang
package main

import (
	"fmt"
	"log"
	"os"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/database"
)

func main() {
	cfg := config.Load()
	db, err := database.Open(cfg.DSN(), false)
	if err != nil {
		log.Fatalf("tidak dapat terhubung ke MySQL: %v", err)
	}

	run := database.Migrate
	if len(os.Args) > 1 && os.Args[1] == "fresh" {
		run = database.Fresh
	}
	applied, err := run(db)
	if err != nil {
		log.Fatal(err)
	}
	if len(applied) == 0 {
		fmt.Println("Tidak ada migrasi baru.")
		return
	}
	for _, name := range applied {
		fmt.Println("Migrasi dijalankan:", name)
	}
}
