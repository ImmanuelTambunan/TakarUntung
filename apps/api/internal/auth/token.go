// Package auth mengelola kata sandi (bcrypt) dan token Bearer yang dapat dicabut.
package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var ErrTokenInvalid = errors.New("token tidak valid")

func HashPassword(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), bcrypt.DefaultCost)
	return string(b), err
}

func CheckPassword(hash, plain string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}

// IssueToken membuat token acak 40 byte. Yang disimpan di basis data hanya hash SHA-256,
// sehingga token tidak dapat dipakai bila tabel bocor. Format token: "<id>|<rahasia>".
func IssueToken(db *gorm.DB, userID string, ttl time.Duration) (string, error) {
	raw := make([]byte, 40)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	secret := hex.EncodeToString(raw)
	t := models.AccessToken{
		UserID:    userID,
		TokenHash: hash(secret),
		ExpiresAt: time.Now().Add(ttl),
	}
	if err := db.Create(&t).Error; err != nil {
		return "", err
	}
	return t.ID + "|" + secret, nil
}

// Resolve mencari token aktif dan pengguna pemiliknya.
func Resolve(db *gorm.DB, bearer string) (*models.AccessToken, *models.User, error) {
	parts := strings.SplitN(bearer, "|", 2)
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return nil, nil, ErrTokenInvalid
	}
	var t models.AccessToken
	if err := db.Where("id = ? AND token_hash = ?", parts[0], hash(parts[1])).First(&t).Error; err != nil {
		return nil, nil, ErrTokenInvalid
	}
	if time.Now().After(t.ExpiresAt) {
		db.Delete(&t)
		return nil, nil, ErrTokenInvalid
	}
	var u models.User
	if err := db.First(&u, "id = ?", t.UserID).Error; err != nil {
		return nil, nil, ErrTokenInvalid
	}
	now := time.Now()
	db.Model(&t).UpdateColumn("last_used_at", now)
	return &t, &u, nil
}

// Revoke mencabut token sehingga token lama memberi 401.
func Revoke(db *gorm.DB, tokenID string) error {
	return db.Delete(&models.AccessToken{}, "id = ?", tokenID).Error
}

func hash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}
