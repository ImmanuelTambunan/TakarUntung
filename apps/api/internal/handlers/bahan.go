package handlers

import (
	"fmt"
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

func (h *Handler) findBahan(c *gin.Context) (*models.Bahan, bool) {
	var b models.Bahan
	if err := h.scoped(c).First(&b, "id = ?", c.Param("id")).Error; err != nil {
		if isNotFound(err) {
			httpx.NotFound(c, "Bahan")
		} else {
			fail(c, err)
		}
		return nil, false
	}
	return &b, true
}

func (h *Handler) pemakaiCount(ids []string) map[string]int64 {
	out := map[string]int64{}
	if len(ids) == 0 {
		return out
	}
	var rows []struct {
		BahanID string
		N       int64
	}
	h.DB.Model(&models.ResepItem{}).Select("bahan_id, COUNT(*) AS n").Where("bahan_id IN ?", ids).Group("bahan_id").Scan(&rows)
	for _, r := range rows {
		out[r.BahanID] = r.N
	}
	return out
}

// ListBahan GET /bahan?q=&tipe=&aktif=&page= (BHN-01).
func (h *Handler) ListBahan(c *gin.Context) {
	p := httpx.Paginate(c)
	q := h.scoped(c).Model(&models.Bahan{})
	if s := strings.TrimSpace(c.Query("q")); s != "" {
		q = q.Where("nama LIKE ?", "%"+s+"%")
	}
	if t := c.Query("tipe"); t == models.TipeBahan || t == models.TipeKemasan {
		q = q.Where("tipe = ?", t)
	}
	if a := c.Query("aktif"); a == "1" || a == "true" {
		q = q.Where("aktif = ?", true)
	}
	q = q.Session(&gorm.Session{})
	var total int64
	q.Count(&total)
	var list []models.Bahan
	if err := q.Order("tipe, nama").Offset(p.Offset()).Limit(p.PerPage).Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	ids := make([]string, 0, len(list))
	for _, b := range list {
		ids = append(ids, b.ID)
	}
	count := h.pemakaiCount(ids)
	out := make([]gin.H, 0, len(list))
	for i := range list {
		out = append(out, bahanView(&list[i], count[list[i].ID]))
	}
	httpx.List(c, out, p, total)
}

type bahanReq struct {
	Nama        *string `json:"nama"`
	Tipe        *string `json:"tipe"`
	SatuanDasar *string `json:"satuan_dasar"`
	Aktif       *bool   `json:"aktif"`
	// Harga awal opsional, agar onboarding bisa mencatat bahan dan harganya sekaligus.
	HargaBeli   *decimal.Decimal `json:"harga_beli"`
	JumlahBeli  *decimal.Decimal `json:"jumlah_beli"`
	SatuanInput *string          `json:"satuan_input"`
}

// CreateBahan POST /bahan (BHN-01).
func (h *Handler) CreateBahan(c *gin.Context) {
	var req bahanReq
	if !bind(c, &req) {
		return
	}
	v := httpx.NewValidator()
	nama := ""
	if req.Nama != nil {
		nama = strings.TrimSpace(*req.Nama)
	}
	if v.Required("nama", nama, "Nama bahan") {
		v.MaxLen("nama", nama, 120, "Nama bahan")
	}
	tipe, satuan := deref(req.Tipe), deref(req.SatuanDasar)
	v.In("tipe", tipe, []string{models.TipeBahan, models.TipeKemasan}, "Tipe")
	v.In("satuan_dasar", satuan, []string{"g", "ml", "pcs"}, "Satuan dasar")
	if !v.Has("nama") && h.namaBahanDipakai(c, nama, "") {
		v.Add("nama", "Nama bahan sudah ada.")
	}
	withHarga := req.HargaBeli != nil || req.JumlahBeli != nil
	var jumlahDasar decimal.Decimal
	if withHarga {
		v.Positive("harga_beli", req.HargaBeli, "Harga beli")
		v.Positive("jumlah_beli", req.JumlahBeli, "Jumlah beli")
		if req.JumlahBeli != nil && !v.Has("satuan_dasar") {
			si := satuan
			if req.SatuanInput != nil && *req.SatuanInput != "" {
				si = *req.SatuanInput
			}
			var ok bool
			if jumlahDasar, ok = costing.KonversiKeSatuanDasar(*req.JumlahBeli, si, satuan); !ok {
				v.Add("satuan_input", "Satuan beli tidak cocok dengan satuan dasar "+satuan+".")
			}
		}
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	b := models.Bahan{UsahaID: middleware.UsahaID(c), Nama: nama, Tipe: tipe, SatuanDasar: satuan, Aktif: true}
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&b).Error; err != nil {
			return err
		}
		if !withHarga {
			return nil
		}
		uid := middleware.CurrentUser(c).ID
		hb := models.HargaBahan{
			BahanID: b.ID, HargaBeli: *req.HargaBeli, JumlahBeli: jumlahDasar,
			HargaPerSatuan: costing.HargaPerSatuanDasar(*req.HargaBeli, jumlahDasar),
			Tanggal:        today(), DibuatOleh: &uid,
		}
		if err := tx.Create(&hb).Error; err != nil {
			return err
		}
		b.HargaPerSatuan = &hb.HargaPerSatuan
		return tx.Model(&b).Update("harga_per_satuan", hb.HargaPerSatuan).Error
	})
	if isDuplicate(err) {
		httpx.Invalid(c, map[string][]string{"nama": {"Nama bahan sudah ada."}})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	httpx.Created(c, bahanView(&b, 0))
}

