// Package models berisi struct GORM yang memetakan tabel pada migrasi SQL.
package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

func init() {
	// Angka desimal dikirim sebagai number JSON, bukan string.
	decimal.MarshalJSONWithoutQuotes = true
}

// Base memberi primary key UUID yang dibuat otomatis.
type Base struct {
	ID string `gorm:"primaryKey;type:char(36)" json:"id"`
}

func (b *Base) BeforeCreate(_ *gorm.DB) error {
	if b.ID == "" {
		b.ID = uuid.NewString()
	}
	return nil
}

const (
	RoleOwner = "owner"
	RoleStaff = "staff"
	// RoleAdmin adalah pengelola platform (ADM-01); tidak terikat usaha mana pun.
	RoleAdmin = "admin"

	TipeBahan   = "bahan"
	TipeKemasan = "kemasan"

	BasisPerBatch = "per_batch"
	BasisPerUnit  = "per_unit"

	StatusBelumAdaResep = "belum_ada_resep"
	StatusSehat         = "sehat"
	StatusTipis         = "tipis"
	StatusRugi          = "rugi"

	PemicuHargaBahan = "harga_bahan"
	PemicuResep      = "resep"
	PemicuHargaJual  = "harga_jual"
	PemicuParameter  = "parameter"
)

// JenisUsaha adalah daftar tetap jenis usaha (AUTH-01).
var JenisUsaha = map[string]string{
	"camilan":       "Camilan",
	"kue":           "Kue dan roti",
	"minuman":       "Minuman",
	"makanan_berat": "Makanan berat",
	"katering":      "Katering",
	"lainnya":       "Lainnya",
}

type Usaha struct {
	Base
	Nama                string          `json:"nama"`
	Jenis               string          `json:"jenis"`
	Kota                *string         `json:"kota"`
	TargetMargin        decimal.Decimal `gorm:"type:decimal(5,2)" json:"target_margin"`
	TarifTenagaPerMenit decimal.Decimal `gorm:"type:decimal(12,2)" json:"tarif_tenaga_per_menit"`
	BiayaTetapBulanan   decimal.Decimal `gorm:"type:decimal(14,2)" json:"biaya_tetap_bulanan"`
	PembulatanHarga     int             `json:"pembulatan_harga"`
	OnboardingSelesai   bool            `json:"onboarding_selesai"`
	DitangguhkanPada    *time.Time      `json:"ditangguhkan_pada"`
	KatalogAktif        bool            `json:"katalog_aktif"`
	KatalogSlug         *string         `json:"katalog_slug"`
	Whatsapp            *string         `json:"whatsapp"`
	KatalogDeskripsi    *string         `json:"katalog_deskripsi"`
	CreatedAt           time.Time       `json:"created_at"`
	UpdatedAt           time.Time       `json:"updated_at"`
}

func (Usaha) TableName() string { return "usaha" }

