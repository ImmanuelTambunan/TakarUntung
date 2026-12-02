// Package config membaca konfigurasi aplikasi dari variabel lingkungan (.env).
package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv      string
	Port        string
	DBHost      string
	DBPort      string
	DBName      string
	DBUser      string
	DBPassword  string
	CORSOrigins []string
	TokenTTL    time.Duration
}

// Load membaca file .env (bila ada) lalu variabel lingkungan.
// Nilai bawaan disesuaikan dengan MySQL bawaan Laragon (root tanpa kata sandi).
func Load() Config {
	_ = godotenv.Load()

	ttlHours, err := strconv.Atoi(get("TOKEN_TTL_HOURS", "168"))
	if err != nil || ttlHours <= 0 {
		ttlHours = 168
	}

	origins := []string{}
	for _, o := range strings.Split(get("CORS_ORIGINS", "http://localhost:3000"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			origins = append(origins, o)
		}
	}

	return Config{
		AppEnv:      get("APP_ENV", "development"),
		Port:        get("PORT", "8080"),
		DBHost:      get("DB_HOST", "127.0.0.1"),
		DBPort:      get("DB_PORT", "3306"),
		DBName:      get("DB_DATABASE", "takaruntung"),
		DBUser:      get("DB_USERNAME", "root"),
		DBPassword:  get("DB_PASSWORD", ""),
		CORSOrigins: origins,
		TokenTTL:    time.Duration(ttlHours) * time.Hour,
	}
}

// DSN menyusun data source name untuk driver MySQL.
func (c Config) DSN() string {
	return fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		c.DBUser, c.DBPassword, c.DBHost, c.DBPort, c.DBName)
}

func (c Config) IsProduction() bool { return c.AppEnv == "production" }

func get(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok {
		return v
	}
	return fallback
}
