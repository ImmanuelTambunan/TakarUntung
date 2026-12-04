package handlers

import (
	"strings"
	"time"

	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/httpx"
	"github.com/ImmanuelTambunan/TakarUntung/apps/api/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// ADM-01: halaman admin platform. Admin hanya melihat angka agregat dan identitas
// pemilik usaha; HPP, harga, resep, dan penjualan tiap usaha tidak pernah dikirim.

// AdminRingkasan GET /admin/ringkasan.
func (h *Handler) AdminRingkasan(c *gin.Context) {
	now := time.Now()
	count := func(q *gorm.DB) int64 {
		var n int64
		q.Count(&n)
		return n
	}
	usaha := func() *gorm.DB { return h.DB.Model(&models.Usaha{}) }
	users := func() *gorm.DB { return h.DB.Model(&models.User{}) }

	var aktif7 int64
	h.DB.Raw(`SELECT COUNT(DISTINCT u.usaha_id) FROM access_tokens t JOIN users u ON u.id = t.user_id
		WHERE u.usaha_id IS NOT NULL AND t.last_used_at >= ?`, now.AddDate(0, 0, -7)).Scan(&aktif7)

	status := map[string]int64{models.StatusSehat: 0, models.StatusTipis: 0, models.StatusRugi: 0, models.StatusBelumAdaResep: 0}
	var rows []struct {
		StatusMargin string
		N            int64
	}
	h.DB.Model(&models.Produk{}).Select("status_margin, COUNT(*) AS n").Where("aktif = ?", true).Group("status_margin").Scan(&rows)
	var produkAktif int64
	for _, r := range rows {
		status[r.StatusMargin] = r.N
		produkAktif += r.N
	}

	jenis := map[string]int64{}
	for k := range models.JenisUsaha {
		jenis[k] = 0
	}
	var jr []struct {
		Jenis string
		N     int64
	}
	h.DB.Model(&models.Usaha{}).Select("jenis, COUNT(*) AS n").Group("jenis").Scan(&jr)
	for _, r := range jr {
		jenis[r.Jenis] = r.N
	}

	httpx.OK(c, gin.H{
		"usaha_total":        count(usaha()),
		"usaha_baru_30_hari": count(usaha().Where("created_at >= ?", now.AddDate(0, 0, -30))),
		"usaha_aktif_7_hari": aktif7,
		"usaha_ditangguhkan": count(usaha().Where("ditangguhkan_pada IS NOT NULL")),
		"katalog_aktif":      count(usaha().Where("katalog_aktif = ?", true)),
		"pengguna": gin.H{
			"pemilik": count(users().Where("role = ?", models.RoleOwner)),
			"staf":    count(users().Where("role = ?", models.RoleStaff)),
		},
		"produk_aktif":            produkAktif,
		"status_margin":           status,
		"penjualan_30_hari":       count(h.DB.Model(&models.Penjualan{}).Where("tanggal >= ?", fmtDate(now.AddDate(0, 0, -30)))),
		"perubahan_harga_30_hari": count(h.DB.Model(&models.HargaBahan{}).Where("created_at >= ?", now.AddDate(0, 0, -30))),
		"template_aktif":          count(h.DB.Model(&models.TemplateResep{}).Where("aktif = ?", true)),
		"jenis_usaha":             jenis,
	})
}

type adminUsahaRow struct {
	ID               string
	Nama             string
	Jenis            string
	Kota             *string
	KatalogAktif     bool
	DitangguhkanPada *time.Time
	CreatedAt        time.Time
	PemilikNama      *string
	PemilikEmail     *string
	JumlahStaf       int64
	JumlahProduk     int64
	ProdukRugi       int64
	TerakhirAktif    *time.Time
}

// AdminListUsaha GET /admin/usaha?q=&status=aktif|ditangguhkan&page=.
func (h *Handler) AdminListUsaha(c *gin.Context) {
	p := httpx.Paginate(c)
	q := h.DB.Table("usaha AS us")
	if s := strings.TrimSpace(c.Query("q")); s != "" {
		like := "%" + s + "%"
		q = q.Where("us.nama LIKE ? OR us.kota LIKE ? OR EXISTS (SELECT 1 FROM users o WHERE o.usaha_id = us.id AND (o.nama LIKE ? OR o.email LIKE ?))",
			like, like, like, like)
	}
	switch c.Query("status") {
	case "ditangguhkan":
		q = q.Where("us.ditangguhkan_pada IS NOT NULL")
	case "aktif":
		q = q.Where("us.ditangguhkan_pada IS NULL")
	}
	q = q.Session(&gorm.Session{})
	var total int64
	q.Count(&total)

	var rows []adminUsahaRow
	err := q.Select(`us.id, us.nama, us.jenis, us.kota, us.katalog_aktif, us.ditangguhkan_pada, us.created_at,
		(SELECT o.nama FROM users o WHERE o.usaha_id = us.id AND o.role = 'owner' ORDER BY o.created_at LIMIT 1) AS pemilik_nama,
		(SELECT o.email FROM users o WHERE o.usaha_id = us.id AND o.role = 'owner' ORDER BY o.created_at LIMIT 1) AS pemilik_email,
		(SELECT COUNT(*) FROM users s WHERE s.usaha_id = us.id AND s.role = 'staff') AS jumlah_staf,
		(SELECT COUNT(*) FROM produk pr WHERE pr.usaha_id = us.id AND pr.aktif = 1) AS jumlah_produk,
		(SELECT COUNT(*) FROM produk pr WHERE pr.usaha_id = us.id AND pr.aktif = 1 AND pr.status_margin = 'rugi') AS produk_rugi,
		(SELECT MAX(t.last_used_at) FROM access_tokens t JOIN users x ON x.id = t.user_id WHERE x.usaha_id = us.id) AS terakhir_aktif`).
		Order("us.created_at DESC").Offset(p.Offset()).Limit(p.PerPage).Scan(&rows).Error
	if err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(rows))
	for _, r := range rows {
		out = append(out, adminUsahaView(&r))
	}
	httpx.List(c, out, p, total)
}

