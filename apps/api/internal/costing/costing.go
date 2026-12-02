// Package costing adalah mesin hitung TakarUntung (KAL-01, KAL-02, BEP-01, SIM-01).
//
// Seluruh rumus bisnis berada di sini agar hasil di halaman, simulasi, Efek Domino,
// dan laporan selalu sama. Fungsi di paket ini murni: tidak membaca basis data,
// sehingga mudah diuji dengan dataset acuan (lihat costing_test.go).
//
//	HPP   = (B + T + O) / Y + K
//	Laba  = H × (1 − f) − HPP
//	M     = Laba / H
//	H_rek = HPP / (1 − m − f)   dibulatkan ke atas ke kelipatan pembulatan
//	BEP   = F / Laba
package costing

import (
	"errors"

	"github.com/shopspring/decimal"
)

const (
	BasisPerBatch = "per_batch"
	BasisPerUnit  = "per_unit"

	TipeBahan   = "bahan"
	TipeKemasan = "kemasan"

	StatusBelumAdaResep = "belum_ada_resep"
	StatusSehat         = "sehat"
	StatusTipis         = "tipis"
	StatusRugi          = "rugi"
)

var (
	hundred = decimal.NewFromInt(100)
	one     = decimal.NewFromInt(1)

	// ErrMarginTidakValid muncul bila target margin + biaya platform >= 100% (ALT-3).
	ErrMarginTidakValid = errors.New("target margin dan biaya platform melebihi 100% dari harga jual")
)

// Item adalah satu baris resep beserta harga bahan per satuan dasar.
type Item struct {
	BahanID        string
	Nama           string
	Tipe           string // bahan | kemasan
	Satuan         string
	Takaran        decimal.Decimal
	Basis          string           // per_batch | per_unit
	HargaPerSatuan *decimal.Decimal // nil bila harga belum dicatat
}

// Input adalah semua data yang dibutuhkan untuk menghitung satu produk.
type Input struct {
	Items               []Item
	UnitPerBatch        int             // Y
	MenitKerjaPerBatch  int             // dipakai untuk T
	TarifTenagaPerMenit decimal.Decimal // dipakai untuk T
	OverheadPerBatch    decimal.Decimal // O
	HargaJual           decimal.Decimal // H
	BiayaPlatformPersen decimal.Decimal // f dalam persen (0-100)
	TargetMargin        decimal.Decimal // m dalam persen (1-90)
	PembulatanHarga     int64           // kelipatan pembulatan harga rekomendasi, bawaan 500
}

// Rincian adalah kontribusi tiap komponen biaya per unit.
type Rincian struct {
	Bahan    decimal.Decimal `json:"bahan"`
	Tenaga   decimal.Decimal `json:"tenaga"`
	Overhead decimal.Decimal `json:"overhead"`
	Kemasan  decimal.Decimal `json:"kemasan"`
	Platform decimal.Decimal `json:"platform"`
}

// ItemBiaya adalah biaya satu baris resep per batch dan per unit.
type ItemBiaya struct {
	BahanID       string          `json:"bahan_id"`
	Nama          string          `json:"nama"`
	Tipe          string          `json:"tipe"`
	BiayaPerBatch decimal.Decimal `json:"biaya_per_batch"`
	BiayaPerUnit  decimal.Decimal `json:"biaya_per_unit"`
	PorsiPersen   decimal.Decimal `json:"porsi_persen"` // porsi terhadap HPP
	HargaKosong   bool            `json:"harga_kosong"`
}