func (h *Handler) namaBahanDipakai(c *gin.Context, nama, kecuali string) bool {
	var n int64
	q := h.scoped(c).Model(&models.Bahan{}).Where("LOWER(nama) = LOWER(?)", nama)
	if kecuali != "" {
		q = q.Where("id <> ?", kecuali)
	}
	q.Count(&n)
	return n > 0
}

// produkPemakai mengembalikan produk yang resepnya memakai bahan.
func (h *Handler) produkPemakai(bahanID string) []models.Produk {
	var list []models.Produk
	h.DB.Where("id IN (?)", h.DB.Model(&models.ResepItem{}).Select("produk_id").Where("bahan_id = ?", bahanID)).
		Order("nama").Find(&list)
	return list
}

// GetBahan GET /bahan/{id}: detail, produk pemakai, dan riwayat harga terakhir.
func (h *Handler) GetBahan(c *gin.Context) {
	b, ok := h.findBahan(c)
	if !ok {
		return
	}
	pemakai := h.produkPemakai(b.ID)
	usaha, _ := h.usaha(c)
	produk := make([]gin.H, 0, len(pemakai))
	for i := range pemakai {
		produk = append(produk, produkRingkas(usaha, &pemakai[i], 0))
	}
	var riwayat []models.HargaBahan
	h.DB.Where("bahan_id = ?", b.ID).Order("tanggal DESC, created_at DESC").Limit(50).Find(&riwayat)
	rv := make([]gin.H, 0, len(riwayat))
	for i := range riwayat {
		rv = append(rv, hargaView(&riwayat[i]))
	}
	out := bahanView(b, int64(len(pemakai)))
	out["produk_pemakai"] = produk
	out["riwayat_harga"] = rv
	httpx.OK(c, out)
}

// UpdateBahan PUT /bahan/{id}: ubah nama atau status aktif.
func (h *Handler) UpdateBahan(c *gin.Context) {
	b, ok := h.findBahan(c)
	if !ok {
		return
	}
	var req bahanReq
	if !bind(c, &req) {
		return
	}
	v := httpx.NewValidator()
	if req.Nama != nil {
		nama := strings.TrimSpace(*req.Nama)
		if v.Required("nama", nama, "Nama bahan") {
			v.MaxLen("nama", nama, 120, "Nama bahan")
			if h.namaBahanDipakai(c, nama, b.ID) {
				v.Add("nama", "Nama bahan sudah ada.")
			}
		}
		b.Nama = nama
	}
	if req.Tipe != nil && *req.Tipe != b.Tipe {
		v.In("tipe", *req.Tipe, []string{models.TipeBahan, models.TipeKemasan}, "Tipe")
		if h.pemakaiCount([]string{b.ID})[b.ID] > 0 {
			v.Add("tipe", "Tipe tidak dapat diubah karena bahan sudah dipakai resep.")
		}
		b.Tipe = *req.Tipe
	}
	if req.SatuanDasar != nil && *req.SatuanDasar != b.SatuanDasar {
		v.Add("satuan_dasar", "Satuan dasar tidak dapat diubah setelah bahan dibuat.")
	}
	if req.Aktif != nil {
		b.Aktif = *req.Aktif
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	if err := h.DB.Model(b).Select("nama", "tipe", "aktif", "updated_at").Updates(b).Error; err != nil {
		if isDuplicate(err) {
			httpx.Invalid(c, map[string][]string{"nama": {"Nama bahan sudah ada."}})
			return
		}
		fail(c, err)
		return
	}
	httpx.OK(c, bahanView(b, h.pemakaiCount([]string{b.ID})[b.ID]))
}

// DeleteBahan DELETE /bahan/{id}: bahan yang dipakai resep ditolak dengan 409 (ALT-4).
func (h *Handler) DeleteBahan(c *gin.Context) {
	b, ok := h.findBahan(c)
	if !ok {
		return
	}
	if pemakai := h.produkPemakai(b.ID); len(pemakai) > 0 {
		names := make([]string, 0, len(pemakai))
		for _, p := range pemakai {
			names = append(names, p.Nama)
		}
		c.AbortWithStatusJSON(409, gin.H{
			"message": fmt.Sprintf("%s masih dipakai resep: %s. Nonaktifkan bahan bila tidak dipakai lagi.", b.Nama, strings.Join(names, ", ")),
			"code":    "bahan_in_use",
			"produk":  names,
		})
		return
	}
	if err := h.DB.Delete(b).Error; err != nil {
		fail(c, err)
		return
	}
	httpx.NoContent(c)
}

// RiwayatHarga GET /bahan/{id}/harga?dari=&sampai= (grafik harga).
func (h *Handler) RiwayatHarga(c *gin.Context) {
	b, ok := h.findBahan(c)
	if !ok {
		return
	}
	q := h.DB.Where("bahan_id = ?", b.ID)
	if d := c.Query("dari"); d != "" {
		q = q.Where("tanggal >= ?", d)
	}
	if s := c.Query("sampai"); s != "" {
		q = q.Where("tanggal <= ?", s)
	}
	var list []models.HargaBahan
	if err := q.Order("tanggal DESC, created_at DESC").Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(list))
	for i := range list {
		out = append(out, hargaView(&list[i]))
	}
	httpx.OK(c, out)
}

