package handlers

import (
	"net/http"
	"strings"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/costing"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/middleware"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/services"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

func (h *Handler) findProduk(c *gin.Context) (*models.Produk, bool) {
	var p models.Produk
	if err := h.scoped(c).First(&p, "id = ?", c.Param("id")).Error; err != nil {
		if isNotFound(err) {
			httpx.NotFound(c, "Produk")
		} else {
			fail(c, err)
		}
		return nil, false
	}
	return &p, true
}

func (h *Handler) resepCount(ids []string) map[string]int64 {
	out := map[string]int64{}
	if len(ids) == 0 {
		return out
	}
	var rows []struct {
		ProdukID string
		N        int64
	}
	h.DB.Model(&models.ResepItem{}).Select("produk_id, COUNT(*) AS n").Where("produk_id IN ?", ids).Group("produk_id").Scan(&rows)
	for _, r := range rows {
		out[r.ProdukID] = r.N
	}
	return out
}

// ListProduk GET /produk?status=&q=&urut=&aktif=&page= (PRD-01).
func (h *Handler) ListProduk(c *gin.Context) {
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	p := httpx.Paginate(c)
	q := h.scoped(c).Model(&models.Produk{})
	if s := c.Query("status"); s != "" {
		q = q.Where("status_margin = ?", s)
	}
	if s := strings.TrimSpace(c.Query("q")); s != "" {
		q = q.Where("nama LIKE ?", "%"+s+"%")
	}
	switch c.Query("aktif") {
	case "1", "true":
		q = q.Where("aktif = ?", true)
	case "0", "false":
		q = q.Where("aktif = ?", false)
	}
	order := "aktif DESC, nama"
	switch c.Query("urut") {
	case "margin_asc":
		order = "margin_terkini IS NULL, margin_terkini ASC"
	case "margin_desc":
		order = "margin_terkini IS NULL, margin_terkini DESC"
	case "terbaru":
		order = "created_at DESC"
	}
	q = q.Session(&gorm.Session{})
	var total int64
	q.Count(&total)
	var list []models.Produk
	if err := q.Order(order).Offset(p.Offset()).Limit(p.PerPage).Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	ids := make([]string, 0, len(list))
	for _, x := range list {
		ids = append(ids, x.ID)
	}
	counts := h.resepCount(ids)
	out := make([]gin.H, 0, len(list))
	for i := range list {
		out = append(out, produkRingkas(usaha, &list[i], counts[list[i].ID]))
	}
	httpx.List(c, out, p, total)
}

type produkReq struct {
	Nama                *string          `json:"nama"`
	UnitPerBatch        *int             `json:"unit_per_batch"`
	HargaJual           *decimal.Decimal `json:"harga_jual"`
	BiayaPlatformPersen *decimal.Decimal `json:"biaya_platform_persen"`
	TargetMargin        *decimal.Decimal `json:"target_margin"`
	HapusTargetMargin   bool             `json:"hapus_target_margin"`
	Aktif               *bool            `json:"aktif"`
	TampilKatalog       *bool            `json:"tampil_katalog"`
	Deskripsi           *string          `json:"deskripsi"`
}

func (h *Handler) validateProduk(c *gin.Context, req *produkReq, p *models.Produk, create bool) *httpx.Validator {
	v := httpx.NewValidator()
	if req.Nama != nil || create {
		nama := strings.TrimSpace(deref(req.Nama))
		if v.Required("nama", nama, "Nama produk") {
			v.MaxLen("nama", nama, 120, "Nama produk")
			var n int64
			q := h.scoped(c).Model(&models.Produk{}).Where("LOWER(nama) = LOWER(?)", nama)
			if !create {
				q = q.Where("id <> ?", p.ID)
			}
			if q.Count(&n); n > 0 {
				v.Add("nama", "Nama produk sudah ada.")
			}
		}
		p.Nama = nama
	}
	if req.UnitPerBatch != nil || create {
		if req.UnitPerBatch == nil || *req.UnitPerBatch < 1 {
			v.Add("unit_per_batch", "Jumlah unit per batch minimal 1.")
		} else {
			p.UnitPerBatch = *req.UnitPerBatch
		}
	}
	if req.HargaJual != nil || create {
		v.Positive("harga_jual", req.HargaJual, "Harga jual")
		if req.HargaJual != nil {
			p.HargaJual = *req.HargaJual
		}
	}
	if req.BiayaPlatformPersen != nil {
		v.DecimalRange("biaya_platform_persen", req.BiayaPlatformPersen, "Biaya platform", httpx.Dec("0"), httpx.Dec("99.99"), true)
		p.BiayaPlatformPersen = *req.BiayaPlatformPersen
	}
	if req.TargetMargin != nil {
		v.DecimalRange("target_margin", req.TargetMargin, "Target margin", httpx.Dec("1"), httpx.Dec("90"), true)
		p.TargetMargin = req.TargetMargin
	}
	if req.HapusTargetMargin {
		p.TargetMargin = nil
	}
	if req.Aktif != nil {
		p.Aktif = *req.Aktif
	}
	if req.TampilKatalog != nil {
		p.TampilKatalog = *req.TampilKatalog
	}
	if req.Deskripsi != nil {
		d := strings.TrimSpace(*req.Deskripsi)
		v.MaxLen("deskripsi", d, 280, "Deskripsi")
		if d == "" {
			p.Deskripsi = nil
		} else {
			p.Deskripsi = &d
		}
	}
	return v
}

// CreateProduk POST /produk (PRD-01): produk baru berstatus "Belum ada resep".
func (h *Handler) CreateProduk(c *gin.Context) {
	var req produkReq
	if !bind(c, &req) {
		return
	}
	p := models.Produk{
		UsahaID:             middleware.UsahaID(c),
		BiayaPlatformPersen: decimal.Zero,
		OverheadPerBatch:    decimal.Zero,
		Aktif:               true,
		TampilKatalog:       true,
		StatusMargin:        models.StatusBelumAdaResep,
	}
	v := h.validateProduk(c, &req, &p, true)
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	if err := h.DB.Omit("ResepItems").Create(&p).Error; err != nil {
		if isDuplicate(err) {
			httpx.Invalid(c, map[string][]string{"nama": {"Nama produk sudah ada."}})
			return
		}
		fail(c, err)
		return
	}
	usaha, _ := h.usaha(c)
	httpx.Created(c, produkRingkas(usaha, &p, 0))
}

// GetProduk GET /produk/{id}: detail, resep, rincian HPP, rekomendasi, dan titik impas.
func (h *Handler) GetProduk(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	h.respondDetail(c, p, http.StatusOK)
}

func (h *Handler) respondDetail(c *gin.Context, p *models.Produk, status int) {
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	hasil, items, err := services.HitungProduk(h.DB, usaha, p)
	if err != nil {
		fail(c, err)
		return
	}
	resep := make([]gin.H, 0, len(items))
	for i, it := range items {
		row := gin.H{
			"id":       it.ID,
			"bahan_id": it.BahanID,
			"takaran":  it.Takaran,
			"basis":    it.Basis,
		}
		if it.Bahan != nil {
			row["nama"] = it.Bahan.Nama
			row["tipe"] = it.Bahan.Tipe
			row["satuan"] = it.Bahan.SatuanDasar
			row["harga_per_satuan"] = it.Bahan.HargaPerSatuan
			row["aktif"] = it.Bahan.Aktif
		}
		if i < len(hasil.Items) {
			row["biaya_per_batch"] = r2(hasil.Items[i].BiayaPerBatch)
			row["biaya_per_unit"] = r2(hasil.Items[i].BiayaPerUnit)
			row["porsi_persen"] = r2(hasil.Items[i].PorsiPersen)
		}
		resep = append(resep, row)
	}
	out := produkRingkas(usaha, p, int64(len(items)))
	out["resep"] = resep
	out["hasil"] = hasilView(hasil)
	bep := gin.H{"biaya_tetap_bulanan": usaha.BiayaTetapBulanan, "unit_per_bulan": nil, "tercapai": false}
	if hasil.AdaResep {
		if v := costing.BEP(usaha.BiayaTetapBulanan, hasil.LabaPerUnit); v != nil {
			bep["unit_per_bulan"], bep["tercapai"] = v, true
		}
	}
	out["bep"] = bep
	out["tarif_tenaga_per_menit"] = usaha.TarifTenagaPerMenit
	c.JSON(status, gin.H{"data": out})
}

// UpdateProduk PUT /produk/{id}: perubahan harga, platform, atau target memicu hitung ulang.
func (h *Handler) UpdateProduk(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	var req produkReq
	if !bind(c, &req) {
		return
	}
	v := h.validateProduk(c, &req, p, false)
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(p).Select("nama", "unit_per_batch", "harga_jual", "biaya_platform_persen", "target_margin", "aktif", "tampil_katalog", "deskripsi", "updated_at").
			Updates(p).Error; err != nil {
			return err
		}
		_, _, err := services.Recalc(tx, usaha, p, models.PemicuHargaJual, nil, false)
		return err
	})
	if isDuplicate(err) {
		httpx.Invalid(c, map[string][]string{"nama": {"Nama produk sudah ada."}})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	h.respondDetail(c, p, http.StatusOK)
}

