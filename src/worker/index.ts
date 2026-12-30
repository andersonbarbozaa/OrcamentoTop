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

app.use('/api/*', cors());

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
  return c.json(
    row || {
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
    }
  );
});

app.put('/api/company', async (c) => {
  const data = await c.req.json();
  await c.env.DB.prepare(
    `INSERT INTO company_settings (id, name, document, phone, whatsapp, email, address, logo_url, pdf_terms, default_validity_days, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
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
      Number(data.default_validity_days || 7)
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM company_settings WHERE id = 1').first();
  return c.json(updated);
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

// ==================== DASHBOARD ====================
app.get('/api/dashboard', async (c) => {
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const { results: allQuotes } = await c.env.DB.prepare(
    'SELECT * FROM quotes ORDER BY id DESC'
  ).all();

  const monthQuotes = allQuotes.filter((q) => String(q.quote_date || '').startsWith(currentMonth));
  const openQuotes = allQuotes.filter((q) => q.status === 'Rascunho' || q.status === 'Enviado');
  const approvedQuotes = allQuotes.filter(
    (q) => q.status === 'Aprovado' || q.status === 'Em Produção'
  );

  const openValue = openQuotes.reduce((acc, q) => acc + Number(q.total_price || 0), 0);
  const approvedValue = approvedQuotes.reduce((acc, q) => acc + Number(q.total_price || 0), 0);
  const estimatedProfit = approvedQuotes.reduce((acc, q) => acc + Number(q.total_profit || 0), 0);
  const conversionRate =
    allQuotes.length > 0 ? (approvedQuotes.length / allQuotes.length) * 100 : 0;

  return c.json({
    quotesThisMonth: monthQuotes.length,
    openValue,
    approvedValue,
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
