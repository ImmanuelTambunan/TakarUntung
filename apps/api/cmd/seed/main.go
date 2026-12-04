// Mengisi data demo DUMMY (Bab VII PRD).
//
//	go run ./cmd/seed          # buat ulang usaha demo
//	go run ./cmd/seed fresh    # hapus semua tabel, migrasi ulang, lalu isi data demo
package main

import (
	"fmt"
	"log"
	"os"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/config"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/database"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/seed"
)

func main() {
	cfg := config.Load()
	db, err := database.Open(cfg.DSN(), false)
	if err != nil {
		log.Fatalf("tidak dapat terhubung ke MySQL: %v", err)
	}
	migrate := database.Migrate
	if len(os.Args) > 1 && os.Args[1] == "fresh" {
		migrate = database.Fresh
	}
	if _, err := migrate(db); err != nil {
		log.Fatal(err)
	}
	if err := seed.Run(db); err != nil {
		log.Fatalf("seeder gagal: %v", err)
	}
	fmt.Println("Data demo (DUMMY) siap.")
	fmt.Printf("  Pemilik : %s / %s\n", seed.DemoEmail, seed.DemoPassword)
	fmt.Printf("  Staf    : %s / %s\n", seed.StafEmail, seed.DemoPassword)
	fmt.Printf("  Admin   : %s / %s\n", seed.AdminEmail, seed.DemoPassword)
}
