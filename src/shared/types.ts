export type QuoteStatus =
  | 'Rascunho'
  | 'Enviado'
  | 'Aprovado'
  | 'Recusado'
  | 'Em Produção';

export type ServiceOrderStatus =
  | 'Aguardando Arte'
  | 'Em Impressão/Recorte'
  | 'Acabamento'
  | 'Pronto/Instalação'
  | 'Entregue';

export interface CompanySettings {
  id: number;
  name: string;
  document: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  logo_url: string;
  pdf_terms: string;
  default_validity_days: number;
  os_pdf_title: string;
  os_pdf_show_client_contact: boolean;
  os_pdf_show_previews: boolean;
  os_pdf_footer_notes: string;
  updated_at?: string;
}

export interface Client {
  id: number;
  name: string;
  company_name: string;
  document: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  notes: string;
  created_at?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  type: 'product' | 'service' | 'finish';
}

export interface ProductVariation {
  id?: number;
  product_id?: number;
  color: string;
  thickness: string;
  size: string;
  sku_suffix: string;
  cost_price: number | null;
  sale_price: number | null;
  stock_qty: number;
}

export interface ProductComponent {
  id?: number;
  parent_product_id?: number;
  component_product_id: number;
  component_name?: string;
  component_cost_price?: number;
  component_sale_price?: number;
  component_unit_label?: string;
  qty: number;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  item_type: 'product' | 'service';
  primary_category_id: number | null;
  primary_category_name?: string;
  category_ids: number[];
  image_url: string;
  status: 'active' | 'inactive';
  cost_price: number;
  sale_price: number;
  markup_percent: number;
  sell_by_measure: boolean;
  is_finish: boolean;
  has_variations: boolean;
  track_stock: boolean;
  stock_qty: number;
  unit_label: string;
  notes: string;
  variations?: ProductVariation[];
  components?: ProductComponent[];
  created_at?: string;
  updated_at?: string;
}

export interface PaymentEntry {
  method: string;
  amount: number;
}

export interface QuoteItemFinish {
  id?: number;
  quote_item_id?: number;
  finish_product_id: number | null;
  finish_name: string;
  qty_per_piece: number;
  total_qty: number;
  unit_cost: number;
  unit_price: number;
  total_cost: number;
  total_price: number;
}

export interface QuoteItem {
  id?: number;
  local_id?: string;
  quote_id?: number;
  product_id: number | null;
  variation_id: number | null;
  name: string;
  variation_label: string;
  item_type: 'product' | 'service';
  sell_by_measure: boolean;
  qty: number;
  width_cm: number;
  height_cm: number;
  area_m2: number;
  total_area_m2: number;
  unit_cost: number;
  unit_price: number;
  finishes_cost: number;
  finishes_price: number;
  total_cost: number;
  total_price: number;
  finishes: QuoteItemFinish[];
}

export interface QuotePreview {
  id?: number;
  local_id?: string;
  quote_id?: number;
  image_url: string;
  caption: string;
}

export interface Quote {
  id?: number;
  code: string;
  client_id: number | null;
  client_name_snapshot: string;
  client?: Client | null;
  status: QuoteStatus;
  quote_date: string;
  valid_until: string;
  payment_methods: PaymentEntry[];
  installments: number;
  pass_card_fee: boolean;
  card_fee_percent: number;
  card_fee_amount: number;
  discount_type: 'fixed' | 'percent';
  discount_value: number;
  discount_amount: number;
  shipping_amount: number;
  subtotal_price: number;
  total_price: number;
  total_cost: number;
  total_profit: number;
  profit_margin_percent: number;
  notes: string;
  items: QuoteItem[];
  previews: QuotePreview[];
  created_at?: string;
  updated_at?: string;
}

export interface ServiceOrder {
  id: number;
  os_code: string;
  quote_id: number;
  quote_code?: string;
  client_id: number | null;
  client_name: string;
  status: ServiceOrderStatus;
  due_date: string;
  production_notes: string;
  items?: QuoteItem[];
  previews?: QuotePreview[];
  quote_notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardStats {
  quotesThisMonth: number;
  openCountThisMonth: number;
  closedCountThisMonth: number;
  openValue: number;
  approvedValue: number;
  paidDeliveredValue: number;
  conversionRate: number;
  estimatedProfit: number;
  recentQuotes: Quote[];
}

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  is_master: boolean;
  active: boolean;
  created_at?: string;
}