// DeleteProduk DELETE /produk/{id}: produk yang sudah punya penjualan tidak dihapus (409), cukup dinonaktifkan.
func (h *Handler) DeleteProduk(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	var n int64
	h.DB.Model(&models.Penjualan{}).Where("produk_id = ?", p.ID).Count(&n)
	if n > 0 {
		httpx.Conflict(c, "produk_has_sales", p.Nama+" sudah punya catatan penjualan sehingga tidak dapat dihapus. Nonaktifkan produk ini.")
		return
	}
	if err := h.DB.Delete(p).Error; err != nil {
		fail(c, err)
		return
	}
	httpx.NoContent(c)
}

type resepItemReq struct {
	BahanID string           `json:"bahan_id"`
	Takaran *decimal.Decimal `json:"takaran"`
	Basis   string           `json:"basis"`
}

type resepReq struct {
	Items              []resepItemReq   `json:"items"`
	MenitKerjaPerBatch *int             `json:"menit_kerja_per_batch"`
	OverheadPerBatch   *decimal.Decimal `json:"overhead_per_batch"`
}

// SimpanResep PUT /produk/{id}/resep (PRD-02): ganti seluruh resep lalu hitung ulang.
func (h *Handler) SimpanResep(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	var req resepReq
	if !bind(c, &req) {
		return
	}
	v := httpx.NewValidator()
	if req.MenitKerjaPerBatch != nil {
		if *req.MenitKerjaPerBatch < 0 {
			v.Add("menit_kerja_per_batch", "Menit kerja tidak boleh negatif.")
		}
		p.MenitKerjaPerBatch = *req.MenitKerjaPerBatch
	}
	if req.OverheadPerBatch != nil {
		v.DecimalRange("overhead_per_batch", req.OverheadPerBatch, "Overhead", httpx.Dec("0"), nil, true)
		p.OverheadPerBatch = *req.OverheadPerBatch
	}

	ids := make([]string, 0, len(req.Items))
	for _, it := range req.Items {
		ids = append(ids, it.BahanID)
	}
	bahanMap := map[string]models.Bahan{}
	if len(ids) > 0 {
		var list []models.Bahan
		h.scoped(c).Where("id IN ?", ids).Find(&list)
		for _, b := range list {
			bahanMap[b.ID] = b
		}
	}
	seen := map[string]bool{}
	for i, it := range req.Items {
		key := "items." + itoa(i)
		b, found := bahanMap[it.BahanID]
		if !found {
			v.Add(key+".bahan_id", "Bahan tidak ditemukan.")
			continue
		}
		if seen[it.BahanID] {
			v.Add(key+".bahan_id", b.Nama+" sudah ada di resep. Satu bahan hanya boleh sekali per produk.")
		}
		seen[it.BahanID] = true
		if it.Takaran == nil || !it.Takaran.IsPositive() {
			v.Add(key+".takaran", "Takaran harus lebih dari 0.")
		}
		if it.Basis != models.BasisPerBatch && it.Basis != models.BasisPerUnit {
			v.Add(key+".basis", "Basis harus per batch atau per unit.")
		} else if b.Tipe == models.TipeKemasan && it.Basis != models.BasisPerUnit {
			v.Add(key+".basis", "Kemasan dihitung per unit.")
		}
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(p).Select("menit_kerja_per_batch", "overhead_per_batch", "updated_at").Updates(p).Error; err != nil {
			return err
		}
		if err := tx.Where("produk_id = ?", p.ID).Delete(&models.ResepItem{}).Error; err != nil {
			return err
		}
		now := time.Now()
		for i, it := range req.Items {
			row := models.ResepItem{
				ProdukID: p.ID, BahanID: it.BahanID, Takaran: *it.Takaran, Basis: it.Basis,
				// urutan baris dijaga lewat created_at yang bertambah 1 ms per baris
				CreatedAt: now.Add(time.Duration(i) * time.Millisecond),
			}
			if err := tx.Omit("Bahan").Create(&row).Error; err != nil {
				return err
			}
		}
		_, _, err := services.Recalc(tx, usaha, p, models.PemicuResep, nil, true)
		return err
	})
	if err != nil {
		fail(c, err)
		return
	}
	h.respondDetail(c, p, http.StatusOK)
}