func adminUsahaView(r *adminUsahaRow) gin.H {
	return gin.H{
		"id": r.ID, "nama": r.Nama, "jenis": r.Jenis, "kota": r.Kota,
		"pemilik":           gin.H{"nama": r.PemilikNama, "email": r.PemilikEmail},
		"jumlah_staf":       r.JumlahStaf,
		"jumlah_produk":     r.JumlahProduk,
		"produk_rugi":       r.ProdukRugi,
		"katalog_aktif":     r.KatalogAktif,
		"terakhir_aktif":    r.TerakhirAktif,
		"ditangguhkan_pada": r.DitangguhkanPada,
		"created_at":        r.CreatedAt,
	}
}

type tangguhkanReq struct {
	Ditangguhkan *bool `json:"ditangguhkan"`
}

// AdminTangguhkanUsaha PATCH /admin/usaha/{id}: tangguhkan atau buka kembali usaha.
// Token yang masih berlaku langsung ditolak oleh RequireAuth dengan kode usaha_ditangguhkan.
func (h *Handler) AdminTangguhkanUsaha(c *gin.Context) {
	var req tangguhkanReq
	if !bind(c, &req) {
		return
	}
	if req.Ditangguhkan == nil {
		httpx.Invalid(c, map[string][]string{"ditangguhkan": {"Isi ditangguhkan dengan true atau false."}})
		return
	}
	var u models.Usaha
	if err := h.DB.First(&u, "id = ?", c.Param("id")).Error; err != nil {
		if isNotFound(err) {
			httpx.NotFound(c, "Usaha")
		} else {
			fail(c, err)
		}
		return
	}
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		if !*req.Ditangguhkan {
			u.DitangguhkanPada = nil
			return tx.Model(&u).Update("ditangguhkan_pada", nil).Error
		}
		now := time.Now()
		u.DitangguhkanPada = &now
		return tx.Model(&u).Update("ditangguhkan_pada", now).Error
	})
	if err != nil {
		fail(c, err)
		return
	}
	httpx.OK(c, gin.H{"id": u.ID, "nama": u.Nama, "ditangguhkan_pada": u.DitangguhkanPada})
}

// ---------------------------------------------------------------------------
// Template resep (dikelola admin)

type templateItemReq struct {
	NamaBahan   string           `json:"nama_bahan"`
	Tipe        string           `json:"tipe"`
	SatuanDasar string           `json:"satuan_dasar"`
	Takaran     *decimal.Decimal `json:"takaran"`
	Basis       string           `json:"basis"`
}

