package httpx

import (
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/shopspring/decimal"
)

// Validator mengumpulkan pesan galat per kolom dalam bahasa Indonesia.
type Validator struct {
	Errors map[string][]string
}

func NewValidator() *Validator { return &Validator{Errors: map[string][]string{}} }

func (v *Validator) Add(field, msg string) { v.Errors[field] = append(v.Errors[field], msg) }

func (v *Validator) OK() bool { return len(v.Errors) == 0 }

func (v *Validator) Has(field string) bool { return len(v.Errors[field]) > 0 }

func (v *Validator) Required(field, value, label string) bool {
	if strings.TrimSpace(value) == "" {
		v.Add(field, label+" wajib diisi.")
		return false
	}
	return true
}

func (v *Validator) MaxLen(field, value string, max int, label string) {
	if utf8.RuneCountInString(value) > max {
		v.Add(field, label+" maksimal "+itoa(max)+" karakter.")
	}
}

func (v *Validator) Email(field, value string) {
	if value == "" {
		return
	}
	addr, err := mail.ParseAddress(value)
	if err != nil || addr.Address != value || !strings.Contains(value, ".") {
		v.Add(field, "Format email tidak valid.")
	}
}

func (v *Validator) In(field, value string, allowed []string, label string) {
	for _, a := range allowed {
		if a == value {
			return
		}
	}
	v.Add(field, label+" tidak valid.")
}

// DecimalRange memeriksa min <= nilai <= max (gunakan nil untuk tanpa batas).
func (v *Validator) DecimalRange(field string, value *decimal.Decimal, label string, min, max *decimal.Decimal, required bool) {
	if value == nil {
		if required {
			v.Add(field, label+" wajib diisi.")
		}
		return
	}
	if min != nil && value.LessThan(*min) {
		v.Add(field, label+" minimal "+min.String()+".")
	}
	if max != nil && value.GreaterThan(*max) {
		v.Add(field, label+" maksimal "+max.String()+".")
	}
}

func (v *Validator) Positive(field string, value *decimal.Decimal, label string) {
	if value == nil {
		v.Add(field, label+" wajib diisi.")
		return
	}
	if !value.IsPositive() {
		v.Add(field, label+" harus lebih dari 0.")
	}
}

// Date mengurai tanggal YYYY-MM-DD dan (opsional) menolak tanggal setelah hari ini.
func (v *Validator) Date(field, value string, notFuture bool) time.Time {
	if strings.TrimSpace(value) == "" {
		v.Add(field, "Tanggal wajib diisi.")
		return time.Time{}
	}
	t, err := time.ParseInLocation("2006-01-02", value, time.Local)
	if err != nil {
		v.Add(field, "Format tanggal harus YYYY-MM-DD.")
		return time.Time{}
	}
	if notFuture {
		y, m, d := time.Now().Date()
		today := time.Date(y, m, d, 0, 0, 0, 0, time.Local)
		if t.After(today) {
			v.Add(field, "Tanggal tidak boleh lebih dari hari ini.")
		}
	}
	return t
}

func Dec(s string) *decimal.Decimal {
	d := decimal.RequireFromString(s)
	return &d
}

func itoa(n int) string {
	return decimal.NewFromInt(int64(n)).String()
}
