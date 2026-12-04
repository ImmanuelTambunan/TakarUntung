package database

import (
	"embed"
	"fmt"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

//go:embed migrations/*.sql
var migrationFS embed.FS

// Migrate menjalankan file SQL di folder migrations yang belum pernah dijalankan.
// Setiap file dicatat di tabel schema_migrations agar tidak dijalankan dua kali.
func Migrate(db *gorm.DB) ([]string, error) {
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
		version VARCHAR(100) NOT NULL PRIMARY KEY,
		applied_at DATETIME(3) NOT NULL
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`).Error; err != nil {
		return nil, err
	}

	entries, err := migrationFS.ReadDir("migrations")
	if err != nil {
		return nil, err
	}
	names := make([]string, 0, len(entries))
	for _, e := range entries {
		names = append(names, e.Name())
	}
	sort.Strings(names)

	applied := []string{}
	for _, name := range names {
		var count int64
		db.Raw("SELECT COUNT(*) FROM schema_migrations WHERE version = ?", name).Scan(&count)
		if count > 0 {
			continue
		}
		content, err := migrationFS.ReadFile("migrations/" + name)
		if err != nil {
			return applied, err
		}
		for _, stmt := range splitStatements(string(content)) {
			if err := db.Exec(stmt).Error; err != nil {
				return applied, fmt.Errorf("migrasi %s gagal: %w", name, err)
			}
		}
		if err := db.Exec("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)", name, time.Now()).Error; err != nil {
			return applied, err
		}
		applied = append(applied, name)
	}
	return applied, nil
}

// Fresh menghapus semua tabel aplikasi lalu menjalankan ulang seluruh migrasi.
func Fresh(db *gorm.DB) ([]string, error) {
	tables := []string{
		"notifikasi", "penjualan", "dampak_produk", "dampak_harga", "hpp_riwayat",
		"template_resep_item", "template_resep", "resep_item", "produk", "harga_bahan", "bahan", "access_tokens", "users", "usaha",
		"schema_migrations",
	}
	db.Exec("SET FOREIGN_KEY_CHECKS = 0")
	for _, t := range tables {
		if err := db.Exec("DROP TABLE IF EXISTS " + t).Error; err != nil {
			return nil, err
		}
	}
	db.Exec("SET FOREIGN_KEY_CHECKS = 1")
	return Migrate(db)
}

// splitStatements memecah isi file SQL menjadi pernyataan tunggal dan membuang komentar.
func splitStatements(sql string) []string {
	var lines []string
	for _, line := range strings.Split(sql, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "--") {
			continue
		}
		lines = append(lines, line)
	}
	var out []string
	for _, stmt := range strings.Split(strings.Join(lines, "\n"), ";") {
		if s := strings.TrimSpace(stmt); s != "" {
			out = append(out, s)
		}
	}
	return out
}