type templateReq struct {
	Nama               *string           `json:"nama"`
	Jenis              *string           `json:"jenis"`
	Deskripsi          *string           `json:"deskripsi"`
	UnitPerBatch       *int              `json:"unit_per_batch"`
	MenitKerjaPerBatch *int              `json:"menit_kerja_per_batch"`
	Aktif              *bool             `json:"aktif"`
	Items              []templateItemReq `json:"items"`
}

func (h *Handler) findTemplate(c *gin.Context, hanyaAktif bool) (*models.TemplateResep, bool) {
	var t models.TemplateResep
	q := h.DB.Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("urutan") })
	if hanyaAktif {
		q = q.Where("aktif = ?", true)
	}
	if err := q.First(&t, "id = ?", c.Param("id")).Error; err != nil {
		if isNotFound(err) {
			httpx.NotFound(c, "Template resep")
		} else {
			fail(c, err)
		}
		return nil, false
	}
	return &t, true
}

// validateTemplate memeriksa isian lalu menerapkannya ke t. Items selalu dikirim utuh.
func (h *Handler) validateTemplate(req *templateReq, t *models.TemplateResep, create bool) (*httpx.Validator, []models.TemplateResepItem) {
	v := httpx.NewValidator()
	if req.Nama != nil || create {
		nama := strings.TrimSpace(deref(req.Nama))
		if v.Required("nama", nama, "Nama template") {
			v.MaxLen("nama", nama, 120, "Nama template")
			var n int64
			q := h.DB.Model(&models.TemplateResep{}).Where("LOWER(nama) = LOWER(?)", nama)
			if !create {
				q = q.Where("id <> ?", t.ID)
			}
			if q.Count(&n); n > 0 {
				v.Add("nama", "Nama template sudah ada.")
			}
		}
		t.Nama = nama
	}
	if req.Jenis != nil || create {
		v.In("jenis", deref(req.Jenis), jenisKeys(), "Jenis usaha")
		t.Jenis = deref(req.Jenis)
	}
	if req.Deskripsi != nil {
		d := strings.TrimSpace(*req.Deskripsi)
		v.MaxLen("deskripsi", d, 280, "Deskripsi")
		if d == "" {
			t.Deskripsi = nil
		} else {
			t.Deskripsi = &d
		}
	}
	if req.UnitPerBatch != nil || create {
		if req.UnitPerBatch == nil || *req.UnitPerBatch < 1 {
			v.Add("unit_per_batch", "Jumlah unit per batch minimal 1.")
		} else {
			t.UnitPerBatch = *req.UnitPerBatch
		}
	}
	if req.MenitKerjaPerBatch != nil {
		if *req.MenitKerjaPerBatch < 0 {
			v.Add("menit_kerja_per_batch", "Menit kerja tidak boleh negatif.")
		} else {
			t.MenitKerjaPerBatch = *req.MenitKerjaPerBatch
		}
	}
	if req.Aktif != nil {
		t.Aktif = *req.Aktif
	}

	if req.Items == nil && !create {
		return v, nil
	}
	if len(req.Items) == 0 {
		v.Add("items", "Template minimal berisi satu bahan.")
	}
	items := make([]models.TemplateResepItem, 0, len(req.Items))
	seen := map[string]bool{}
	for i, it := range req.Items {
		key := "items." + itoa(i)
		nama := strings.TrimSpace(it.NamaBahan)
		if v.Required(key+".nama_bahan", nama, "Nama bahan") {
			v.MaxLen(key+".nama_bahan", nama, 120, "Nama bahan")
			if seen[strings.ToLower(nama)] {
				v.Add(key+".nama_bahan", nama+" sudah ada di template.")
			}
			seen[strings.ToLower(nama)] = true
		}
		v.In(key+".tipe", it.Tipe, []string{models.TipeBahan, models.TipeKemasan}, "Tipe")
		v.In(key+".satuan_dasar", it.SatuanDasar, []string{"g", "ml", "pcs"}, "Satuan")
		if it.Takaran == nil || !it.Takaran.IsPositive() {
			v.Add(key+".takaran", "Takaran harus lebih dari 0.")
		}
		if it.Basis != models.BasisPerBatch && it.Basis != models.BasisPerUnit {
			v.Add(key+".basis", "Basis harus per batch atau per unit.")
		} else if it.Tipe == models.TipeKemasan && it.Basis != models.BasisPerUnit {
			v.Add(key+".basis", "Kemasan dihitung per unit.")
		}
		row := models.TemplateResepItem{NamaBahan: nama, Tipe: it.Tipe, SatuanDasar: it.SatuanDasar, Basis: it.Basis, Urutan: i}
		if it.Takaran != nil {
			row.Takaran = *it.Takaran
		}
		items = append(items, row)
	}
	return v, items
}

