import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type {
  Product,
  ProductVariation,
  ProductComponent,
  Quote,
  QuoteItem,
  QuoteItemFinish,
  QuotePreview,
} from '../shared/types';

export interface Env {
  DB: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  ASSETS?: Fetcher;
}

const app = new Hono<{ Bindings: Env }>();

async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`orcamentotop:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

let dbInitialized = false;

async function ensureDatabase(db: D1Database): Promise<void> {
  if (dbInitialized) return;
  try {
    await db.prepare('SELECT 1 FROM quotes LIMIT 1').first();
    // Ensure new OS PDF columns exist on already-created databases
    try {
      await db.prepare('SELECT os_pdf_title FROM company_settings LIMIT 1').first();
    } catch {
      await db.batch([
        db.prepare(`ALTER TABLE company_settings ADD COLUMN os_pdf_title TEXT DEFAULT 'ORDEM DE SERVIÇO / PRODUÇÃO'`),
        db.prepare(`ALTER TABLE company_settings ADD COLUMN os_pdf_show_client_contact INTEGER NOT NULL DEFAULT 1`),
        db.prepare(`ALTER TABLE company_settings ADD COLUMN os_pdf_show_previews INTEGER NOT NULL DEFAULT 1`),
        db.prepare(`ALTER TABLE company_settings ADD COLUMN os_pdf_footer_notes TEXT DEFAULT 'Conferir medidas, material e acabamentos antes de iniciar a produção.'`),
      ]);
    }
    // Ensure users table exists on already-created databases
    try {
      await db.prepare('SELECT 1 FROM users LIMIT 1').first();
    } catch {
      await db.prepare(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        email TEXT DEFAULT '',
        role TEXT NOT NULL DEFAULT 'Vendedor',
        is_master INTEGER NOT NULL DEFAULT 0,
        password_hash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`).run();
      const adminHash = await hashPassword('admin123');
      await db.prepare(
        `INSERT OR IGNORE INTO users (id, name, username, email, role, is_master, password_hash, active)
         VALUES (1, 'Administrador Master', 'admin', 'admin@studiovisual.com.br', 'Administrador', 1, ?, 1)`
      ).bind(adminHash).run();
    }
    dbInitialized = true;
    return;
  } catch {
    // Table does not exist yet — create schema automatically
  }

  const ddl = [
    `CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT 'Studio Visual Comunicação & Impressão',
      document TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      logo_url TEXT DEFAULT '',
      pdf_terms TEXT DEFAULT '1. Validade deste orçamento conforme data indicada.',
      default_validity_days INTEGER NOT NULL DEFAULT 7,
      os_pdf_title TEXT DEFAULT 'ORDEM DE SERVIÇO / PRODUÇÃO',
      os_pdf_show_client_contact INTEGER NOT NULL DEFAULT 1,
      os_pdf_show_previews INTEGER NOT NULL DEFAULT 1,
      os_pdf_footer_notes TEXT DEFAULT 'Conferir medidas, material e acabamentos antes de iniciar a produção.',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS clients (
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
    )`,
    `CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL DEFAULT 'product'
    )`,
    `CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT DEFAULT '',
      item_type TEXT NOT NULL DEFAULT 'product',
      primary_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      category_ids TEXT NOT NULL DEFAULT '[]',
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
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
    )`,
    `CREATE TABLE IF NOT EXISTS product_variations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color TEXT DEFAULT '',
      thickness TEXT DEFAULT '',
      size TEXT DEFAULT '',
      sku_suffix TEXT DEFAULT '',
      cost_price REAL,
      sale_price REAL,
      stock_qty REAL NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS product_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      component_product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      qty REAL NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE IF NOT EXISTS quotes (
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
    )`,
    `CREATE TABLE IF NOT EXISTS quote_items (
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
    )`,
    `CREATE TABLE IF NOT EXISTS quote_item_finishes (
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
    )`,
    `CREATE TABLE IF NOT EXISTS quote_previews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      caption TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS service_orders (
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
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'Vendedor',
      is_master INTEGER NOT NULL DEFAULT 0,
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  ];

  await db.batch(ddl.map((sql) => db.prepare(sql)));

  // Seed initial data if empty
  const adminHash = await hashPassword('admin123');
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO users (id, name, username, email, role, is_master, password_hash, active)
      VALUES (1, 'Administrador Master', 'admin', 'admin@studiovisual.com.br', 'Administrador', 1, ?, 1)`).bind(adminHash),
    db.prepare(`INSERT OR IGNORE INTO company_settings (id, name, document, phone, whatsapp, email, address, default_validity_days)
      VALUES (1, 'Studio Visual Comunicação & Impressão', '12.345.678/0001-99', '(11) 3456-7890', '(11) 98765-4321', 'contato@studiovisual.com.br', 'Av. Paulista, 1000 - São Paulo/SP', 7)`),
    db.prepare(`INSERT OR IGNORE INTO categories (id, name, slug, type) VALUES
      (1, 'Impressão Digital', 'impressao-digital', 'product'),
      (2, 'Adesivos', 'adesivos', 'product'),
      (3, 'Adesivo de Recorte', 'adesivo-de-recorte', 'product'),
      (4, 'Fachadas', 'fachadas', 'product'),
      (5, 'Acrílico', 'acrilico', 'product'),
      (6, 'PDV', 'pdv', 'product'),
      (7, 'Acabamentos', 'acabamentos', 'finish'),
      (8, 'Serviços/Instalação', 'servicos-instalacao', 'service')`),
    db.prepare(`INSERT OR IGNORE INTO clients (id, name, company_name, whatsapp) VALUES
      (1, 'Mariana Silva', 'Café Aroma & Grão', '(11) 99123-4567'),
      (2, 'Carlos Eduardo', 'Academia Força Total', '(11) 99234-5678')`),
    db.prepare(`INSERT OR IGNORE INTO products (id, name, sku, item_type, primary_category_id, category_ids, status, cost_price, sale_price, markup_percent, sell_by_measure, is_finish, has_variations, unit_label) VALUES
      (1, 'Lona Front 440g', 'LONA-440', 'product', 1, '[1]', 'active', 35, 70, 100, 1, 0, 0, 'm²'),
      (2, 'Adesivo Vinil Brilho/Fosco', 'ADV-BF', 'product', 2, '[2,1]', 'active', 28, 65, 132.14, 1, 0, 0, 'm²'),
      (3, 'Adesivo Perfurado', 'ADV-PERF', 'product', 2, '[2,1]', 'active', 32, 75, 134.38, 1, 0, 0, 'm²'),
      (4, 'Adesivo de Recorte', 'ADV-REC', 'product', 3, '[3,2]', 'active', 30, 80, 166.67, 1, 0, 1, 'm²'),
      (5, 'Chapa de Acrílico', 'ACR-CHP', 'product', 5, '[5]', 'active', 180, 380, 111.11, 1, 0, 1, 'm²'),
      (6, 'Ilhós Metálico', 'ACAB-ILHOS', 'product', 7, '[7]', 'active', 0.4, 1.5, 275, 0, 1, 0, 'un'),
      (7, 'Bastão de Madeira com Ponteira', 'ACAB-BASTAO', 'product', 7, '[7]', 'active', 4.5, 12, 166.67, 0, 1, 0, 'un'),
      (8, 'Cordinha de Nylon', 'ACAB-CORDA', 'product', 7, '[7]', 'active', 0.8, 3, 275, 0, 1, 0, 'm'),
      (9, 'Laminação Protetora', 'ACAB-LAM', 'product', 7, '[7]', 'active', 12, 30, 150, 0, 1, 0, 'm²'),
      (10, 'Recorte Eletrônico Especial', 'ACAB-REC', 'product', 7, '[7]', 'active', 5, 18, 260, 0, 1, 0, 'un'),
      (11, 'Fita Dupla Face VHB', 'ACAB-VHB', 'product', 7, '[7]', 'active', 4, 12, 200, 0, 1, 0, 'm'),
      (12, 'Display de Balcão PDV em Acrílico', 'PDV-DISP', 'product', 6, '[6,5]', 'active', 45, 110, 144.44, 0, 0, 0, 'un'),
      (13, 'Placa de Fachada em ACM', 'FAC-ACM', 'product', 4, '[4]', 'active', 240, 560, 133.33, 0, 0, 0, 'un'),
      (14, 'Serviço de Criação de Arte', 'SRV-ARTE', 'service', 8, '[8]', 'active', 40, 120, 200, 0, 0, 0, 'serv'),
      (15, 'Serviço de Aplicação/Instalação', 'SRV-INST', 'service', 8, '[8]', 'active', 80, 220, 175, 0, 0, 0, 'serv')`),
    db.prepare(`INSERT OR IGNORE INTO product_variations (id, product_id, color, thickness, size, sku_suffix, cost_price, sale_price, stock_qty) VALUES
      (1, 4, 'Preto', '', '', 'PRT', 30, 80, 0),
      (2, 4, 'Branco', '', '', 'BRC', 30, 80, 0),
      (3, 4, 'Vermelho', '', '', 'VRM', 32, 85, 0),
      (4, 4, 'Dourado', '', '', 'DRD', 42, 110, 0),
      (5, 5, 'Cristal', '2mm', '', 'CR-2', 160, 340, 0),
      (6, 5, 'Cristal', '3mm', '', 'CR-3', 210, 440, 0),
      (7, 5, 'Cristal', '5mm', '', 'CR-5', 320, 660, 0),
      (8, 5, 'Branco', '3mm', '', 'BR-3', 220, 460, 0),
      (9, 5, 'Preto', '3mm', '', 'PR-3', 220, 460, 0)`),
    db.prepare(`INSERT OR IGNORE INTO product_components (id, parent_product_id, component_product_id, qty) VALUES
      (1, 13, 2, 2.0),
      (2, 13, 15, 1.0)`),
  ]);

  dbInitialized = true;
}

