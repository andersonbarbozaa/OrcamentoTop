-- Migration 0001: Initial schema for OrçamentoTop (Comunicação Visual)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS company_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'VisualPro Comunicação Visual',
  document TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  pdf_terms TEXT DEFAULT 'Validade do orçamento conforme especificado. Prazo de produção inicia após aprovação da arte e confirmação do pagamento.',
  default_validity_days INTEGER NOT NULL DEFAULT 7,
  os_pdf_title TEXT DEFAULT 'ORDEM DE SERVIÇO / PRODUÇÃO',
  os_pdf_show_client_contact INTEGER NOT NULL DEFAULT 1,
  os_pdf_show_previews INTEGER NOT NULL DEFAULT 1,
  os_pdf_footer_notes TEXT DEFAULT 'Conferir medidas, material e acabamentos antes de iniciar a produção.',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  company_name TEXT DEFAULT '',
  document TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'product' -- 'product' | 'service' | 'finish'
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sku TEXT DEFAULT '',
  item_type TEXT NOT NULL DEFAULT 'product', -- 'product' | 'service'
  primary_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  category_ids TEXT NOT NULL DEFAULT '[]', -- JSON array of category IDs
  image_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'inactive'
  cost_price REAL NOT NULL DEFAULT 0,
  sale_price REAL NOT NULL DEFAULT 0,
  markup_percent REAL NOT NULL DEFAULT 0,
  sell_by_measure INTEGER NOT NULL DEFAULT 0,
  is_finish INTEGER NOT NULL DEFAULT 0,
  has_variations INTEGER NOT NULL DEFAULT 0,
  track_stock INTEGER NOT NULL DEFAULT 0,
  stock_qty REAL NOT NULL DEFAULT 0,
  unit_label TEXT NOT NULL DEFAULT 'un',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_variations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color TEXT DEFAULT '',
  thickness TEXT DEFAULT '',
  size TEXT DEFAULT '',
  sku_suffix TEXT DEFAULT '',
  cost_price REAL,
  sale_price REAL,
  stock_qty REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS product_components (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  component_product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty REAL NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  client_name_snapshot TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Rascunho',
  quote_date TEXT NOT NULL,
  valid_until TEXT NOT NULL,
  payment_methods TEXT NOT NULL DEFAULT '[]',
  installments INTEGER NOT NULL DEFAULT 1,
  pass_card_fee INTEGER NOT NULL DEFAULT 0,
  card_fee_percent REAL NOT NULL DEFAULT 0,
  card_fee_amount REAL NOT NULL DEFAULT 0,
  discount_type TEXT NOT NULL DEFAULT 'fixed',
  discount_value REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  shipping_amount REAL NOT NULL DEFAULT 0,
  subtotal_price REAL NOT NULL DEFAULT 0,
  total_price REAL NOT NULL DEFAULT 0,
  total_cost REAL NOT NULL DEFAULT 0,
  total_profit REAL NOT NULL DEFAULT 0,
  profit_margin_percent REAL NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  variation_id INTEGER REFERENCES product_variations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  variation_label TEXT DEFAULT '',
  item_type TEXT NOT NULL DEFAULT 'product',
  sell_by_measure INTEGER NOT NULL DEFAULT 0,
  qty REAL NOT NULL DEFAULT 1,
  width_cm REAL NOT NULL DEFAULT 0,
  height_cm REAL NOT NULL DEFAULT 0,
  area_m2 REAL NOT NULL DEFAULT 0,
  total_area_m2 REAL NOT NULL DEFAULT 0,
  unit_cost REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  finishes_cost REAL NOT NULL DEFAULT 0,
  finishes_price REAL NOT NULL DEFAULT 0,
  total_cost REAL NOT NULL DEFAULT 0,
  total_price REAL NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quote_item_finishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_item_id INTEGER NOT NULL REFERENCES quote_items(id) ON DELETE CASCADE,
  finish_product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  finish_name TEXT NOT NULL,
  qty_per_piece REAL NOT NULL DEFAULT 1,
  total_qty REAL NOT NULL DEFAULT 1,
  unit_cost REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  total_cost REAL NOT NULL DEFAULT 0,
  total_price REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quote_previews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS service_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  os_code TEXT NOT NULL UNIQUE,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  client_name TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Aguardando Arte',
  due_date TEXT DEFAULT '',
  production_notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Vendedor',
  is_master INTEGER NOT NULL DEFAULT 0,
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_is_finish ON products(is_finish);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);
CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON quote_items(quote_id);
CREATE INDEX IF NOT EXISTS idx_service_orders_quote ON service_orders(quote_id);
