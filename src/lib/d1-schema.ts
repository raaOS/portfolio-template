/**
 * Cloudflare D1 Relational Schema Definitions
 * Berisi DDL SQL statis untuk migrasi tabel V6 (Cloudflare-only).
 */

export const CLIENT_DEPLOY_JOBS_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS client_deploy_jobs (
    order_id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    cf_account_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending_token',
    stage TEXT,
    token_hash TEXT,
    token_expires_at TEXT,
    handover_token_hash TEXT,
    handover_expires_at TEXT,
    handover_viewed_at TEXT,
    site_url TEXT,
    commit_sha TEXT,
    app_version TEXT,
    r2_pending INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    telegram_chat_id TEXT,
    telegram_message_id INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_client_deploy_jobs_cf_account ON client_deploy_jobs(cf_account_id) WHERE cf_account_id IS NOT NULL AND cf_account_id != '';`,
  `CREATE INDEX IF NOT EXISTS idx_client_deploy_jobs_status ON client_deploy_jobs(status);`,
];

export const SITE_QUOTA_OVERRIDES_TABLE_SQL = `CREATE TABLE IF NOT EXISTS site_quota_overrides (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL UNIQUE,
    project_limit INTEGER,
    storage_mb INTEGER,
    media_per_project INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (project_limit IS NULL OR project_limit > 0),
    CHECK (storage_mb IS NULL OR storage_mb > 0),
    CHECK (media_per_project IS NULL OR media_per_project > 0)
  ) STRICT;`;

export const SITE_QUOTA_OVERRIDES_INDEX_SQL =
  `CREATE INDEX IF NOT EXISTS idx_site_quota_overrides_site ON site_quota_overrides(site_id);`;

export const D1_SCHEMA_QUERIES = [
  // 1. Sites
  `CREATE TABLE IF NOT EXISTS sites (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    active_template_key TEXT DEFAULT 'os-desktop',
    client_slug_change_count INTEGER NOT NULL DEFAULT 0,
    client_slug_changed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 1b. Site Quota Overrides
  SITE_QUOTA_OVERRIDES_TABLE_SQL,

  // 2. Projects
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    cover_media_id TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    order_index INTEGER NOT NULL DEFAULT 0,
    metadata_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(site_id, slug)
  ) STRICT;`,

  // 3. Project Narratives
  `CREATE TABLE IF NOT EXISTS project_narratives (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    challenge TEXT,
    solution TEXT,
    impact TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 4. Media Assets
  `CREATE TABLE IF NOT EXISTS media_assets (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    project_id TEXT,
    r2_key TEXT NOT NULL,
    public_url TEXT NOT NULL,
    alt_text TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 5. Submissions
  `CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'needs_review',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 6. AI Generations
  `CREATE TABLE IF NOT EXISTS ai_generations (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    input_json TEXT NOT NULL,
    output_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;`,

  // 7. Audit Logs
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    site_id TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;`,

  // 8. Orders (Billing Checkout)
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    site_id TEXT,
    template_id TEXT,
    desired_slug TEXT NOT NULL,
    buyer_name TEXT NOT NULL,
    buyer_email TEXT NOT NULL,
    buyer_whatsapp TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    -- Rincian multi-template (v1.3.93): subtotal sebelum diskon, total diskon
    -- (bundel ATAU kupon — tidak ditumpuk), dan kode kupon yang dipakai.
    subtotal INTEGER NOT NULL DEFAULT 0,
    discount_total INTEGER NOT NULL DEFAULT 0,
    coupon_code TEXT,
    payment_method TEXT DEFAULT 'manual_qris',
    payment_proof_url TEXT,
    -- Diisi webhook deteksi QRIS saat nominal notifikasi cocok ke order ini.
    -- Bukan bukti lunas: owner tetap cek mutasi sebelum aktivasi.
    qris_detected_at TEXT,
    -- 1 = order tes deteksi QRIS milik owner. Tidak boleh diaktifkan jadi situs.
    is_test INTEGER NOT NULL DEFAULT 0,
    cancel_reason TEXT,
    -- 1 = order dibatalkan setelah ada jejak bayar; bukti ditahan sampai refund selesai.
    refund_required INTEGER NOT NULL DEFAULT 0,
    refund_proof_url TEXT,
    refunded_at TEXT,
    access_token_hash TEXT,
    terms_accepted_at TEXT,
    status TEXT NOT NULL DEFAULT 'pending_payment',
    -- Bukti serah terima: diisi portal onboarding SETELAH deploy sukses.
    -- status 'activated' hanya berarti pembayaran terverifikasi, belum online.
    site_url TEXT,
    provisioned_at TEXT,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 8a. Order Items (satu order boleh berisi beberapa template)
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    template_id TEXT NOT NULL,
    template_name TEXT,
    list_price INTEGER NOT NULL DEFAULT 0,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    final_price INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(order_id, template_id)
  ) STRICT;`,

  // 8b. Coupons (kupon diskon owner — D1 owner, bukan situs klien)
  `CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL DEFAULT 'percent',
    value INTEGER NOT NULL,
    min_subtotal INTEGER NOT NULL DEFAULT 0,
    max_discount INTEGER,
    -- JSON array template id; NULL = berlaku untuk semua template.
    applies_to TEXT,
    starts_at TEXT,
    ends_at TEXT,
    max_redemptions INTEGER,
    max_per_email INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    note TEXT,
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (kind IN ('percent', 'fixed'))
  ) STRICT;`,

  // 8c. Coupon Redemptions (reservasi kuota saat order dibuat)
  `CREATE TABLE IF NOT EXISTS coupon_redemptions (
    id TEXT PRIMARY KEY,
    coupon_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    buyer_email TEXT NOT NULL,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(coupon_id, order_id),
    UNIQUE(order_id)
  ) STRICT;`,

  // 10. Site Custom Domains
  `CREATE TABLE IF NOT EXISTS site_custom_domains (
    site_id TEXT PRIMARY KEY,
    hostname TEXT NOT NULL UNIQUE,
    cloudflare_hostname_id TEXT,
    hostname_status TEXT NOT NULL DEFAULT 'pending',
    ssl_status TEXT NOT NULL DEFAULT 'pending_validation',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;`,

  // 13. Aggregated Site Analytics
  `CREATE TABLE IF NOT EXISTS site_analytics (
    site_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    target_slug TEXT NOT NULL DEFAULT 'main',
    hit_count INTEGER NOT NULL DEFAULT 0,
    last_active TEXT NOT NULL,
    PRIMARY KEY (site_id, event_type, target_slug),
    CHECK (event_type IN ('page_view', 'project_view', 'app_view')),
    CHECK (hit_count >= 0)
  ) STRICT;`,

  // 14. Platform Settings (key-value for platform-wide config)
  `CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  ) STRICT;`,

  // ==========================================
  // INDEXES
  // ==========================================
  `CREATE INDEX IF NOT EXISTS idx_sites_slug ON sites(slug);`,
  SITE_QUOTA_OVERRIDES_INDEX_SQL,
  `CREATE INDEX IF NOT EXISTS idx_projects_site_status_order ON projects(site_id, status, order_index);`,
  `CREATE INDEX IF NOT EXISTS idx_projects_site_slug ON projects(site_id, slug);`,
  `CREATE INDEX IF NOT EXISTS idx_media_site_project_order ON media_assets(site_id, project_id, sort_order);`,
  // Index ini hanya menjaga BALAPAN dua checkout bersamaan (INSERT race) pada
  // status aktif. Slug yang sudah `activated` TIDAK ikut di index — D1 owner
  // tidak pernah berisi baris `sites` milik klien (situs klien hidup di D1
  // klien), jadi penjualan ganda slug yang sudah diserahkan dicegah di lapisan
  // aplikasi (`slugService.isSlugAvailable` ikut memeriksa status `activated`;
  // audit alur bisnis 2026-11-13). Sengaja tidak menambahkan 'activated' ke
  // partial index: self-heal DROP lalu CREATE index tiap boot — kalau data lama
  // punya slug activated ganda, CREATE gagal diam-diam dan justru meniadakan
  // proteksi race-nya.
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_desired_slug_active ON orders(desired_slug) WHERE status IN ('pending_payment', 'waiting_verification', 'activating');`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_amount_active ON orders(amount) WHERE status IN ('pending_payment', 'waiting_verification', 'activating');`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);`,
  `CREATE TABLE IF NOT EXISTS qris_detection_events (
    id TEXT PRIMARY KEY,
    fingerprint TEXT NOT NULL UNIQUE,
    amount INTEGER,
    order_id TEXT,
    result TEXT NOT NULL,
    package_name TEXT NOT NULL,
    posted_at TEXT,
    created_at TEXT NOT NULL
  ) STRICT;`,
  `CREATE INDEX IF NOT EXISTS idx_qris_detection_events_order ON qris_detection_events(order_id);`,
  `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(buyer_email);`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);`,
  `CREATE INDEX IF NOT EXISTS idx_coupons_active ON coupons(is_active, code);`,
  `CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_site_custom_domains_hostname ON site_custom_domains(hostname);`,
  `CREATE INDEX IF NOT EXISTS idx_site_analytics_site ON site_analytics(site_id);`,
  ...CLIENT_DEPLOY_JOBS_SCHEMA_STATEMENTS,
];