app.use('/api/*', cors());
app.use('/api/*', async (c, next) => {
  if (c.req.path !== '/api/health' && c.env.DB) {
    await ensureDatabase(c.env.DB);
  }
  await next();
});

app.onError((err, c) => {
  console.error('Worker API Error:', err);
  return c.json({ error: err.message || 'Erro interno no servidor' }, 500);
});

// Health check
app.get('/api/health', (c) => {
  return c.json({ ok: true, timestamp: new Date().toISOString() });
});

// ==================== MEDIA UPLOAD (R2 + Base64 Fallback) ====================
app.post('/api/upload', async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body['file'];
    if (!file || !(file instanceof File)) {
      return c.json({ error: 'Arquivo não enviado.' }, 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    if (c.env.MEDIA_BUCKET) {
      try {
        await c.env.MEDIA_BUCKET.put(key, arrayBuffer, {
          httpMetadata: { contentType: file.type || 'image/png' },
        });
        return c.json({ url: `/api/media/${key}`, storage: 'r2' });
      } catch {
        // Fallback to base64 if R2 fails locally
      }
    }

    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);
    const dataUrl = `data:${file.type || 'image/png'};base64,${base64}`;
    return c.json({ url: dataUrl, storage: 'base64' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro no upload';
    return c.json({ error: msg }, 500);
  }
});

app.get('/api/media/*', async (c) => {
  if (!c.env.MEDIA_BUCKET) {
    return c.notFound();
  }
  const key = c.req.path.replace('/api/media/', '');
  const object = await c.env.MEDIA_BUCKET.get(key);
  if (!object) return c.notFound();
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  return new Response(object.body, { headers });
});

// ==================== COMPANY SETTINGS ====================
app.get('/api/company', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM company_settings WHERE id = 1').first();
  if (!row) {
    return c.json({
      id: 1,
      name: 'Studio Visual Comunicação',
      document: '',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      logo_url: '',
      pdf_terms: '',
      default_validity_days: 7,
      os_pdf_title: 'ORDEM DE SERVIÇO / PRODUÇÃO',
      os_pdf_show_client_contact: true,
      os_pdf_show_previews: true,
      os_pdf_footer_notes: 'Conferir medidas, material e acabamentos antes de iniciar a produção.',
    });
  }
  return c.json({
    ...row,
    os_pdf_show_client_contact: Boolean(row.os_pdf_show_client_contact ?? 1),
    os_pdf_show_previews: Boolean(row.os_pdf_show_previews ?? 1),
  });
});