type User struct {
	Base
	// UsahaID kosong ("") hanya untuk admin; kolomnya NULL di basis data.
	UsahaID   string    `gorm:"default:null" json:"usaha_id"`
	Nama      string    `json:"nama"`
	Email     string    `json:"email"`
	Password  string    `json:"-"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type AccessToken struct {
	Base
	UserID     string
	TokenHash  string
	LastUsedAt *time.Time
	ExpiresAt  time.Time
	CreatedAt  time.Time
}

type Bahan struct {
	Base
	UsahaID        string           `json:"-"`
	Nama           string           `json:"nama"`
	Tipe           string           `json:"tipe"`
	SatuanDasar    string           `json:"satuan_dasar"`
	HargaPerSatuan *decimal.Decimal `gorm:"type:decimal(14,4)" json:"harga_per_satuan"`
	Aktif          bool             `json:"aktif"`
	CreatedAt      time.Time        `json:"created_at"`
	UpdatedAt      time.Time        `json:"updated_at"`
}

func (Bahan) TableName() string { return "bahan" }

type HargaBahan struct {
	Base
	BahanID        string          `json:"bahan_id"`
	HargaBeli      decimal.Decimal `gorm:"type:decimal(14,2)" json:"harga_beli"`
	JumlahBeli     decimal.Decimal `gorm:"type:decimal(14,3)" json:"jumlah_beli"`
	HargaPerSatuan decimal.Decimal `gorm:"type:decimal(14,4)" json:"harga_per_satuan"`
	Tanggal        time.Time       `gorm:"type:date" json:"-"`
	Catatan        *string         `json:"catatan"`
	DibuatOleh     *string         `json:"-"`
	CreatedAt      time.Time       `json:"created_at"`
}

func (HargaBahan) TableName() string { return "harga_bahan" }

type Produk struct {
	Base
	UsahaID             string           `json:"-"`
	Nama                string           `json:"nama"`
	UnitPerBatch        int              `json:"unit_per_batch"`
	HargaJual           decimal.Decimal  `gorm:"type:decimal(14,2)" json:"harga_jual"`
	BiayaPlatformPersen decimal.Decimal  `gorm:"type:decimal(5,2)" json:"biaya_platform_persen"`
	TargetMargin        *decimal.Decimal `gorm:"type:decimal(5,2)" json:"target_margin"`
	MenitKerjaPerBatch  int              `json:"menit_kerja_per_batch"`
	OverheadPerBatch    decimal.Decimal  `gorm:"type:decimal(14,2)" json:"overhead_per_batch"`
	Aktif               bool             `json:"aktif"`
	TampilKatalog       bool             `json:"tampil_katalog"`
	Deskripsi           *string          `json:"deskripsi"`
	HppTerkini          *decimal.Decimal `gorm:"type:decimal(14,4)" json:"hpp_terkini"`
	MarginTerkini       *decimal.Decimal `gorm:"type:decimal(12,4)" json:"margin_terkini"`
	StatusMargin        string           `json:"status_margin"`
	CreatedAt           time.Time        `json:"created_at"`
	UpdatedAt           time.Time        `json:"updated_at"`
	ResepItems          []ResepItem      `gorm:"foreignKey:ProdukID" json:"-"`
}

func (Produk) TableName() string { return "produk" }

type ResepItem struct {
	Base
	ProdukID  string          `json:"produk_id"`
	BahanID   string          `json:"bahan_id"`
	Takaran   decimal.Decimal `gorm:"type:decimal(14,3)" json:"takaran"`
	Basis     string          `json:"basis"`
	CreatedAt time.Time       `json:"-"`
	UpdatedAt time.Time       `json:"-"`
	Bahan     *Bahan          `gorm:"foreignKey:BahanID" json:"bahan,omitempty"`
}

func (ResepItem) TableName() string { return "resep_item" }

type HppRiwayat struct {
	Base
	ProdukID     string          `json:"produk_id"`
	Hpp          decimal.Decimal `gorm:"type:decimal(14,4)" json:"hpp"`
	HargaJual    decimal.Decimal `gorm:"type:decimal(14,2)" json:"harga_jual"`
	Margin       decimal.Decimal `gorm:"type:decimal(12,4)" json:"margin"`
	Status       string          `json:"status"`
	Pemicu       string          `json:"pemicu"`
	BahanID      *string         `json:"bahan_id"`
	DihitungPada time.Time       `json:"dihitung_pada"`
}

func (HppRiwayat) TableName() string { return "hpp_riwayat" }

type DampakHarga struct {
	Base
	UsahaID         string           `json:"-"`
	BahanID         string           `json:"bahan_id"`
	HargaBahanID    string           `json:"harga_bahan_id"`
	HargaLama       *decimal.Decimal `gorm:"type:decimal(14,4)" json:"harga_lama"`
	HargaBaru       decimal.Decimal  `gorm:"type:decimal(14,4)" json:"harga_baru"`
	PerubahanPersen *decimal.Decimal `gorm:"type:decimal(9,2)" json:"perubahan_persen"`
	JumlahTerdampak int              `json:"jumlah_terdampak"`
	CreatedAt       time.Time        `json:"created_at"`
	Produk          []DampakProduk   `gorm:"foreignKey:DampakID" json:"-"`
	Bahan           *Bahan           `gorm:"foreignKey:BahanID" json:"-"`
}

func (DampakHarga) TableName() string { return "dampak_harga" }

type DampakProduk struct {
	Base
	DampakID   string           `json:"-"`
	ProdukID   string           `json:"produk_id"`
	HppLama    *decimal.Decimal `gorm:"type:decimal(14,4)" json:"hpp_lama"`
	HppBaru    *decimal.Decimal `gorm:"type:decimal(14,4)" json:"hpp_baru"`
	MarginLama *decimal.Decimal `gorm:"type:decimal(12,4)" json:"margin_lama"`
	MarginBaru *decimal.Decimal `gorm:"type:decimal(12,4)" json:"margin_baru"`
	StatusLama string           `json:"status_lama"`
	StatusBaru string           `json:"status_baru"`
	HargaJual  decimal.Decimal  `gorm:"type:decimal(14,2)" json:"harga_jual"`
	HargaSaran *decimal.Decimal `gorm:"type:decimal(14,2)" json:"harga_saran"`
	Produk     *Produk          `gorm:"foreignKey:ProdukID" json:"-"`
}

func (DampakProduk) TableName() string { return "dampak_produk" }

type Penjualan struct {
	Base
	UsahaID                     string          `json:"-"`
	ProdukID                    string          `json:"produk_id"`
	Tanggal                     time.Time       `gorm:"type:date" json:"-"`
	Jumlah                      int             `json:"jumlah"`
	HargaJualSnapshot           decimal.Decimal `gorm:"type:decimal(14,2)" json:"harga_jual_snapshot"`
	BiayaPlatformPersenSnapshot decimal.Decimal `gorm:"type:decimal(5,2)" json:"biaya_platform_persen_snapshot"`
	HppSnapshot                 decimal.Decimal `gorm:"type:decimal(14,4)" json:"hpp_snapshot"`
	DibuatOleh                  *string         `json:"-"`
	CreatedAt                   time.Time       `json:"created_at"`
	Produk                      *Produk         `gorm:"foreignKey:ProdukID" json:"-"`
}

func (Penjualan) TableName() string { return "penjualan" }

type Notifikasi struct {
	Base
	UsahaID    string     `json:"-"`
	Tipe       string     `json:"tipe"`
	ProdukID   string     `json:"produk_id"`
	BahanID    *string    `json:"bahan_id"`
	Pesan      string     `json:"pesan"`
	DibacaPada *time.Time `json:"dibaca_pada"`
	CreatedAt  time.Time  `json:"created_at"`
}

func (Notifikasi) TableName() string { return "notifikasi" }

// TemplateResep adalah resep contoh yang dikelola admin (ADM-01).
type TemplateResep struct {
	Base
	Nama               string              `json:"nama"`
	Jenis              string              `json:"jenis"`
	Deskripsi          *string             `json:"deskripsi"`
	UnitPerBatch       int                 `json:"unit_per_batch"`
	MenitKerjaPerBatch int                 `json:"menit_kerja_per_batch"`
	Aktif              bool                `json:"aktif"`
	CreatedAt          time.Time           `json:"created_at"`
	UpdatedAt          time.Time           `json:"updated_at"`
	Items              []TemplateResepItem `gorm:"foreignKey:TemplateID" json:"items"`
}

func (TemplateResep) TableName() string { return "template_resep" }

type TemplateResepItem struct {
	Base
	TemplateID  string          `json:"-"`
	NamaBahan   string          `json:"nama_bahan"`
	Tipe        string          `json:"tipe"`
	SatuanDasar string          `json:"satuan_dasar"`
	Takaran     decimal.Decimal `gorm:"type:decimal(14,3)" json:"takaran"`
	Basis       string          `json:"basis"`
	Urutan      int             `json:"-"`
}

func (TemplateResepItem) TableName() string { return "template_resep_item" }