func (h *Handler) simpanTemplate(c *gin.Context, t *models.TemplateResep, items []models.TemplateResepItem, create bool) error {
	return h.DB.Transaction(func(tx *gorm.DB) error {
		if create {
			if err := tx.Omit("Items").Create(t).Error; err != nil {
				return err
			}
		} else if err := tx.Model(t).Select("nama", "jenis", "deskripsi", "unit_per_batch", "menit_kerja_per_batch", "aktif", "updated_at").
			Updates(t).Error; err != nil {
			return err
		}
		if items == nil {
			return nil
		}
		if err := tx.Where("template_id = ?", t.ID).Delete(&models.TemplateResepItem{}).Error; err != nil {
			return err
		}
		for i := range items {
			items[i].TemplateID = t.ID
			if err := tx.Create(&items[i]).Error; err != nil {
				return err
			}
		}
		t.Items = items
		return nil
	})
}

// AdminListTemplate GET /admin/template-resep.
func (h *Handler) AdminListTemplate(c *gin.Context) {
	var list []models.TemplateResep
	if err := h.DB.Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("urutan") }).
		Order("jenis, nama").Find(&list).Error; err != nil {
		fail(c, err)
		return
	}
	out := make([]gin.H, 0, len(list))
	for i := range list {
		out = append(out, templateView(&list[i]))
	}
	httpx.OK(c, out)
}

// AdminCreateTemplate POST /admin/template-resep.
func (h *Handler) AdminCreateTemplate(c *gin.Context) {
	var req templateReq
	if !bind(c, &req) {
		return
	}
	t := models.TemplateResep{Aktif: true}
	v, items := h.validateTemplate(&req, &t, true)
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	if err := h.simpanTemplate(c, &t, items, true); err != nil {
		if isDuplicate(err) {
			httpx.Invalid(c, map[string][]string{"nama": {"Nama template sudah ada."}})
			return
		}
		fail(c, err)
		return
	}
	httpx.Created(c, templateView(&t))
}

// AdminUpdateTemplate PUT /admin/template-resep/{id}.
func (h *Handler) AdminUpdateTemplate(c *gin.Context) {
	t, ok := h.findTemplate(c, false)
	if !ok {
		return
	}
	var req templateReq
	if !bind(c, &req) {
		return
	}
	v, items := h.validateTemplate(&req, t, false)
	if !v.OK() {
		httpx.Invalid(c, v.Errors)
		return
	}
	if err := h.simpanTemplate(c, t, items, false); err != nil {
		if isDuplicate(err) {
			httpx.Invalid(c, map[string][]string{"nama": {"Nama template sudah ada."}})
			return
		}
		fail(c, err)
		return
	}
	httpx.OK(c, templateView(t))
}

// AdminDeleteTemplate DELETE /admin/template-resep/{id}. Produk yang pernah dibuat
// dari template tidak terpengaruh karena resepnya sudah disalin.
func (h *Handler) AdminDeleteTemplate(c *gin.Context) {
	t, ok := h.findTemplate(c, false)
	if !ok {
		return
	}
	if err := h.DB.Select("Items").Delete(t).Error; err != nil {
		fail(c, err)
		return
	}
	httpx.NoContent(c)
}

func templateView(t *models.TemplateResep) gin.H {
	items := make([]gin.H, 0, len(t.Items))
	for _, it := range t.Items {
		items = append(items, gin.H{
			"nama_bahan": it.NamaBahan, "tipe": it.Tipe, "satuan_dasar": it.SatuanDasar,
			"takaran": it.Takaran, "basis": it.Basis,
		})
	}
	return gin.H{
		"id": t.ID, "nama": t.Nama, "jenis": t.Jenis, "jenis_label": models.JenisUsaha[t.Jenis],
		"deskripsi": t.Deskripsi, "unit_per_batch": t.UnitPerBatch,
		"menit_kerja_per_batch": t.MenitKerjaPerBatch, "aktif": t.Aktif,
		"items": items, "created_at": t.CreatedAt, "updated_at": t.UpdatedAt,
	}
}