type hargaReq struct {
	HargaBeli   *decimal.Decimal `json:"harga_beli"`
	JumlahBeli  *decimal.Decimal `json:"jumlah_beli"`
	SatuanInput string           `json:"satuan_input"`
	Tanggal     string           `json:"tanggal"`
	Catatan     *string          `json:"catatan"`
}

// CatatHarga POST /bahan/{id}/harga (BHN-02 + DMP-01): simpan harga, lalu jalankan Efek Domino.
func (h *Handler) CatatHarga(c *gin.Context) {
	b, ok := h.findBahan(c)
	if !ok {
		return
	}
	var req hargaReq
	if !bind(c, &req) {
		return
	}
	v := httpx.NewValidator()
	v.Positive("harga_beli", req.HargaBeli, "Harga beli")
	v.Positive("jumlah_beli", req.JumlahBeli, "Jumlah beli")
	if req.SatuanInput == "" {
		req.SatuanInput = b.SatuanDasar
	}
	var jumlahDasar decimal.Decimal
	if req.JumlahBeli != nil {
		var ok bool
		if jumlahDasar, ok = costing.KonversiKeSatuanDasar(*req.JumlahBeli, req.SatuanInput, b.SatuanDasar); !ok {
			v.Add("satuan_input", "Satuan beli tidak cocok dengan satuan dasar "+b.SatuanDasar+".")
		}
	}
	tanggal := v.Date("tanggal", req.Tanggal, true)
	if req.Catatan != nil {
		v.MaxLen("catatan", *req.Catatan, 200, "Catatan")
	}
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}

	// ALT-5: tolak catatan identik dalam 1 menit (mis. tombol tertekan dua kali).
	var dup int64
	h.DB.Model(&models.HargaBahan{}).
		Where("bahan_id = ? AND harga_beli = ? AND jumlah_beli = ? AND tanggal = ? AND created_at >= ?",
			b.ID, *req.HargaBeli, jumlahDasar, fmtDate(tanggal), time.Now().Add(-time.Minute)).
		Count(&dup)
	if dup > 0 {
		httpx.Conflict(c, "duplicate_price", "Harga yang sama baru saja dicatat. Periksa riwayat sebelum mencatat ulang.")
		return
	}

	usaha, err := h.usaha(c)
	if err != nil {
		fail(c, err)
		return
	}
	uid := middleware.CurrentUser(c).ID
	hb := models.HargaBahan{
		BahanID:        b.ID,
		HargaBeli:      *req.HargaBeli,
		JumlahBeli:     jumlahDasar,
		HargaPerSatuan: costing.HargaPerSatuanDasar(*req.HargaBeli, jumlahDasar),
		Tanggal:        tanggal,
		Catatan:        req.Catatan,
		DibuatOleh:     &uid,
	}
	var ev *models.DampakHarga
	err = h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&hb).Error; err != nil {
			return err
		}
		ev, err = services.TerapkanHargaBaru(tx, usaha, b, &hb)
		return err
	})
	if err != nil {
		fail(c, err)
		return
	}
	httpx.Created(c, gin.H{"harga": hargaView(&hb), "dampak": dampakView(ev, b)})
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func today() time.Time {
	y, m, d := time.Now().Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.Local)
}
