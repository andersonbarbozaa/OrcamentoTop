-- Migration 0002: Seed realistic Visual Communication data

INSERT OR IGNORE INTO company_settings (id, name, document, phone, whatsapp, email, address, pdf_terms, default_validity_days)
VALUES (
  1,
  'Studio Visual Comunicação & Impressão',
  '12.345.678/0001-99',
  '(11) 3456-7890',
  '(11) 98765-4321',
  'contato@studiovisual.com.br',
  'Av. Paulista, 1000 - Bela Vista, São Paulo - SP',
  '1. Validade deste orçamento conforme data indicada.\n2. Prazo de produção conta após aprovação final da arte e confirmação do pagamento.\n3. Materiais sob medida não permitem cancelamento após início da impressão/corte.',
  7
);

-- Categories
INSERT OR IGNORE INTO categories (id, name, slug, type) VALUES
  (1, 'Impressão Digital', 'impressao-digital', 'product'),
  (2, 'Adesivos', 'adesivos', 'product'),
  (3, 'Adesivo de Recorte', 'adesivo-de-recorte', 'product'),
  (4, 'Fachadas', 'fachadas', 'product'),
  (5, 'Acrílico', 'acrilico', 'product'),
  (6, 'PDV', 'pdv', 'product'),
  (7, 'Acabamentos', 'acabamentos', 'finish'),
  (8, 'Serviços/Instalação', 'servicos-instalacao', 'service');

-- Clients
INSERT OR IGNORE INTO clients (id, name, company_name, document, phone, whatsapp, email, address) VALUES
  (1, 'Mariana Silva', 'Café Aroma & Grão', '23.456.789/0001-10', '(11) 3123-4567', '(11) 99123-4567', 'mariana@cafearoma.com.br', 'Rua Augusta, 450 - São Paulo/SP'),
  (2, 'Carlos Eduardo', 'Academia Força Total', '34.567.890/0001-22', '(11) 3234-5678', '(11) 99234-5678', 'carlos@forcatotal.com.br', 'Av. Brasil, 1200 - São Paulo/SP'),
  (3, 'Fernanda Costa', 'Boutique Lumière', '45.678.901/0001-33', '(11) 3345-6789', '(11) 99345-6789', 'fernanda@lumiere.com.br', 'Rua Oscar Freire, 820 - São Paulo/SP');

-- Products (Por m²)
INSERT OR IGNORE INTO products (id, name, sku, item_type, primary_category_id, category_ids, status, cost_price, sale_price, markup_percent, sell_by_measure, is_finish, has_variations, unit_label) VALUES
  (1, 'Lona Front 440g', 'LONA-440', 'product', 1, '[1]', 'active', 35.00, 70.00, 100.00, 1, 0, 0, 'm²'),
  (2, 'Adesivo Vinil Brilho/Fosco', 'ADV-BF', 'product', 2, '[2,1]', 'active', 28.00, 65.00, 132.14, 1, 0, 0, 'm²'),
  (3, 'Adesivo Perfurado', 'ADV-PERF', 'product', 2, '[2,1]', 'active', 32.00, 75.00, 134.38, 1, 0, 0, 'm²'),
  (4, 'Adesivo de Recorte', 'ADV-REC', 'product', 3, '[3,2]', 'active', 30.00, 80.00, 166.67, 1, 0, 1, 'm²'),
  (5, 'Chapa de Acrílico', 'ACR-CHP', 'product', 5, '[5]', 'active', 180.00, 380.00, 111.11, 1, 0, 1, 'm²');

-- Finishes (Acabamentos)
INSERT OR IGNORE INTO products (id, name, sku, item_type, primary_category_id, category_ids, status, cost_price, sale_price, markup_percent, sell_by_measure, is_finish, has_variations, unit_label) VALUES
  (6, 'Ilhós Metálico', 'ACAB-ILHOS', 'product', 7, '[7]', 'active', 0.40, 1.50, 275.00, 0, 1, 0, 'un'),
  (7, 'Bastão de Madeira com Ponteira', 'ACAB-BASTAO', 'product', 7, '[7]', 'active', 4.50, 12.00, 166.67, 0, 1, 0, 'un'),
  (8, 'Cordinha de Nylon', 'ACAB-CORDA', 'product', 7, '[7]', 'active', 0.80, 3.00, 275.00, 0, 1, 0, 'm'),
  (9, 'Laminação Protetora', 'ACAB-LAM', 'product', 7, '[7]', 'active', 12.00, 30.00, 150.00, 0, 1, 0, 'm²'),
  (10, 'Recorte Eletrônico Especial', 'ACAB-REC', 'product', 7, '[7]', 'active', 5.00, 18.00, 260.00, 0, 1, 0, 'un'),
  (11, 'Fita Dupla Face VHB', 'ACAB-VHB', 'product', 7, '[7]', 'active', 4.00, 12.00, 200.00, 0, 1, 0, 'm');

-- Unidade / Composição / Serviços
INSERT OR IGNORE INTO products (id, name, sku, item_type, primary_category_id, category_ids, status, cost_price, sale_price, markup_percent, sell_by_measure, is_finish, has_variations, unit_label) VALUES
  (12, 'Display de Balcão PDV em Acrílico', 'PDV-DISP', 'product', 6, '[6,5]', 'active', 45.00, 110.00, 144.44, 0, 0, 0, 'un'),
  (13, 'Placa de Fachada em ACM', 'FAC-ACM', 'product', 4, '[4]', 'active', 240.00, 560.00, 133.33, 0, 0, 0, 'un'),
  (14, 'Serviço de Criação de Arte', 'SRV-ARTE', 'service', 8, '[8]', 'active', 40.00, 120.00, 200.00, 0, 0, 0, 'serv'),
  (15, 'Serviço de Aplicação/Instalação', 'SRV-INST', 'service', 8, '[8]', 'active', 80.00, 220.00, 175.00, 0, 0, 0, 'serv');

-- Product Variations
-- Adesivo de Recorte (id=4): Preto, Branco, Vermelho, Dourado
INSERT OR IGNORE INTO product_variations (id, product_id, color, thickness, size, sku_suffix, cost_price, sale_price, stock_qty) VALUES
  (1, 4, 'Preto', '', '', 'PRT', 30.00, 80.00, 0),
  (2, 4, 'Branco', '', '', 'BRC', 30.00, 80.00, 0),
  (3, 4, 'Vermelho', '', '', 'VRM', 32.00, 85.00, 0),
  (4, 4, 'Dourado', '', '', 'DRD', 42.00, 110.00, 0);

-- Chapa de Acrílico (id=5): 2mm, 3mm, 5mm (Cristal, Branco, Preto)
INSERT OR IGNORE INTO product_variations (id, product_id, color, thickness, size, sku_suffix, cost_price, sale_price, stock_qty) VALUES
  (5, 5, 'Cristal', '2mm', '', 'CR-2', 160.00, 340.00, 0),
  (6, 5, 'Cristal', '3mm', '', 'CR-3', 210.00, 440.00, 0),
  (7, 5, 'Cristal', '5mm', '', 'CR-5', 320.00, 660.00, 0),
  (8, 5, 'Branco', '3mm', '', 'BR-3', 220.00, 460.00, 0),
  (9, 5, 'Preto', '3mm', '', 'PR-3', 220.00, 460.00, 0);

-- Ficha Técnica (Placa de Fachada em ACM id=13 vincula Adesivo Vinil + Serviço de Instalação)
INSERT OR IGNORE INTO product_components (id, parent_product_id, component_product_id, qty) VALUES
  (1, 13, 2, 2.0),
  (2, 13, 15, 1.0);