// RekomendasiHarga GET /produk/{id}/rekomendasi-harga?target_margin= (KAL-02).
func (h *Handler) RekomendasiHarga(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	target := services.TargetEfektif(usaha, p)
	if s := c.Query("target_margin"); s != "" {
		t, err := decimal.NewFromString(s)
		if err != nil || t.LessThan(decimal.NewFromInt(1)) || t.GreaterThan(decimal.NewFromInt(90)) {
			httpx.Invalid(c, map[string][]string{"target_margin": {"Target margin harus antara 1 dan 90."}})
			return
		}
		target = t
	}
	hasil, _, err := services.HitungProduk(h.DB, usaha, p)
	if err != nil {
		fail(c, err)
		return
	}
	if !hasil.AdaResep {
		httpx.Invalid(c, map[string][]string{"resep": {"Produk belum punya resep."}})
		return
	}
	rek, mentah, err := costing.Rekomendasi(hasil.HPP, target, p.BiayaPlatformPersen, int64(usaha.PembulatanHarga))
	if err != nil {
		httpx.Invalid(c, map[string][]string{"target_margin": {
			"Target margin (" + target.String() + "%) ditambah biaya platform (" + p.BiayaPlatformPersen.String() +
				"%) melebihi 100% dari harga jual. Turunkan salah satunya."}})
		return
	}
	httpx.OK(c, gin.H{
		"target_margin":     target,
		"hpp":               r2(hasil.HPP),
		"harga_saat_ini":    p.HargaJual,
		"harga_rekomendasi": rek,
		"harga_mentah":      r2(mentah),
		"selisih":           rek.Sub(p.HargaJual),
		"pembulatan":        usaha.PembulatanHarga,
	})
}

