-- Atmiya Ayurveda Cloudflare D1 Initial Schema

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  pack_size TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  price REAL,
  in_stock INTEGER NOT NULL DEFAULT 1,
  stock_count INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  model3d_url TEXT,
  gallery_urls_json TEXT NOT NULL DEFAULT '[]',
  ingredients TEXT NOT NULL DEFAULT '',
  usage_instructions TEXT NOT NULL DEFAULT '',
  storage_instructions TEXT NOT NULL DEFAULT '',
  precautions TEXT NOT NULL DEFAULT '',
  requires_consultation INTEGER NOT NULL DEFAULT 0,
  lab_tested_heavy_metals INTEGER NOT NULL DEFAULT 1,
  no_preservatives INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0,
  featured_herb_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
CREATE INDEX IF NOT EXISTS idx_products_published_deleted ON products(published, deleted);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL DEFAULT '',
  data_url TEXT,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  chunk_data TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Ayurvedic Education',
  read_time TEXT NOT NULL DEFAULT '4 min read',
  published_date TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  content_json TEXT NOT NULL DEFAULT '[]',
  author TEXT NOT NULL DEFAULT 'Atmiya Ayurveda Editorial',
  image_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug);

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  value REAL NOT NULL,
  min_subtotal REAL NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  scope TEXT NOT NULL DEFAULT 'checkout',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  gender TEXT,
  dob TEXT,
  addresses_json TEXT NOT NULL DEFAULT '[]',
  wishlist_json TEXT NOT NULL DEFAULT '[]',
  password_hash TEXT NOT NULL DEFAULT '',
  password_updated_at TEXT,
  reset_token TEXT,
  reset_expires_at INTEGER,
  auth_provider TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  user_id TEXT,
  customer_json TEXT NOT NULL,
  items_json TEXT NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  coupon_code TEXT,
  shipping_charge REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  cashfree_order_id TEXT,
  cashfree_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'Pending Payment',
  notification_status_json TEXT NOT NULL DEFAULT '{}',
  shiprocket_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders(reference);
CREATE INDEX IF NOT EXISTS idx_orders_cashfree_order_id ON orders(cashfree_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS consultations (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  user_id TEXT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  date_of_birth TEXT,
  consultation_type TEXT NOT NULL DEFAULT '',
  consultation_mode TEXT,
  is_follow_up INTEGER NOT NULL DEFAULT 0,
  doctor_id TEXT,
  doctor_name TEXT,
  preferred_date TEXT NOT NULL DEFAULT '',
  time_slot TEXT,
  fee_amount REAL,
  original_fee_amount REAL,
  coupon_code TEXT,
  discount_amount REAL,
  payment_method TEXT,
  payment_status TEXT,
  cashfree_order_id TEXT,
  cashfree_payment_id TEXT,
  slot_locked_until TEXT,
  notification_delivery TEXT,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_consultations_user_id ON consultations(user_id);
CREATE INDEX IF NOT EXISTS idx_consultations_email ON consultations(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_consultations_reference ON consultations(reference);
CREATE INDEX IF NOT EXISTS idx_consultations_cashfree_order_id ON consultations(cashfree_order_id);
CREATE INDEX IF NOT EXISTS idx_consultations_created_at ON consultations(created_at DESC);

CREATE TABLE IF NOT EXISTS booked_slots (
  id TEXT PRIMARY KEY,
  doctor_id TEXT NOT NULL,
  date TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  locked_until TEXT NOT NULL,
  locked_until_ms INTEGER NOT NULL,
  enquiry_reference TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_booked_slots_locked_until ON booked_slots(locked_until_ms);

CREATE TABLE IF NOT EXISTS assessment_results (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT NOT NULL,
  user_email TEXT,
  assessment_id TEXT NOT NULL,
  assessment_title TEXT NOT NULL,
  scoring_mode TEXT NOT NULL,
  participant_json TEXT NOT NULL,
  summary_text TEXT NOT NULL,
  standard_scores_json TEXT,
  ayurvedic_report_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assessment_results_user_id ON assessment_results(user_id);

CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  permissions_json TEXT NOT NULL DEFAULT '[]',
  password_hash TEXT NOT NULL DEFAULT '',
  password_updated_at TEXT,
  reset_token TEXT,
  reset_expires_at INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_config (
  id TEXT PRIMARY KEY,
  admin_id TEXT,
  admin_password_hash TEXT,
  reset_token TEXT,
  reset_expires_at INTEGER,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preorder_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  target_date TEXT,
  notified INTEGER NOT NULL DEFAULT 0,
  notified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_preorder_subscribers_notified ON preorder_subscribers(notified);
