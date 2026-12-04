// Package seed mengisi data DUMMY Bab VII PRD untuk demo.
// Seluruh data di sini adalah ILUSTRASI (DUMMY), bukan data pasar atau hasil riset.
package seed

import (
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/auth"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

const (
	DemoEmail    = "sari@contoh.id"
	DemoPassword = "rahasia123"
	StafEmail    = "dimas@contoh.id"
	// AdminEmail adalah akun pengelola platform untuk demo halaman admin (ADM-01).
	AdminEmail = "admin@takaruntung.id"
)

func d(v string) decimal.Decimal { return decimal.RequireFromString(v) }

type hargaAwal struct {
	harga, jumlah string
	hariLalu      int
}

type bahanSeed struct {
	key, nama, tipe, satuan string
	riwayat                 []hargaAwal // urut dari yang paling lama
}

type resepSeed struct {
	bahan, takaran, basis string
}

type produkSeed struct {
	nama                      string
	unit                      int
	harga, platform, overhead string
	menit                     int
	target                    *decimal.Decimal
	resep                     []resepSeed
}

// Run menghapus usaha demo lama (bila ada) lalu membuat ulang seluruh data demo.
func Run(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		if err := hapusDemo(tx); err != nil {
			return err
		}
		if err := seedPlatform(tx); err != nil {
			return err
		}

		kota := "Semarang"
		usaha := models.Usaha{
			Nama:                "Keripik Bu Sari (DUMMY)",
			Jenis:               "camilan",
			Kota:                &kota,
			TargetMargin:        d("30"),
			TarifTenagaPerMenit: d("500"),
			BiayaTetapBulanan:   d("600000"),
			PembulatanHarga:     500,
			OnboardingSelesai:   true,
			KatalogAktif:        true,
			KatalogSlug:         strPtr("keripik-bu-sari"),
			// Nomor WhatsApp tim untuk demo pemesanan; dapat diganti di Pengaturan.
			Whatsapp:         strPtr("6287859409481"),
			KatalogDeskripsi: strPtr("Keripik dan peyek rumahan dari Semarang. Digoreng setiap pagi, tanpa pengawet. (DUMMY)"),
		}
		if err := tx.Create(&usaha).Error; err != nil {
			return err
		}
		hash, _ := auth.HashPassword(DemoPassword)
		owner := models.User{UsahaID: usaha.ID, Nama: "Sari Wulandari", Email: DemoEmail, Password: hash, Role: models.RoleOwner}
		staf := models.User{UsahaID: usaha.ID, Nama: "Dimas", Email: StafEmail, Password: hash, Role: models.RoleStaff}
		if err := tx.Create(&owner).Error; err != nil {
			return err
		}
		if err := tx.Create(&staf).Error; err != nil {
			return err
		}

		bahanList := []bahanSeed{
			{"tempe", "Tempe", "bahan", "g", []hargaAwal{{"11000", "1000", 40}, {"12000", "1000", 12}}},
			{"tepung", "Tepung beras", "bahan", "g", []hargaAwal{{"13000", "1000", 30}}},
			{"minyak", "Minyak goreng", "bahan", "ml", []hargaAwal{{"34000", "2000", 45}, {"35000", "2000", 25}, {"36000", "2000", 6}}},
			{"bumbu", "Bumbu halus", "bahan", "g", []hargaAwal{{"15000", "500", 30}}},
			{"cabai", "Cabai bubuk", "bahan", "g", []hargaAwal{{"20000", "250", 20}}},
			{"kacang", "Kacang tanah", "bahan", "g", []hargaAwal{{"33000", "1000", 35}, {"35000", "1000", 10}}},
			{"pouch", "Kantong standing pouch", "kemasan", "pcs", []hargaAwal{{"70000", "100", 30}}},
			{"stiker", "Stiker label", "kemasan", "pcs", []hargaAwal{{"20000", "100", 30}}},
		}
		ids := map[string]string{}
		for _, bs := range bahanList {
			b := models.Bahan{UsahaID: usaha.ID, Nama: bs.nama, Tipe: bs.tipe, SatuanDasar: bs.satuan, Aktif: true}
			if err := tx.Create(&b).Error; err != nil {
				return err
			}
			ids[bs.key] = b.ID
			var last decimal.Decimal
			for _, h := range bs.riwayat {
				tgl := hariLalu(h.hariLalu)
				hb := models.HargaBahan{
					BahanID: b.ID, HargaBeli: d(h.harga), JumlahBeli: d(h.jumlah),
					HargaPerSatuan: costing.HargaPerSatuanDasar(d(h.harga), d(h.jumlah)),
					Tanggal:        tgl, DibuatOleh: &owner.ID, CreatedAt: tgl.Add(9 * time.Hour),
				}
				if err := tx.Create(&hb).Error; err != nil {
					return err
				}
				last = hb.HargaPerSatuan
			}
			if err := tx.Model(&b).Update("harga_per_satuan", last).Error; err != nil {
				return err
			}
		}

		std := []resepSeed{{"tempe", "2000", "per_batch"}, {"tepung", "500", "per_batch"}, {"minyak", "1500", "per_batch"}, {"bumbu", "100", "per_batch"}, {"pouch", "1", "per_unit"}, {"stiker", "1", "per_unit"}}
		produkList := []produkSeed{
			// Produk utama Bab VII: HPP Rp7.675, margin 4,72% (Tipis).
			{"Keripik Tempe Original", 20, "9000", "10", "15000", 120, nil, std},
			{"Keripik Tempe Pedas", 20, "13500", "10", "15000", 120, nil, append(append([]resepSeed{}, std...), resepSeed{"cabai", "50", "per_batch"})},
			{"Peyek Kacang", 25, "6000", "0", "10000", 90, nil, []resepSeed{{"tepung", "600", "per_batch"}, {"kacang", "500", "per_batch"}, {"minyak", "1000", "per_batch"}, {"bumbu", "80", "per_batch"}, {"pouch", "1", "per_unit"}, {"stiker", "1", "per_unit"}}},
			{"Stik Tempe Balado", 30, "8000", "10", "12000", 100, nil, nil},
		}
		var produkUtama []models.Produk
		for _, ps := range produkList {
			p := models.Produk{
				UsahaID: usaha.ID, Nama: ps.nama, UnitPerBatch: ps.unit, HargaJual: d(ps.harga),
				BiayaPlatformPersen: d(ps.platform), TargetMargin: ps.target, MenitKerjaPerBatch: ps.menit,
				OverheadPerBatch: d(ps.overhead), Aktif: true, TampilKatalog: true, Deskripsi: deskripsiDemo[ps.nama],
				StatusMargin: models.StatusBelumAdaResep,
				CreatedAt:    hariLalu(40), UpdatedAt: hariLalu(40),
			}
			if err := tx.Omit("ResepItems").Create(&p).Error; err != nil {
				return err
			}
			for i, r := range ps.resep {
				item := models.ResepItem{ProdukID: p.ID, BahanID: ids[r.bahan], Takaran: d(r.takaran), Basis: r.basis,
					CreatedAt: hariLalu(40).Add(time.Duration(i) * time.Millisecond)}
				if err := tx.Omit("Bahan").Create(&item).Error; err != nil {
					return err
				}
			}
			if _, _, err := services.Recalc(tx, &usaha, &p, models.PemicuResep, nil, len(ps.resep) > 0); err != nil {
				return err
			}
			if len(ps.resep) > 0 {
				produkUtama = append(produkUtama, p)
			}
		}
		// Geser riwayat HPP awal ke 21 hari lalu agar grafik tren punya titik awal.
		tx.Model(&models.HppRiwayat{}).Where("produk_id IN (?)", tx.Model(&models.Produk{}).Select("id").Where("usaha_id = ?", usaha.ID)).
			Update("dihitung_pada", hariLalu(21).Add(10*time.Hour))

		// Penjualan 14 hari terakhir (DUMMY) dengan snapshot harga dan HPP.
		pola := [][]int{{12, 6, 8}, {9, 4, 10}, {15, 7, 6}, {11, 5, 9}, {14, 8, 12}, {18, 9, 7}, {10, 3, 5}}
		for hari := 13; hari >= 0; hari-- {
			jumlah := pola[hari%len(pola)]
			for i, p := range produkUtama {
				pj := models.Penjualan{
					UsahaID: usaha.ID, ProdukID: p.ID, Tanggal: hariLalu(hari), Jumlah: jumlah[i%len(jumlah)],
					HargaJualSnapshot: p.HargaJual, BiayaPlatformPersenSnapshot: p.BiayaPlatformPersen,
					HppSnapshot: *p.HppTerkini, DibuatOleh: &staf.ID, CreatedAt: hariLalu(hari).Add(17 * time.Hour),
				}
				if err := tx.Omit("Produk").Create(&pj).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}

func hapusDemo(tx *gorm.DB) error {
	var u models.User
	if err := tx.Where("email = ?", DemoEmail).First(&u).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil
		}
		return err
	}
	if err := tx.Where("usaha_id = ?", u.UsahaID).Delete(&models.Penjualan{}).Error; err != nil {
		return err
	}
	if err := tx.Where("produk_id IN (?)", tx.Model(&models.Produk{}).Select("id").Where("usaha_id = ?", u.UsahaID)).
		Delete(&models.ResepItem{}).Error; err != nil {
		return err
	}
	return tx.Delete(&models.Usaha{}, "id = ?", u.UsahaID).Error
}

func hariLalu(n int) time.Time {
	y, m, dd := time.Now().Date()
	return time.Date(y, m, dd, 0, 0, 0, 0, time.Local).AddDate(0, 0, -n)
}

func strPtr(s string) *string { return &s }

var deskripsiDemo = map[string]*string{
	"Keripik Tempe Original": strPtr("Tempe tipis renyah dengan bumbu bawang gurih. 100 g per kemasan."),
	"Keripik Tempe Pedas":    strPtr("Keripik tempe dengan cabai pilihan, pedasnya pas. 100 g per kemasan."),
	"Peyek Kacang":           strPtr("Peyek kacang tanah tipis dan garing, cocok untuk lauk atau camilan."),
	"Stik Tempe Balado":      strPtr("Stik tempe berbalut bumbu balado manis pedas."),
}

type templateSeed struct {
	nama, jenis, deskripsi string
	unit, menit            int
	items                  []models.TemplateResepItem
}

func ti(nama, tipe, satuan, takaran, basis string) models.TemplateResepItem {
	return models.TemplateResepItem{NamaBahan: nama, Tipe: tipe, SatuanDasar: satuan, Takaran: d(takaran), Basis: basis}
}

// seedPlatform membuat akun admin dan template resep contoh bila belum ada (tidak menimpa ubahan admin).
func seedPlatform(tx *gorm.DB) error {
	var n int64
	tx.Model(&models.User{}).Where("email = ?", AdminEmail).Count(&n)
	if n == 0 {
		hash, _ := auth.HashPassword(DemoPassword)
		admin := models.User{Nama: "Pengelola TakarUntung", Email: AdminEmail, Password: hash, Role: models.RoleAdmin}
		if err := tx.Create(&admin).Error; err != nil {
			return err
		}
	}

	pb, pu := models.BasisPerBatch, models.BasisPerUnit
	list := []templateSeed{
		{"Keripik Tempe", "camilan", "Keripik tempe tepung beras untuk 20 bungkus. Takaran contoh (DUMMY), sesuaikan dengan resep Anda.", 20, 90, []models.TemplateResepItem{
			ti("Tempe", "bahan", "g", "2000", pb), ti("Tepung beras", "bahan", "g", "300", pb), ti("Minyak goreng", "bahan", "ml", "1000", pb),
			ti("Bumbu halus", "bahan", "g", "100", pb), ti("Kantong standing pouch", "kemasan", "pcs", "1", pu), ti("Stiker label", "kemasan", "pcs", "1", pu),
		}},
		{"Brownies Panggang", "kue", "Satu loyang 20x20 cm dipotong 16. Takaran contoh (DUMMY).", 16, 75, []models.TemplateResepItem{
			ti("Tepung terigu", "bahan", "g", "250", pb), ti("Gula pasir", "bahan", "g", "200", pb), ti("Telur ayam", "bahan", "pcs", "4", pb),
			ti("Mentega", "bahan", "g", "150", pb), ti("Cokelat bubuk", "bahan", "g", "60", pb), ti("Kotak kue", "kemasan", "pcs", "1", pu),
		}},
		{"Es Kopi Susu Gula Aren", "minuman", "Sepuluh gelas 250 ml. Takaran contoh (DUMMY).", 10, 30, []models.TemplateResepItem{
			ti("Kopi bubuk", "bahan", "g", "150", pb), ti("Susu cair", "bahan", "ml", "1500", pb), ti("Gula aren cair", "bahan", "ml", "300", pb),
			ti("Es batu", "bahan", "g", "1500", pb), ti("Gelas plastik dan tutup", "kemasan", "pcs", "1", pu),
		}},
		{"Nasi Ayam Geprek", "makanan_berat", "Sepuluh porsi dengan sambal bawang. Takaran contoh (DUMMY).", 10, 120, []models.TemplateResepItem{
			ti("Beras", "bahan", "g", "1000", pb), ti("Ayam potong", "bahan", "g", "1500", pb), ti("Tepung bumbu", "bahan", "g", "250", pb),
			ti("Minyak goreng", "bahan", "ml", "1000", pb), ti("Cabai rawit", "bahan", "g", "150", pb), ti("Kotak nasi", "kemasan", "pcs", "1", pu),
		}},
	}
	for _, ts := range list {
		tx.Model(&models.TemplateResep{}).Where("nama = ?", ts.nama).Count(&n)
		if n > 0 {
			continue
		}
		t := models.TemplateResep{Nama: ts.nama, Jenis: ts.jenis, Deskripsi: strPtr(ts.deskripsi), UnitPerBatch: ts.unit, MenitKerjaPerBatch: ts.menit, Aktif: true}
		if err := tx.Omit("Items").Create(&t).Error; err != nil {
			return err
		}
		for i := range ts.items {
			ts.items[i].TemplateID, ts.items[i].Urutan = t.ID, i
			if err := tx.Create(&ts.items[i]).Error; err != nil {
				return err
			}
		}
	}
	return nil
}
