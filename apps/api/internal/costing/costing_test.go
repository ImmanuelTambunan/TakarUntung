package costing

import (
	"testing"

	"github.com/shopspring/decimal"
)

func d(v string) decimal.Decimal { return decimal.RequireFromString(v) }
func dp(v string) *decimal.Decimal {
	x := d(v)
	return &x
}

// dataContoh adalah data DUMMY Bab VII PRD: Keripik Tempe Original.
func dataContoh() Input {
	return Input{
		Items: []Item{
			{BahanID: "tempe", Nama: "Tempe", Tipe: TipeBahan, Takaran: d("2000"), Basis: BasisPerBatch, HargaPerSatuan: dp("12")},
			{BahanID: "tepung", Nama: "Tepung beras", Tipe: TipeBahan, Takaran: d("500"), Basis: BasisPerBatch, HargaPerSatuan: dp("13")},
			{BahanID: "minyak", Nama: "Minyak goreng", Tipe: TipeBahan, Takaran: d("1500"), Basis: BasisPerBatch, HargaPerSatuan: dp("18")},
			{BahanID: "bumbu", Nama: "Bumbu halus", Tipe: TipeBahan, Takaran: d("100"), Basis: BasisPerBatch, HargaPerSatuan: dp("30")},
			{BahanID: "pouch", Nama: "Kantong standing pouch", Tipe: TipeKemasan, Takaran: d("1"), Basis: BasisPerUnit, HargaPerSatuan: dp("700")},
			{BahanID: "stiker", Nama: "Stiker label", Tipe: TipeKemasan, Takaran: d("1"), Basis: BasisPerUnit, HargaPerSatuan: dp("200")},
		},
		UnitPerBatch:        20,
		MenitKerjaPerBatch:  120,
		TarifTenagaPerMenit: d("500"),
		OverheadPerBatch:    d("15000"),
		HargaJual:           d("9000"),
		BiayaPlatformPersen: d("10"),
		TargetMargin:        d("30"),
		PembulatanHarga:     500,
	}
}

func eq(t *testing.T, label string, got decimal.Decimal, want string) {
	t.Helper()
	if !got.Equal(d(want)) {
		t.Errorf("%s = %s, ingin %s", label, got.String(), want)
	}
}

func eqRound(t *testing.T, label string, got decimal.Decimal, places int32, want string) {
	t.Helper()
	if !got.Round(places).Equal(d(want)) {
		t.Errorf("%s = %s (dibulatkan %s), ingin %s", label, got.String(), got.Round(places).String(), want)
	}
}

// TC-010, TC-012: HPP 7.675; laba 425; margin 4,72%; status Tipis; rincian per komponen.
func TestHitungDataContoh(t *testing.T) {
	h := Hitung(dataContoh())
	eq(t, "B", h.TotalBahanBatch, "60500")
	eq(t, "T", h.TenagaBatch, "60000")
	eq(t, "HPP", h.HPP, "7675")
	eq(t, "Laba", h.LabaPerUnit, "425")
	eqRound(t, "Margin", h.Margin, 2, "4.72")
	if h.Status != StatusTipis {
		t.Errorf("status = %s, ingin tipis", h.Status)
	}
	eq(t, "rincian.bahan", h.Rincian.Bahan, "3025")
	eq(t, "rincian.tenaga", h.Rincian.Tenaga, "3000")
	eq(t, "rincian.overhead", h.Rincian.Overhead, "750")
	eq(t, "rincian.kemasan", h.Rincian.Kemasan, "900")
	eq(t, "rincian.platform", h.Rincian.Platform, "900")
}

// TC-013: rekomendasi harga target 30% = 12.791,67 dibulatkan ke Rp13.000.
func TestRekomendasiDataContoh(t *testing.T) {
	h := Hitung(dataContoh())
	if h.HargaRekomendasi == nil {
		t.Fatal("harga rekomendasi kosong")
	}
	eq(t, "H_rek", *h.HargaRekomendasi, "13000")
	eqRound(t, "H_rek mentah", *h.HargaRekMentah, 2, "12791.67")
}

// TC-014: platform 80% + target 30% >= 100% menghasilkan galat.
func TestRekomendasiTidakValid(t *testing.T) {
	_, _, err := Rekomendasi(d("7675"), d("30"), d("80"), 500)
	if err != ErrMarginTidakValid {
		t.Fatalf("ingin ErrMarginTidakValid, dapat %v", err)
	}
}

// TC-015: minyak naik ke Rp21/ml: HPP 7.900; margin 2,22%; harga saran Rp13.500.
func TestEfekDominoMinyak(t *testing.T) {
	in := dataContoh()
	in.Items[2].HargaPerSatuan = dp("21")
	h := Hitung(in)
	eq(t, "HPP", h.HPP, "7900")
	eqRound(t, "Margin", h.Margin, 2, "2.22")
	eq(t, "Harga saran", *h.HargaRekomendasi, "13500")
	if h.Status != StatusTipis {
		t.Errorf("status = %s, ingin tipis", h.Status)
	}
}