// Hasil adalah keluaran perhitungan satu produk.
type Hasil struct {
	HPP              decimal.Decimal  `json:"hpp"`
	LabaPerUnit      decimal.Decimal  `json:"laba_per_unit"`
	Margin           decimal.Decimal  `json:"margin"` // persen
	Status           string           `json:"status"`
	Rincian          Rincian          `json:"rincian"`
	Items            []ItemBiaya      `json:"items"`
	TotalBahanBatch  decimal.Decimal  `json:"total_bahan_batch"` // B
	TenagaBatch      decimal.Decimal  `json:"tenaga_batch"`      // T
	TargetMargin     decimal.Decimal  `json:"target_margin"`
	HargaRekomendasi *decimal.Decimal `json:"harga_rekomendasi"`
	HargaRekMentah   *decimal.Decimal `json:"harga_rekomendasi_mentah"`
	RekomendasiGalat string           `json:"rekomendasi_galat,omitempty"`
	HargaKosong      []string         `json:"harga_kosong"` // nama bahan tanpa harga
	AdaResep         bool             `json:"ada_resep"`
}

// Hitung menerapkan rumus inti pada satu produk.
func Hitung(in Input) Hasil {
	y := decimal.NewFromInt(int64(maxInt(in.UnitPerBatch, 1)))
	h := in.HargaJual
	f := in.BiayaPlatformPersen.Div(hundred)

	res := Hasil{
		TargetMargin: in.TargetMargin,
		AdaResep:     len(in.Items) > 0,
		HargaKosong:  []string{},
		Items:        make([]ItemBiaya, 0, len(in.Items)),
	}

	bahanBatch := decimal.Zero   // B: semua bahan berbasis per batch
	bahanUnit := decimal.Zero    // bahan baku berbasis per unit
	kemasanUnit := decimal.Zero  // K: kemasan (per unit)
	kemasanBatch := decimal.Zero // kemasan yang (jarang) dicatat per batch

	for _, it := range in.Items {
		harga := decimal.Zero
		kosong := it.HargaPerSatuan == nil
		if kosong {
			res.HargaKosong = append(res.HargaKosong, it.Nama)
		} else {
			harga = *it.HargaPerSatuan
		}
		biaya := it.Takaran.Mul(harga)
		ib := ItemBiaya{BahanID: it.BahanID, Nama: it.Nama, Tipe: it.Tipe, HargaKosong: kosong}
		if it.Basis == BasisPerUnit {
			ib.BiayaPerUnit = biaya
			ib.BiayaPerBatch = biaya.Mul(y)
			if it.Tipe == TipeKemasan {
				kemasanUnit = kemasanUnit.Add(biaya)
			} else {
				bahanUnit = bahanUnit.Add(biaya)
			}
		} else {
			ib.BiayaPerBatch = biaya
			ib.BiayaPerUnit = biaya.Div(y)
			if it.Tipe == TipeKemasan {
				kemasanBatch = kemasanBatch.Add(biaya)
			} else {
				bahanBatch = bahanBatch.Add(biaya)
			}
		}
		res.Items = append(res.Items, ib)
	}

	tenaga := decimal.NewFromInt(int64(in.MenitKerjaPerBatch)).Mul(in.TarifTenagaPerMenit)
	res.TotalBahanBatch = bahanBatch.Add(bahanUnit.Mul(y))
	res.TenagaBatch = tenaga

	res.Rincian = Rincian{
		Bahan:    bahanBatch.Div(y).Add(bahanUnit),
		Tenaga:   tenaga.Div(y),
		Overhead: in.OverheadPerBatch.Div(y),
		Kemasan:  kemasanUnit.Add(kemasanBatch.Div(y)),
		Platform: h.Mul(f),
	}

	// HPP = (B + T + O) / Y + K
	res.HPP = bahanBatch.Add(kemasanBatch).Add(tenaga).Add(in.OverheadPerBatch).Div(y).
		Add(bahanUnit).Add(kemasanUnit)
	// Laba = H(1 - f) - HPP
	res.LabaPerUnit = h.Mul(one.Sub(f)).Sub(res.HPP)
	// M = Laba / H (dalam persen)
	if h.IsPositive() {
		res.Margin = res.LabaPerUnit.Div(h).Mul(hundred)
	}

	for i := range res.Items {
		if res.HPP.IsPositive() {
			res.Items[i].PorsiPersen = res.Items[i].BiayaPerUnit.Div(res.HPP).Mul(hundred)
		}
	}

	res.Status = Status(res.AdaResep, res.LabaPerUnit, res.Margin, in.TargetMargin)

	rek, mentah, err := Rekomendasi(res.HPP, in.TargetMargin, in.BiayaPlatformPersen, in.PembulatanHarga)
	if err != nil {
		res.RekomendasiGalat = err.Error()
	} else if res.AdaResep {
		res.HargaRekomendasi = &rek
		res.HargaRekMentah = &mentah
	}
	return res
}

