package middleware

import (
	"sync"
	"time"
)

// LoginLimiter membatasi percobaan login per kombinasi IP dan email (AUTH-02):
// maksimal 5 percobaan per menit; percobaan keenam mendapat 429.
type LoginLimiter struct {
	mu       sync.Mutex
	max      int
	window   time.Duration
	attempts map[string][]time.Time
}

func NewLoginLimiter(max int, window time.Duration) *LoginLimiter {
	return &LoginLimiter{max: max, window: window, attempts: map[string][]time.Time{}}
}

// Allow mencatat satu percobaan dan mengembalikan false bila batas terlampaui,
// beserta sisa detik sampai boleh mencoba lagi.
func (l *LoginLimiter) Allow(key string) (bool, int) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	cutoff := now.Add(-l.window)
	kept := l.attempts[key][:0]
	for _, t := range l.attempts[key] {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= l.max {
		l.attempts[key] = kept
		retry := int(kept[0].Add(l.window).Sub(now).Seconds()) + 1
		return false, retry
	}
	l.attempts[key] = append(kept, now)
	return true, 0
}

// Reset menghapus catatan percobaan setelah login berhasil.
func (l *LoginLimiter) Reset(key string) {
	l.mu.Lock()
	delete(l.attempts, key)
	l.mu.Unlock()
}