// TC-016: lalu kantong naik ke Rp910: HPP 8.110; laba -10; status Rugi.
func TestEfekDominoKantong(t *testing.T) {
	in := dataContoh()
	in.Items[2].HargaPerSatuan = dp("21")
	in.Items[4].HargaPerSatuan = dp("910")
	h := Hitung(in)
	eq(t, "HPP", h.HPP, "8110")
	eq(t, "Laba", h.LabaPerUnit, "-10")
	eqRound(t, "Margin", h.Margin, 2, "-0.11")
	if h.Status != StatusRugi {
		t.Errorf("status = %s, ingin rugi", h.Status)
	}
}

// TC-018: simulasi minyak +20% dan kantong +30%: HPP 8.155; laba -55; margin -0,61%; rekomendasi Rp14.000.
func TestSimulasi(t *testing.T) {
	in := dataContoh()
	in.Items[2].HargaPerSatuan = dp("21.6")
	in.Items[4].HargaPerSatuan = dp("910")
	h := Hitung(in)
	eq(t, "HPP", h.HPP, "8155")
	eq(t, "Laba", h.LabaPerUnit, "-55")
	eqRound(t, "Margin", h.Margin, 2, "-0.61")
	eq(t, "Rekomendasi", *h.HargaRekomendasi, "14000")
}

// TC-022: titik impas 600.000 / 425 = 1.412 bungkus per bulan.
func TestBEP(t *testing.T) {
	v := BEP(d("600000"), d("425"))
	if v == nil {
		t.Fatal("BEP nil")
	}
	eq(t, "BEP", *v, "1412")
	if BEP(d("600000"), d("-10")) != nil {
		t.Error("BEP harus nil bila laba <= 0")
	}
	if BEP(d("600000"), d("0")) != nil {
		t.Error("BEP harus nil bila laba = 0")
	}
}

// TC-009: Rp36.000 untuk 2 liter = Rp18 per ml.
func TestKonversiHarga(t *testing.T) {
	jumlah, ok := KonversiKeSatuanDasar(d("2"), "l", "ml")
	if !ok {
		t.Fatal("konversi l ke ml gagal")
	}
	eq(t, "jumlah dasar", jumlah, "2000")
	eq(t, "harga per ml", HargaPerSatuanDasar(d("36000"), jumlah), "18")

	if _, ok := KonversiKeSatuanDasar(d("1"), "kg", "ml"); ok {
		t.Error("kg ke ml seharusnya tidak valid")
	}
	jumlah, _ = KonversiKeSatuanDasar(d("1"), "lusin", "pcs")
	eq(t, "lusin", jumlah, "12")
}

// TC-021: laba penjualan 35 x (9.000 x 0,9 - 7.900) = 7.000.
func TestLabaAktual(t *testing.T) {
	eq(t, "laba", LabaAktual(35, d("9000"), d("10"), d("7900")), "7000")
}

func TestStatus(t *testing.T) {
	cases := []struct {
		ada    bool
		laba   string
		margin string
		want   string
	}{
		{false, "0", "0", StatusBelumAdaResep},
		{true, "-1", "-0.1", StatusRugi},
		{true, "0", "0", StatusTipis},
		{true, "100", "29.99", StatusTipis},
		{true, "100", "30", StatusSehat},
	}
	for _, c := range cases {
		if got := Status(c.ada, d(c.laba), d(c.margin), d("30")); got != c.want {
			t.Errorf("Status(%v,%s,%s) = %s, ingin %s", c.ada, c.laba, c.margin, got, c.want)
		}
	}
}

func TestTanpaResepDanHargaKosong(t *testing.T) {
	in := dataContoh()
	in.Items = nil
	h := Hitung(in)
	if h.Status != StatusBelumAdaResep || h.HargaRekomendasi != nil {
		t.Errorf("produk tanpa resep: status %s, rek %v", h.Status, h.HargaRekomendasi)
	}

	in = dataContoh()
	in.Items[0].HargaPerSatuan = nil
	h = Hitung(in)
	if len(h.HargaKosong) != 1 || h.HargaKosong[0] != "Tempe" {
		t.Errorf("harga kosong = %v", h.HargaKosong)
	}
	eq(t, "HPP tanpa tempe", h.HPP, "6475")
}

func TestBahanPerUnit(t *testing.T) {
	in := dataContoh()
	in.Items = append(in.Items, Item{BahanID: "telur", Nama: "Telur", Tipe: TipeBahan, Takaran: d("1"), Basis: BasisPerUnit, HargaPerSatuan: dp("2000")})
	h := Hitung(in)
	eq(t, "HPP", h.HPP, "9675")
	eq(t, "rincian.bahan", h.Rincian.Bahan, "5025")
	eq(t, "B", h.TotalBahanBatch, "100500")
}

func TestPembulatan(t *testing.T) {
	eq(t, "pas", BulatkanKeAtas(d("13000"), 500), "13000")
	eq(t, "naik", BulatkanKeAtas(d("13000.01"), 500), "13500")
	eq(t, "1000", BulatkanKeAtas(d("12100"), 1000), "13000")
	eq(t, "bawaan", BulatkanKeAtas(d("1"), 0), "500")
}