app.put('/api/company', async (c) => {
  const data = await c.req.json();
  await c.env.DB.prepare(
    `INSERT INTO company_settings (
       id, name, document, phone, whatsapp, email, address, logo_url, pdf_terms, default_validity_days,
       os_pdf_title, os_pdf_show_client_contact, os_pdf_show_previews, os_pdf_footer_notes, updated_at
     )
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       document = excluded.document,
       phone = excluded.phone,
       whatsapp = excluded.whatsapp,
       email = excluded.email,
       address = excluded.address,
       logo_url = excluded.logo_url,
       pdf_terms = excluded.pdf_terms,
       default_validity_days = excluded.default_validity_days,
       os_pdf_title = excluded.os_pdf_title,
       os_pdf_show_client_contact = excluded.os_pdf_show_client_contact,
       os_pdf_show_previews = excluded.os_pdf_show_previews,
       os_pdf_footer_notes = excluded.os_pdf_footer_notes,
       updated_at = datetime('now')`
  )
    .bind(
      data.name || 'Minha Empresa',
      data.document || '',
      data.phone || '',
      data.whatsapp || '',
      data.email || '',
      data.address || '',
      data.logo_url || '',
      data.pdf_terms || '',
      Number(data.default_validity_days || 7),
      data.os_pdf_title || 'ORDEM DE SERVIÇO / PRODUÇÃO',
      data.os_pdf_show_client_contact === false ? 0 : 1,
      data.os_pdf_show_previews === false ? 0 : 1,
      data.os_pdf_footer_notes || ''
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM company_settings WHERE id = 1').first();
  return c.json({
    ...updated,
    os_pdf_show_client_contact: Boolean(updated?.os_pdf_show_client_contact ?? 1),
    os_pdf_show_previews: Boolean(updated?.os_pdf_show_previews ?? 1),
  });
});

// ==================== CLIENTS ====================
app.get('/api/clients', async (c) => {
  const q = c.req.query('q')?.trim() || '';
  let stmt;
  if (q) {
    const like = `%${q}%`;
    stmt = c.env.DB.prepare(
      `SELECT * FROM clients WHERE name LIKE ? OR company_name LIKE ? OR document LIKE ? OR whatsapp LIKE ? ORDER BY name ASC`
    ).bind(like, like, like, like);
  } else {
    stmt = c.env.DB.prepare('SELECT * FROM clients ORDER BY name ASC');
  }
  const { results } = await stmt.all();
  return c.json(results);
});

app.post('/api/clients', async (c) => {
  const data = await c.req.json();
  if (!data.name?.trim()) return c.json({ error: 'Nome do cliente é obrigatório.' }, 400);
  const res = await c.env.DB.prepare(
    `INSERT INTO clients (name, company_name, document, phone, whatsapp, email, address, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
  )
    .bind(
      data.name.trim(),
      data.company_name || '',
      data.document || '',
      data.phone || '',
      data.whatsapp || '',
      data.email || '',
      data.address || '',
      data.notes || ''
    )
    .first();
  return c.json(res, 201);
});

app.put('/api/clients/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const data = await c.req.json();
  if (!data.name?.trim()) return c.json({ error: 'Nome do cliente é obrigatório.' }, 400);
  const res = await c.env.DB.prepare(
    `UPDATE clients SET name = ?, company_name = ?, document = ?, phone = ?, whatsapp = ?, email = ?, address = ?, notes = ?
     WHERE id = ? RETURNING *`
  )
    .bind(
      data.name.trim(),
      data.company_name || '',
      data.document || '',
      data.phone || '',
      data.whatsapp || '',
      data.email || '',
      data.address || '',
      data.notes || '',
      id
    )
    .first();
  if (!res) return c.json({ error: 'Cliente não encontrado.' }, 404);
  return c.json(res);
});

app.delete('/api/clients/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM clients WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ==================== CATEGORIES ====================
app.get('/api/categories', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM categories ORDER BY name ASC').all();
  return c.json(results);
});

app.post('/api/categories', async (c) => {
  const data = await c.req.json();
  if (!data.name?.trim()) return c.json({ error: 'Nome da categoria é obrigatório.' }, 400);
  const slug = data.name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const res = await c.env.DB.prepare(
    `INSERT INTO categories (name, slug, type) VALUES (?, ?, ?) RETURNING *`
  )
    .bind(data.name.trim(), slug, data.type || 'product')
    .first();
  return c.json(res, 201);
});

// ==================== PRODUCTS ====================
function mapProductRow(row: Record<string, unknown>, categoriesMap: Map<number, string>): Product {
  let catIds: number[] = [];
  try {
    catIds = JSON.parse((row.category_ids as string) || '[]');
  } catch {
    catIds = [];
  }
  const primaryId = row.primary_category_id ? Number(row.primary_category_id) : null;
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    sku: String(row.sku || ''),
    item_type: (row.item_type as 'product' | 'service') || 'product',
    primary_category_id: primaryId,
    primary_category_name: primaryId ? categoriesMap.get(primaryId) || '' : '',
    category_ids: catIds,
    image_url: String(row.image_url || ''),
    status: (row.status as 'active' | 'inactive') || 'active',
    cost_price: Number(row.cost_price || 0),
    sale_price: Number(row.sale_price || 0),
    markup_percent: Number(row.markup_percent || 0),
    sell_by_measure: Boolean(row.sell_by_measure),
    is_finish: Boolean(row.is_finish),
    has_variations: Boolean(row.has_variations),
    track_stock: Boolean(row.track_stock),
    stock_qty: Number(row.stock_qty || 0),
    unit_label: String(row.unit_label || 'un'),
    notes: String(row.notes || ''),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

async function hydrateProducts(db: D1Database, rows: Record<string, unknown>[]): Promise<Product[]> {
  const { results: catRows } = await db.prepare('SELECT id, name FROM categories').all();
  const catMap = new Map<number, string>(catRows.map((r) => [Number(r.id), String(r.name)]));

  const { results: varRows } = await db.prepare('SELECT * FROM product_variations ORDER BY id ASC').all();
  const varMap = new Map<number, ProductVariation[]>();
  for (const v of varRows) {
    const pid = Number(v.product_id);
    const list = varMap.get(pid) || [];
    list.push({
      id: Number(v.id),
      product_id: pid,
      color: String(v.color || ''),
      thickness: String(v.thickness || ''),
      size: String(v.size || ''),
      sku_suffix: String(v.sku_suffix || ''),
      cost_price: v.cost_price !== null ? Number(v.cost_price) : null,
      sale_price: v.sale_price !== null ? Number(v.sale_price) : null,
      stock_qty: Number(v.stock_qty || 0),
    });
    varMap.set(pid, list);
  }

  const { results: compRows } = await db
    .prepare(
      `SELECT pc.*, p.name as component_name, p.cost_price as component_cost_price,
              p.sale_price as component_sale_price, p.unit_label as component_unit_label
       FROM product_components pc
       JOIN products p ON p.id = pc.component_product_id
       ORDER BY pc.id ASC`
    )
    .all();
  const compMap = new Map<number, ProductComponent[]>();
  for (const c of compRows) {
    const pid = Number(c.parent_product_id);
    const list = compMap.get(pid) || [];
    list.push({
      id: Number(c.id),
      parent_product_id: pid,
      component_product_id: Number(c.component_product_id),
      component_name: String(c.component_name || ''),
      component_cost_price: Number(c.component_cost_price || 0),
      component_sale_price: Number(c.component_sale_price || 0),
      component_unit_label: String(c.component_unit_label || 'un'),
      qty: Number(c.qty || 1),
    });
    compMap.set(pid, list);
  }

  return rows.map((row) => {
    const prod = mapProductRow(row, catMap);
    prod.variations = varMap.get(prod.id) || [];
    prod.components = compMap.get(prod.id) || [];
    return prod;
  });
}

app.get('/api/products', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM products ORDER BY name ASC').all();
  const products = await hydrateProducts(c.env.DB, results);
  return c.json(products);
});

app.post('/api/products', async (c) => {
  const data = await c.req.json();
  if (!data.name?.trim()) return c.json({ error: 'Nome do produto é obrigatório.' }, 400);

  const res = await c.env.DB.prepare(
    `INSERT INTO products (
       name, sku, item_type, primary_category_id, category_ids, image_url, status,
       cost_price, sale_price, markup_percent, sell_by_measure, is_finish,
       has_variations, track_stock, stock_qty, unit_label, notes
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
  )
    .bind(
      data.name.trim(),
      data.sku || '',
      data.item_type || 'product',
      data.primary_category_id || null,
      JSON.stringify(Array.isArray(data.category_ids) ? data.category_ids : []),
      data.image_url || '',
      data.status || 'active',
      Number(data.cost_price || 0),
      Number(data.sale_price || 0),
      Number(data.markup_percent || 0),
      data.sell_by_measure ? 1 : 0,
      data.is_finish ? 1 : 0,
      data.has_variations ? 1 : 0,
      data.track_stock ? 1 : 0,
      Number(data.stock_qty || 0),
      data.unit_label || (data.sell_by_measure ? 'm²' : 'un'),
      data.notes || ''
    )
    .first();

  const productId = Number(res!.id);

  if (Array.isArray(data.variations) && data.has_variations) {
    for (const v of data.variations) {
      await c.env.DB.prepare(
        `INSERT INTO product_variations (product_id, color, thickness, size, sku_suffix, cost_price, sale_price, stock_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          productId,
          v.color || '',
          v.thickness || '',
          v.size || '',
          v.sku_suffix || '',
          v.cost_price !== null && v.cost_price !== '' ? Number(v.cost_price) : null,
          v.sale_price !== null && v.sale_price !== '' ? Number(v.sale_price) : null,
          Number(v.stock_qty || 0)
        )
        .run();
    }
  }

  if (Array.isArray(data.components)) {
    for (const comp of data.components) {
      if (comp.component_product_id) {
        await c.env.DB.prepare(
          `INSERT INTO product_components (parent_product_id, component_product_id, qty) VALUES (?, ?, ?)`
        )
          .bind(productId, Number(comp.component_product_id), Number(comp.qty || 1))
          .run();
      }
    }
  }

  const hydrated = await hydrateProducts(c.env.DB, [res!]);
  return c.json(hydrated[0], 201);
});

app.put('/api/products/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const data = await c.req.json();
  if (!data.name?.trim()) return c.json({ error: 'Nome do produto é obrigatório.' }, 400);

  const res = await c.env.DB.prepare(
    `UPDATE products SET
       name = ?, sku = ?, item_type = ?, primary_category_id = ?, category_ids = ?,
       image_url = ?, status = ?, cost_price = ?, sale_price = ?, markup_percent = ?,
       sell_by_measure = ?, is_finish = ?, has_variations = ?, track_stock = ?,
       stock_qty = ?, unit_label = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ? RETURNING *`
  )
    .bind(
      data.name.trim(),
      data.sku || '',
      data.item_type || 'product',
      data.primary_category_id || null,
      JSON.stringify(Array.isArray(data.category_ids) ? data.category_ids : []),
      data.image_url || '',
      data.status || 'active',
      Number(data.cost_price || 0),
      Number(data.sale_price || 0),
      Number(data.markup_percent || 0),
      data.sell_by_measure ? 1 : 0,
      data.is_finish ? 1 : 0,
      data.has_variations ? 1 : 0,
      data.track_stock ? 1 : 0,
      Number(data.stock_qty || 0),
      data.unit_label || (data.sell_by_measure ? 'm²' : 'un'),
      data.notes || '',
      id
    )
    .first();

  if (!res) return c.json({ error: 'Produto não encontrado.' }, 404);

  await c.env.DB.prepare('DELETE FROM product_variations WHERE product_id = ?').bind(id).run();
  if (Array.isArray(data.variations) && data.has_variations) {
    for (const v of data.variations) {
      await c.env.DB.prepare(
        `INSERT INTO product_variations (product_id, color, thickness, size, sku_suffix, cost_price, sale_price, stock_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          v.color || '',
          v.thickness || '',
          v.size || '',
          v.sku_suffix || '',
          v.cost_price !== null && v.cost_price !== '' ? Number(v.cost_price) : null,
          v.sale_price !== null && v.sale_price !== '' ? Number(v.sale_price) : null,
          Number(v.stock_qty || 0)
        )
        .run();
    }
  }

  await c.env.DB.prepare('DELETE FROM product_components WHERE parent_product_id = ?').bind(id).run();
  if (Array.isArray(data.components)) {
    for (const comp of data.components) {
      if (comp.component_product_id && Number(comp.component_product_id) !== id) {
        await c.env.DB.prepare(
          `INSERT INTO product_components (parent_product_id, component_product_id, qty) VALUES (?, ?, ?)`
        )
          .bind(id, Number(comp.component_product_id), Number(comp.qty || 1))
          .run();
      }
    }
  }

  const hydrated = await hydrateProducts(c.env.DB, [res]);
  return c.json(hydrated[0]);
});

app.delete('/api/products/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ==================== QUOTES ====================
async function hydrateQuote(db: D1Database, row: Record<string, unknown>): Promise<Quote> {
  const quoteId = Number(row.id);

  let client = null;
  if (row.client_id) {
    client = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(Number(row.client_id)).first();
  }

  const { results: itemRows } = await db
    .prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY sort_order ASC, id ASC')
    .bind(quoteId)
    .all();

  const items: QuoteItem[] = [];
  for (const ir of itemRows) {
    const itemId = Number(ir.id);
    const { results: finishRows } = await db
      .prepare('SELECT * FROM quote_item_finishes WHERE quote_item_id = ? ORDER BY id ASC')
      .bind(itemId)
      .all();

    const finishes: QuoteItemFinish[] = finishRows.map((fr) => ({
      id: Number(fr.id),
      quote_item_id: itemId,
      finish_product_id: fr.finish_product_id ? Number(fr.finish_product_id) : null,
      finish_name: String(fr.finish_name || ''),
      qty_per_piece: Number(fr.qty_per_piece || 1),
      total_qty: Number(fr.total_qty || 1),
      unit_cost: Number(fr.unit_cost || 0),
      unit_price: Number(fr.unit_price || 0),
      total_cost: Number(fr.total_cost || 0),
      total_price: Number(fr.total_price || 0),
    }));

    items.push({
      id: itemId,
      quote_id: quoteId,
      product_id: ir.product_id ? Number(ir.product_id) : null,
      variation_id: ir.variation_id ? Number(ir.variation_id) : null,
      name: String(ir.name || ''),
      variation_label: String(ir.variation_label || ''),
      item_type: (ir.item_type as 'product' | 'service') || 'product',
      sell_by_measure: Boolean(ir.sell_by_measure),
      qty: Number(ir.qty || 1),
      width_cm: Number(ir.width_cm || 0),
      height_cm: Number(ir.height_cm || 0),
      area_m2: Number(ir.area_m2 || 0),
      total_area_m2: Number(ir.total_area_m2 || 0),
      unit_cost: Number(ir.unit_cost || 0),
      unit_price: Number(ir.unit_price || 0),
      finishes_cost: Number(ir.finishes_cost || 0),
      finishes_price: Number(ir.finishes_price || 0),
      total_cost: Number(ir.total_cost || 0),
      total_price: Number(ir.total_price || 0),
      finishes,
    });
  }

  const { results: previewRows } = await db
    .prepare('SELECT * FROM quote_previews WHERE quote_id = ? ORDER BY sort_order ASC, id ASC')
    .bind(quoteId)
    .all();

  const previews: QuotePreview[] = previewRows.map((pr) => ({
    id: Number(pr.id),
    quote_id: quoteId,
    image_url: String(pr.image_url || ''),
    caption: String(pr.caption || ''),
  }));

  let paymentMethods = [];
  try {
    paymentMethods = JSON.parse((row.payment_methods as string) || '[]');
  } catch {
    paymentMethods = [];
  }

  return {
    id: quoteId,
    code: String(row.code || ''),
    client_id: row.client_id ? Number(row.client_id) : null,
    client_name_snapshot: String(row.client_name_snapshot || ''),
    client: client as Quote['client'],
    status: (row.status as Quote['status']) || 'Rascunho',
    quote_date: String(row.quote_date || ''),
    valid_until: String(row.valid_until || ''),
    payment_methods: paymentMethods,
    installments: Number(row.installments || 1),
    pass_card_fee: Boolean(row.pass_card_fee),
    card_fee_percent: Number(row.card_fee_percent || 0),
    card_fee_amount: Number(row.card_fee_amount || 0),
    discount_type: (row.discount_type as 'fixed' | 'percent') || 'fixed',
    discount_value: Number(row.discount_value || 0),
    discount_amount: Number(row.discount_amount || 0),
    shipping_amount: Number(row.shipping_amount || 0),
    subtotal_price: Number(row.subtotal_price || 0),
    total_price: Number(row.total_price || 0),
    total_cost: Number(row.total_cost || 0),
    total_profit: Number(row.total_profit || 0),
    profit_margin_percent: Number(row.profit_margin_percent || 0),
    notes: String(row.notes || ''),
    items,
    previews,
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

app.get('/api/quotes', async (c) => {
  const status = c.req.query('status') || '';
  const q = c.req.query('q')?.trim() || '';

  let sql = 'SELECT * FROM quotes WHERE 1=1';
  const bindings: unknown[] = [];

  if (status && status !== 'Todos') {
    sql += ' AND status = ?';
    bindings.push(status);
  }
  if (q) {
    sql += ' AND (code LIKE ? OR client_name_snapshot LIKE ?)';
    bindings.push(`%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY id DESC';

  const { results } = await c.env.DB.prepare(sql).bind(...bindings).all();
  const quotes = results.map((r) => ({
    ...r,
    pass_card_fee: Boolean(r.pass_card_fee),
    payment_methods: (() => {
      try {
        return JSON.parse(String(r.payment_methods || '[]'));
      } catch {
        return [];
      }
    })(),
  }));
  return c.json(quotes);
});

app.get('/api/quotes/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT * FROM quotes WHERE id = ?').bind(id).first();
  if (!row) return c.json({ error: 'Orçamento não encontrado.' }, 404);
  const quote = await hydrateQuote(c.env.DB, row);
  return c.json(quote);
});

async function saveQuoteItemsAndPreviews(
  db: D1Database,
  quoteId: number,
  items: QuoteItem[],
  previews: QuotePreview[]
) {
  await db.prepare('DELETE FROM quote_items WHERE quote_id = ?').bind(quoteId).run();
  await db.prepare('DELETE FROM quote_previews WHERE quote_id = ?').bind(quoteId).run();

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const insertedItem = await db
      .prepare(
        `INSERT INTO quote_items (
          quote_id, product_id, variation_id, name, variation_label, item_type,
          sell_by_measure, qty, width_cm, height_cm, area_m2, total_area_m2,
          unit_cost, unit_price, finishes_cost, finishes_price, total_cost, total_price, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
      )
      .bind(
        quoteId,
        item.product_id || null,
        item.variation_id || null,
        item.name,
        item.variation_label || '',
        item.item_type || 'product',
        item.sell_by_measure ? 1 : 0,
        Number(item.qty || 1),
        Number(item.width_cm || 0),
        Number(item.height_cm || 0),
        Number(item.area_m2 || 0),
        Number(item.total_area_m2 || 0),
        Number(item.unit_cost || 0),
        Number(item.unit_price || 0),
        Number(item.finishes_cost || 0),
        Number(item.finishes_price || 0),
        Number(item.total_cost || 0),
        Number(item.total_price || 0),
        idx
      )
      .first();

    const quoteItemId = Number(insertedItem!.id);
    if (Array.isArray(item.finishes)) {
      for (const fin of item.finishes) {
        await db
          .prepare(
            `INSERT INTO quote_item_finishes (
              quote_item_id, finish_product_id, finish_name, qty_per_piece,
              total_qty, unit_cost, unit_price, total_cost, total_price
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            quoteItemId,
            fin.finish_product_id || null,
            fin.finish_name,
            Number(fin.qty_per_piece || 1),
            Number(fin.total_qty || 1),
            Number(fin.unit_cost || 0),
            Number(fin.unit_price || 0),
            Number(fin.total_cost || 0),
            Number(fin.total_price || 0)
          )
          .run();
      }
    }
  }

  for (let idx = 0; idx < previews.length; idx++) {
    const p = previews[idx];
    if (p.image_url) {
      await db
        .prepare(
          `INSERT INTO quote_previews (quote_id, image_url, caption, sort_order) VALUES (?, ?, ?, ?)`
        )
        .bind(quoteId, p.image_url, p.caption || '', idx)
        .run();
    }
  }
}

app.post('/api/quotes', async (c) => {
  const data = await c.req.json();
  const lastRow = await c.env.DB.prepare('SELECT id FROM quotes ORDER BY id DESC LIMIT 1').first();
  const nextSeq = lastRow ? Number(lastRow.id) + 1 : 1;
  const code = `ORC-${String(nextSeq).padStart(5, '0')}`;

  const res = await c.env.DB.prepare(
    `INSERT INTO quotes (
      code, client_id, client_name_snapshot, status, quote_date, valid_until,
      payment_methods, installments, pass_card_fee, card_fee_percent, card_fee_amount,
      discount_type, discount_value, discount_amount, shipping_amount,
      subtotal_price, total_price, total_cost, total_profit, profit_margin_percent, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
  )
    .bind(
      code,
      data.client_id || null,
      data.client_name_snapshot || 'Cliente Avulso',
      data.status || 'Rascunho',
      data.quote_date || new Date().toISOString().slice(0, 10),
      data.valid_until || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      JSON.stringify(Array.isArray(data.payment_methods) ? data.payment_methods : []),
      Number(data.installments || 1),
      data.pass_card_fee ? 1 : 0,
      Number(data.card_fee_percent || 0),
      Number(data.card_fee_amount || 0),
      data.discount_type || 'fixed',
      Number(data.discount_value || 0),
      Number(data.discount_amount || 0),
      Number(data.shipping_amount || 0),
      Number(data.subtotal_price || 0),
      Number(data.total_price || 0),
      Number(data.total_cost || 0),
      Number(data.total_profit || 0),
      Number(data.profit_margin_percent || 0),
      data.notes || ''
    )
    .first();

  const quoteId = Number(res!.id);
  await saveQuoteItemsAndPreviews(c.env.DB, quoteId, data.items || [], data.previews || []);

  const hydrated = await hydrateQuote(c.env.DB, res!);
  return c.json(hydrated, 201);
});

app.put('/api/quotes/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const data = await c.req.json();

  const res = await c.env.DB.prepare(
    `UPDATE quotes SET
      client_id = ?, client_name_snapshot = ?, status = ?, quote_date = ?, valid_until = ?,
      payment_methods = ?, installments = ?, pass_card_fee = ?, card_fee_percent = ?, card_fee_amount = ?,
      discount_type = ?, discount_value = ?, discount_amount = ?, shipping_amount = ?,
      subtotal_price = ?, total_price = ?, total_cost = ?, total_profit = ?, profit_margin_percent = ?,
      notes = ?, updated_at = datetime('now')
     WHERE id = ? RETURNING *`
  )
    .bind(
      data.client_id || null,
      data.client_name_snapshot || 'Cliente Avulso',
      data.status || 'Rascunho',
      data.quote_date,
      data.valid_until,
      JSON.stringify(Array.isArray(data.payment_methods) ? data.payment_methods : []),
      Number(data.installments || 1),
      data.pass_card_fee ? 1 : 0,
      Number(data.card_fee_percent || 0),
      Number(data.card_fee_amount || 0),
      data.discount_type || 'fixed',
      Number(data.discount_value || 0),
      Number(data.discount_amount || 0),
      Number(data.shipping_amount || 0),
      Number(data.subtotal_price || 0),
      Number(data.total_price || 0),
      Number(data.total_cost || 0),
      Number(data.total_profit || 0),
      Number(data.profit_margin_percent || 0),
      data.notes || '',
      id
    )
    .first();

  if (!res) return c.json({ error: 'Orçamento não encontrado.' }, 404);
  await saveQuoteItemsAndPreviews(c.env.DB, id, data.items || [], data.previews || []);
  const hydrated = await hydrateQuote(c.env.DB, res);
  return c.json(hydrated);
});

app.patch('/api/quotes/:id/status', async (c) => {
  const id = Number(c.req.param('id'));
  const { status } = await c.req.json();
  const res = await c.env.DB.prepare(
    `UPDATE quotes SET status = ?, updated_at = datetime('now') WHERE id = ? RETURNING *`
  )
    .bind(status, id)
    .first();
  if (!res) return c.json({ error: 'Orçamento não encontrado.' }, 404);
  return c.json(res);
});

app.delete('/api/quotes/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('DELETE FROM quotes WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ==================== SERVICE ORDERS (OS - NO FINANCIAL VALUES FOR PRODUCTION) ====================
app.get('/api/service-orders', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT so.*, q.code as quote_code, q.notes as quote_notes
     FROM service_orders so
     JOIN quotes q ON q.id = so.quote_id
     ORDER BY so.id DESC`
  ).all();

  const orders = [];
  for (const row of results) {
    const quoteId = Number(row.quote_id);
    const { results: itemRows } = await c.env.DB.prepare(
      `SELECT id, quote_id, product_id, variation_id, name, variation_label, item_type,
              sell_by_measure, qty, width_cm, height_cm, area_m2, total_area_m2, sort_order
       FROM quote_items WHERE quote_id = ? ORDER BY sort_order ASC, id ASC`
    )
      .bind(quoteId)
      .all();

    const items = [];
    for (const ir of itemRows) {
      const { results: finishRows } = await c.env.DB.prepare(
        `SELECT id, quote_item_id, finish_product_id, finish_name, qty_per_piece, total_qty
         FROM quote_item_finishes WHERE quote_item_id = ? ORDER BY id ASC`
      )
        .bind(Number(ir.id))
        .all();
      items.push({
        ...ir,
        sell_by_measure: Boolean(ir.sell_by_measure),
        finishes: finishRows,
      });
    }

    const { results: previewRows } = await c.env.DB.prepare(
      `SELECT id, quote_id, image_url, caption FROM quote_previews WHERE quote_id = ? ORDER BY sort_order ASC, id ASC`
    )
      .bind(quoteId)
      .all();

    orders.push({
      ...row,
      items,
      previews: previewRows,
    });
  }

  return c.json(orders);
});

app.post('/api/service-orders', async (c) => {
  const { quote_id, due_date, production_notes } = await c.req.json();
  const quote = await c.env.DB.prepare('SELECT * FROM quotes WHERE id = ?').bind(Number(quote_id)).first();
  if (!quote) return c.json({ error: 'Orçamento não encontrado.' }, 404);

  const existing = await c.env.DB.prepare('SELECT * FROM service_orders WHERE quote_id = ?')
    .bind(Number(quote_id))
    .first();
  if (existing) {
    return c.json(existing);
  }

  const lastOs = await c.env.DB.prepare('SELECT id FROM service_orders ORDER BY id DESC LIMIT 1').first();
  const nextSeq = lastOs ? Number(lastOs.id) + 1 : 1;
  const osCode = `OS-${String(nextSeq).padStart(5, '0')}`;

  const created = await c.env.DB.prepare(
    `INSERT INTO service_orders (os_code, quote_id, client_id, client_name, status, due_date, production_notes)
     VALUES (?, ?, ?, ?, 'Aguardando Arte', ?, ?) RETURNING *`
  )
    .bind(
      osCode,
      Number(quote_id),
      quote.client_id || null,
      quote.client_name_snapshot || 'Cliente Avulso',
      due_date || '',
      production_notes || quote.notes || ''
    )
    .first();

  await c.env.DB.prepare(`UPDATE quotes SET status = 'Em Produção', updated_at = datetime('now') WHERE id = ?`)
    .bind(Number(quote_id))
    .run();

  return c.json(created, 201);
});

app.patch('/api/service-orders/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const data = await c.req.json();
  const res = await c.env.DB.prepare(
    `UPDATE service_orders SET
      status = COALESCE(?, status),
      due_date = COALESCE(?, due_date),
      production_notes = COALESCE(?, production_notes),
      updated_at = datetime('now')
     WHERE id = ? RETURNING *`
  )
    .bind(data.status ?? null, data.due_date ?? null, data.production_notes ?? null, id)
    .first();
  if (!res) return c.json({ error: 'Ordem de Serviço não encontrada.' }, 404);
  return c.json(res);
});

// ==================== AUTH & USERS ====================
app.post('/api/auth/login', async (c) => {
  const { username, password } = await c.req.json();
  if (!username?.trim() || !password) {
    return c.json({ error: 'Informe usuário e senha.' }, 400);
  }
  const userRow = await c.env.DB.prepare(
    'SELECT * FROM users WHERE LOWER(username) = LOWER(?)'
  )
    .bind(username.trim())
    .first();

  if (!userRow || !userRow.active) {
    return c.json({ error: 'Usuário ou senha inválidos.' }, 401);
  }

  const expectedHash = await hashPassword(password);
  if (userRow.password_hash !== expectedHash) {
    return c.json({ error: 'Usuário ou senha inválidos.' }, 401);
  }

  return c.json({
    user: {
      id: Number(userRow.id),
      name: String(userRow.name),
      username: String(userRow.username),
      email: String(userRow.email || ''),
      role: String(userRow.role || 'Vendedor'),
      is_master: Boolean(userRow.is_master),
      active: Boolean(userRow.active),
    },
  });
});

app.get('/api/users', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, username, email, role, is_master, active, created_at FROM users ORDER BY is_master DESC, name ASC'
  ).all();
  return c.json(
    results.map((u) => ({
      ...u,
      is_master: Boolean(u.is_master),
      active: Boolean(u.active),
    }))
  );
});

app.post('/api/users', async (c) => {
  const data = await c.req.json();
  if (!data.name?.trim() || !data.username?.trim() || !data.password) {
    return c.json({ error: 'Nome, login e senha são obrigatórios.' }, 400);
  }
  const passwordHash = await hashPassword(data.password);
  const res = await c.env.DB.prepare(
    `INSERT INTO users (name, username, email, role, is_master, password_hash, active)
     VALUES (?, ?, ?, ?, 0, ?, ?)
     RETURNING id, name, username, email, role, is_master, active, created_at`
  )
    .bind(
      data.name.trim(),
      data.username.trim().toLowerCase(),
      data.email || '',
      data.role || 'Vendedor',
      passwordHash,
      data.active === false ? 0 : 1
    )
    .first();

  return c.json(
    {
      ...res,
      is_master: Boolean(res?.is_master),
      active: Boolean(res?.active),
    },
    201
  );
});

app.put('/api/users/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const data = await c.req.json();
  if (!data.name?.trim() || !data.username?.trim()) {
    return c.json({ error: 'Nome e login são obrigatórios.' }, 400);
  }
  const res = await c.env.DB.prepare(
    `UPDATE users SET name = ?, username = ?, email = ?, role = ?, active = ?
     WHERE id = ?
     RETURNING id, name, username, email, role, is_master, active, created_at`
  )
    .bind(
      data.name.trim(),
      data.username.trim().toLowerCase(),
      data.email || '',
      data.role || 'Vendedor',
      data.active === false ? 0 : 1,
      id
    )
    .first();
  if (!res) return c.json({ error: 'Usuário não encontrado.' }, 404);
  return c.json({
    ...res,
    is_master: Boolean(res.is_master),
    active: Boolean(res.active),
  });
});

app.patch('/api/users/:id/password', async (c) => {
  const id = Number(c.req.param('id'));
  const { password } = await c.req.json();
  if (!password || String(password).length < 4) {
    return c.json({ error: 'A nova senha deve ter pelo menos 4 caracteres.' }, 400);
  }
  const passwordHash = await hashPassword(String(password));
  const res = await c.env.DB.prepare(
    'UPDATE users SET password_hash = ? WHERE id = ? RETURNING id'
  )
    .bind(passwordHash, id)
    .first();
  if (!res) return c.json({ error: 'Usuário não encontrado.' }, 404);
  return c.json({ ok: true });
});

app.delete('/api/users/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const user = await c.env.DB.prepare('SELECT is_master FROM users WHERE id = ?').bind(id).first();
  if (!user) return c.json({ error: 'Usuário não encontrado.' }, 404);
  if (user.is_master) {
    return c.json({ error: 'O usuário Admin Master não pode ser excluído.' }, 400);
  }
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ==================== DASHBOARD ====================
app.get('/api/dashboard', async (c) => {
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const { results: allQuotes } = await c.env.DB.prepare(
    'SELECT * FROM quotes ORDER BY id DESC'
  ).all();

  const monthQuotes = allQuotes.filter((q) => String(q.quote_date || '').startsWith(currentMonth));
  const openCountThisMonth = monthQuotes.filter(
    (q) => q.status === 'Rascunho' || q.status === 'Enviado'
  ).length;
  const closedCountThisMonth = monthQuotes.filter(
    (q) => q.status === 'Aprovado' || q.status === 'Em Produção'
  ).length;

  const openQuotes = allQuotes.filter((q) => q.status === 'Rascunho' || q.status === 'Enviado');
  const approvedQuotes = allQuotes.filter(
    (q) => q.status === 'Aprovado' || q.status === 'Em Produção'
  );

  const paidRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(q.total_price), 0) as paid_total
     FROM service_orders so
     JOIN quotes q ON q.id = so.quote_id
     WHERE so.status = 'Entregue'`
  ).first();

  const openValue = openQuotes.reduce((acc, q) => acc + Number(q.total_price || 0), 0);
  const approvedValue = approvedQuotes.reduce((acc, q) => acc + Number(q.total_price || 0), 0);
  const paidDeliveredValue = Number(paidRow?.paid_total || 0);
  const estimatedProfit = approvedQuotes.reduce((acc, q) => acc + Number(q.total_profit || 0), 0);
  const conversionRate =
    allQuotes.length > 0 ? (approvedQuotes.length / allQuotes.length) * 100 : 0;

  return c.json({
    quotesThisMonth: monthQuotes.length,
    openCountThisMonth,
    closedCountThisMonth,
    openValue,
    approvedValue,
    paidDeliveredValue,
    conversionRate,
    estimatedProfit,
    recentQuotes: allQuotes.slice(0, 15),
  });
});

// Fallback to static assets in production
app.all('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.notFound();
});

export default app;