// Status menentukan status margin: Rugi bila laba < 0, Sehat bila M >= target, selain itu Tipis.
func Status(adaResep bool, laba, margin, target decimal.Decimal) string {
	switch {
	case !adaResep:
		return StatusBelumAdaResep
	case laba.IsNegative():
		return StatusRugi
	case margin.GreaterThanOrEqual(target):
		return StatusSehat
	default:
		return StatusTipis
	}
}

// Rekomendasi menghitung harga jual untuk mencapai target margin (KAL-02).
// Mengembalikan harga yang sudah dibulatkan ke atas dan harga mentahnya.
func Rekomendasi(hpp, targetPersen, platformPersen decimal.Decimal, pembulatan int64) (decimal.Decimal, decimal.Decimal, error) {
	m := targetPersen.Div(hundred)
	f := platformPersen.Div(hundred)
	sisa := one.Sub(m).Sub(f)
	if !sisa.IsPositive() {
		return decimal.Zero, decimal.Zero, ErrMarginTidakValid
	}
	mentah := hpp.Div(sisa)
	return BulatkanKeAtas(mentah, pembulatan), mentah, nil
}

// BulatkanKeAtas membulatkan nilai ke atas ke kelipatan tertentu (mis. Rp500).
func BulatkanKeAtas(v decimal.Decimal, kelipatan int64) decimal.Decimal {
	if kelipatan <= 0 {
		kelipatan = 500
	}
	k := decimal.NewFromInt(kelipatan)
	return v.Div(k).Ceil().Mul(k)
}

// BEP menghitung titik impas bulanan dalam unit (BEP-01).
// Mengembalikan nil bila laba per unit <= 0 ("tidak tercapai pada harga ini").
func BEP(biayaTetapBulanan, labaPerUnit decimal.Decimal) *decimal.Decimal {
	if !labaPerUnit.IsPositive() {
		return nil
	}
	v := biayaTetapBulanan.Div(labaPerUnit).Ceil()
	return &v
}

// LabaAktual menghitung laba dari satu catatan penjualan dengan snapshot (PNJ-02).
func LabaAktual(jumlah int, hargaJual, platformPersen, hpp decimal.Decimal) decimal.Decimal {
	f := platformPersen.Div(hundred)
	return decimal.NewFromInt(int64(jumlah)).Mul(hargaJual.Mul(one.Sub(f)).Sub(hpp))
}

// HargaPerSatuanDasar mengonversi harga beli ke harga per satuan dasar (BHN-02).
// Contoh: Rp36.000 untuk 2 liter = Rp36.000 / 2.000 ml = Rp18 per ml.
func HargaPerSatuanDasar(hargaBeli, jumlahDasar decimal.Decimal) decimal.Decimal {
	return hargaBeli.Div(jumlahDasar).Round(4)
}

// KonversiKeSatuanDasar mengubah jumlah beli dari satuan input ke satuan dasar bahan.
// Satuan input yang didukung: g, kg, ml, l, pcs, lusin.
func KonversiKeSatuanDasar(jumlah decimal.Decimal, satuanInput, satuanDasar string) (decimal.Decimal, bool) {
	faktor := map[string]map[string]int64{
		"g":   {"g": 1, "kg": 1000},
		"ml":  {"ml": 1, "l": 1000},
		"pcs": {"pcs": 1, "lusin": 12},
	}
	f, ok := faktor[satuanDasar][satuanInput]
	if !ok {
		return decimal.Zero, false
	}
	return jumlah.Mul(decimal.NewFromInt(f)), true
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