type simulasiReq struct {
	PerubahanBahan []struct {
		BahanID string          `json:"bahan_id"`
		Persen  decimal.Decimal `json:"persen"`
	} `json:"perubahan_bahan"`
	HargaJual    *decimal.Decimal `json:"harga_jual"`
	TargetMargin *decimal.Decimal `json:"target_margin"`
}

// Simulasi POST /produk/{id}/simulasi (SIM-01): menghitung tanpa menyimpan apa pun.
func (h *Handler) Simulasi(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	var req simulasiReq
	if !bind(c, &req) {
		return
	}
	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	items, err := services.LoadResep(h.DB, p.ID)
	if err != nil {
		fail(c, err)
		return
	}
	saatIni := costing.Hitung(services.BuildInput(usaha, p, items, nil))

	v := httpx.NewValidator()
	harga := map[string]*decimal.Decimal{}
	for _, it := range items {
		if it.Bahan != nil {
			harga[it.BahanID] = it.Bahan.HargaPerSatuan
		}
	}
	override := services.HargaOverride{}
	for i, pb := range req.PerubahanBahan {
		key := "perubahan_bahan." + itoa(i)
		cur, inResep := harga[pb.BahanID]
		if !inResep {
			v.Add(key+".bahan_id", "Bahan tidak ada di resep produk ini.")
			continue
		}
		if pb.Persen.LessThan(decimal.NewFromInt(-100)) || pb.Persen.GreaterThan(decimal.NewFromInt(1000)) {
			v.Add(key+".persen", "Perubahan harus antara -100% dan 1000%.")
			continue
		}
		if cur != nil {
			override[pb.BahanID] = cur.Mul(decimal.NewFromInt(1).Add(pb.Persen.Div(decimal.NewFromInt(100))))
		}
	}
	sim := *p // salinan: tidak pernah disimpan
	if req.HargaJual != nil {
		v.Positive("harga_jual", req.HargaJual, "Harga jual")
		sim.HargaJual = *req.HargaJual
	}
	if req.TargetMargin != nil {
		v.DecimalRange("target_margin", req.TargetMargin, "Target margin", httpx.Dec("1"), httpx.Dec("90"), true)
		sim.TargetMargin = req.TargetMargin
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	hasilSim := costing.Hitung(services.BuildInput(usaha, &sim, items, override))
	httpx.OK(c, gin.H{"saat_ini": hasilView(saatIni), "simulasi": hasilView(hasilSim)})
}

// HppRiwayat GET /produk/{id}/hpp-riwayat?dari=&sampai= (tren HPP dan margin).
func (h *Handler) HppRiwayat(c *gin.Context) {
	p, ok := h.findProduk(c)
	if !ok {
		return
	}
	q := h.DB.Where("produk_id = ?", p.ID)
	if d := c.Query("dari"); d != "" {
		q = q.Where("dihitung_pada >= ?", d)
	}
	if s := c.Query("sampai"); s != "" {
		q = q.Where("dihitung_pada < DATE_ADD(?, INTERVAL 1 DAY)", s)
	}
	var list []models.HppRiwayat
	if err := q.Order("dihitung_pada ASC").Limit(500).Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	httpx.OK(c, list)
}

func itoa(n int) string { return decimal.NewFromInt(int64(n)).String() }
