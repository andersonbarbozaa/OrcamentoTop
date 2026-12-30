import type { CompanySettings, Quote } from '../shared/types';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Bidirectional pricing helpers
 */
export function calcSaleFromMarkup(cost: number, markupPercent: number): number {
  if (cost <= 0) return 0;
  return Number((cost * (1 + markupPercent / 100)).toFixed(2));
}

export function calcMarkupFromSale(cost: number, sale: number): number {
  if (cost <= 0) return 0;
  return Number((((sale - cost) / cost) * 100).toFixed(2));
}

export function calcMarginOnSale(cost: number, sale: number): number {
  if (sale <= 0) return 0;
  return Number((((sale - cost) / sale) * 100).toFixed(2));
}

/**
 * Generate WhatsApp formatted summary (never includes cost or profit)
 */
export function generateWhatsAppSummary(quote: Quote, company: CompanySettings): string {
  const lines: string[] = [];
  lines.push(`*ORÇAMENTO ${quote.code}*`);
  if (company.name) lines.push(`_${company.name}_`);
  lines.push('');
  lines.push(`*Cliente:* ${quote.client_name_snapshot || 'Cliente'}`);
  lines.push(`*Data:* ${formatDateBR(quote.quote_date)} | *Validade:* ${formatDateBR(quote.valid_until)}`);
  lines.push('');
  lines.push('*ITENS DO ORÇAMENTO:*');

  quote.items.forEach((item, idx) => {
    const varTxt = item.variation_label ? ` (${item.variation_label})` : '';
    lines.push(`${idx + 1}. *${item.name}${varTxt}*`);
    if (item.sell_by_measure) {
      lines.push(
        `   Qtd: ${item.qty} | Medida: ${item.width_cm}x${item.height_cm} cm (${formatNumber(item.total_area_m2)} m² total)`
      );
    } else {
      lines.push(`   Qtd: ${item.qty}`);
    }
    if (item.finishes && item.finishes.length > 0) {
      const finNames = item.finishes.map((f) => `${f.finish_name} (${f.qty_per_piece}/pç)`).join(', ');
      lines.push(`   Acabamentos: ${finNames}`);
    }
    lines.push(`   Valor: *${formatBRL(item.total_price)}*`);
  });

  lines.push('');
  if (quote.discount_amount > 0) {
    lines.push(`Desconto: -${formatBRL(quote.discount_amount)}`);
  }
  if (quote.shipping_amount > 0) {
    lines.push(`Frete/Instalação: ${formatBRL(quote.shipping_amount)}`);
  }
  if (quote.card_fee_amount > 0) {
    lines.push(`Taxa Cartão: ${formatBRL(quote.card_fee_amount)}`);
  }
  lines.push(`*TOTAL GERAL: ${formatBRL(quote.total_price)}*`);

  if (quote.payment_methods && quote.payment_methods.length > 0) {
    const payStr = quote.payment_methods
      .map((p) => `${p.method}${p.amount > 0 ? ` (${formatBRL(p.amount)})` : ''}`)
      .join(' + ');
    lines.push(`Pagamento: ${payStr}${quote.installments > 1 ? ` em ${quote.installments}x` : ''}`);
  }

  if (quote.notes) {
    lines.push('');
    lines.push(`*Observações:* ${quote.notes}`);
  }

  return lines.join('\n');
}

export function generateWhatsAppLink(
  quote: Quote,
  company: CompanySettings,
  phoneOverride?: string
): string {
  const text = generateWhatsAppSummary(quote, company);
  const rawPhone = (phoneOverride || quote.client?.whatsapp || quote.client?.phone || '').replace(
    /\D/g,
    ''
  );
  const normalizedPhone =
    rawPhone.length >= 10 && !rawPhone.startsWith('55') ? `55${rawPhone}` : rawPhone;
  const encoded = encodeURIComponent(text);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
