package services

import (
	"fmt"
	"sort"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// tingkat status untuk mengetahui apakah status memburuk.
var tingkat = map[string]int{
	models.StatusBelumAdaResep: 0,
	models.StatusSehat:         0,
	models.StatusTipis:         1,
	models.StatusRugi:          2,
}

// Memburuk bernilai true bila produk berpindah ke status yang lebih buruk.
func Memburuk(lama, baru string) bool { return tingkat[baru] > tingkat[lama] }

// HargaTerkini mengambil harga per satuan dari catatan dengan tanggal terbaru.
func HargaTerkini(tx *gorm.DB, bahanID string) (*decimal.Decimal, error) {
	var h models.HargaBahan
	err := tx.Where("bahan_id = ?", bahanID).Order("tanggal DESC, created_at DESC").First(&h).Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &h.HargaPerSatuan, nil
}

// TerapkanHargaBaru adalah inti Efek Domino Harga (DMP-01):
// memperbarui harga terkini bahan, menghitung ulang semua produk aktif yang memakainya,
// menyimpan jejak dampak, dan membuat notifikasi bila margin produk memburuk.
func TerapkanHargaBaru(tx *gorm.DB, u *models.Usaha, b *models.Bahan, harga *models.HargaBahan) (*models.DampakHarga, error) {
	hargaLama := b.HargaPerSatuan
	hargaBaru, err := HargaTerkini(tx, b.ID)
	if err != nil {
		return nil, err
	}
	if err := tx.Model(&models.Bahan{}).Where("id = ?", b.ID).Update("harga_per_satuan", hargaBaru).Error; err != nil {
		return nil, err
	}
	b.HargaPerSatuan = hargaBaru

	ev := &models.DampakHarga{
		UsahaID:      u.ID,
		BahanID:      b.ID,
		HargaBahanID: harga.ID,
		HargaLama:    hargaLama,
		HargaBaru:    *hargaBaru,
	}
	if hargaLama != nil && hargaLama.IsPositive() {
		p := hargaBaru.Sub(*hargaLama).Div(*hargaLama).Mul(decimal.NewFromInt(100)).Round(2)
		ev.PerubahanPersen = &p
	}

	var produk []models.Produk
	err = tx.Where("usaha_id = ? AND aktif = ? AND id IN (?)", u.ID, true,
		tx.Model(&models.ResepItem{}).Select("produk_id").Where("bahan_id = ?", b.ID)).
		Find(&produk).Error
	if err != nil {
		return nil, err
	}

	bahanID := b.ID
	for i := range produk {
		p := &produk[i]
		before, hasil, err := Recalc(tx, u, p, models.PemicuHargaBahan, &bahanID, false)
		if err != nil {
			return nil, err
		}
		item := models.DampakProduk{
			ProdukID:   p.ID,
			HppLama:    before.Hpp,
			HppBaru:    p.HppTerkini,
			MarginLama: before.Margin,
			MarginBaru: p.MarginTerkini,
			StatusLama: before.Status,
			StatusBaru: hasil.Status,
			HargaJual:  p.HargaJual,
			HargaSaran: hasil.HargaRekomendasi,
			Produk:     p,
		}
		ev.Produk = append(ev.Produk, item)

		if Memburuk(before.Status, hasil.Status) && (hasil.Status == models.StatusTipis || hasil.Status == models.StatusRugi) {
			tipe, kata := "margin_tipis", "menipis"
			if hasil.Status == models.StatusRugi {
				tipe, kata = "margin_rugi", "menjadi rugi"
			}
			n := models.Notifikasi{
				UsahaID:  u.ID,
				Tipe:     tipe,
				ProdukID: p.ID,
				BahanID:  &bahanID,
				Pesan: fmt.Sprintf("Margin %s %s (%s%%) setelah harga %s naik.",
					p.Nama, kata, idDec(hasil.Margin.Round(2)), b.Nama),
			}
			if hasil.Status == models.StatusRugi {
				n.Pesan = fmt.Sprintf("%s %s: laba Rp%s per unit setelah harga %s berubah.",
					p.Nama, kata, hasil.LabaPerUnit.Round(0).String(), b.Nama)
			}
			if err := tx.Create(&n).Error; err != nil {
				return nil, err
			}
		}
	}

	ev.JumlahTerdampak = len(ev.Produk)
	items := ev.Produk
	ev.Produk = nil
	if err := tx.Omit("Produk", "Bahan").Create(ev).Error; err != nil {
		return nil, err
	}
	for i := range items {
		items[i].DampakID = ev.ID
		if err := tx.Omit("Produk").Create(&items[i]).Error; err != nil {
			return nil, err
		}
	}
	UrutkanDampak(items)
	ev.Produk = items
	return ev, nil
}

// UrutkanDampak: produk yang berubah menjadi Rugi paling atas, lalu margin baru terendah.
func UrutkanDampak(items []models.DampakProduk) {
	sort.SliceStable(items, func(i, j int) bool {
		ri := items[i].StatusBaru == models.StatusRugi && items[i].StatusLama != models.StatusRugi
		rj := items[j].StatusBaru == models.StatusRugi && items[j].StatusLama != models.StatusRugi
		if ri != rj {
			return ri
		}
		return marginOf(items[i]).LessThan(marginOf(items[j]))
	})
}

func marginOf(d models.DampakProduk) decimal.Decimal {
	if d.MarginBaru == nil {
		return decimal.NewFromInt(1 << 30)
	}
	return *d.MarginBaru
}
