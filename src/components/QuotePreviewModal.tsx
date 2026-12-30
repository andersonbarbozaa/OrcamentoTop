import React from 'react';
import { Edit3, Download, MessageCircle, ClipboardCheck } from 'lucide-react';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { formatBRL, formatDateBR, formatNumber, generateWhatsAppLink } from '../lib/format';
import { generateQuotePDF } from '../lib/pdf';
import type { CompanySettings, Quote } from '../shared/types';

interface QuotePreviewModalProps {
  quote: Quote | null;
  company: CompanySettings | null;
  onClose: () => void;
  onEdit: (id: number) => void;
  onCreateOS?: (id: number) => void;
}

export const QuotePreviewModal: React.FC<QuotePreviewModalProps> = ({
  quote,
  company,
  onClose,
  onEdit,
  onCreateOS,
}) => {
  return (
    <Modal
      open={Boolean(quote)}
      onClose={onClose}
      title={quote ? `Orçamento ${quote.code}` : ''}
      subtitle={
        quote
          ? `${quote.client_name_snapshot || 'Cliente Avulso'} • Emissão: ${formatDateBR(
              quote.quote_date
            )} • Validade: ${formatDateBR(quote.valid_until)}`
          : ''
      }
      maxWidth="max-w-3xl"
    >
      {quote && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge status={quote.status} />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = quote.id;
                  onClose();
                  if (id) onEdit(id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Edit3 className="w-3.5 h-3.5" /> Editar
              </button>
              <button
                type="button"
                onClick={() => company && generateQuotePDF(quote, company)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
              >
                <Download className="w-3.5 h-3.5" /> PDF A4
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!company) return;
                  const url = generateWhatsAppLink(quote, company);
                  window.open(url, '_blank', 'noopener,noreferrer');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
              </button>
              {onCreateOS && (
                <button
                  type="button"
                  onClick={() => quote.id && onCreateOS(quote.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Gerar OS
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {quote.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {item.name}
                    {item.variation_label ? ` — ${item.variation_label}` : ''}
                  </div>
                  <div className="text-xs text-slate-400">
                    Qtd: {item.qty}
                    {item.sell_by_measure &&
                      ` • ${item.width_cm}×${item.height_cm} cm (${formatNumber(
                        item.total_area_m2
                      )} m²)`}
                  </div>
                  {item.finishes && item.finishes.length > 0 && (
                    <div className="text-[11px] text-amber-400 mt-0.5">
                      Acabamentos:{' '}
                      {item.finishes
                        .map((f) => `${f.finish_name} (${f.qty_per_piece}/pç)`)
                        .join(', ')}
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatBRL(item.total_price)}
                  </div>
                  <div className="text-[11px] text-emerald-500 tabular-nums">
                    Lucro: {formatBRL(item.total_price - item.total_cost)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {quote.notes && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300">
              <strong className="text-slate-500 dark:text-slate-400 block mb-1">Observações:</strong>
              {quote.notes}
            </div>
          )}

          {quote.previews && quote.previews.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {quote.previews.map((p, i) => (
                <div
                  key={i}
                  className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950"
                >
                  <img src={p.image_url} alt={p.caption} className="w-full h-32 object-contain" />
                  {p.caption && (
                    <div className="p-1.5 text-[11px] text-slate-300 bg-slate-900">{p.caption}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              Custo: <strong className="text-slate-200">{formatBRL(quote.total_cost)}</strong>
              <span className="mx-2">•</span>
              Lucro:{' '}
              <strong className="text-emerald-400">
                {formatBRL(quote.total_profit)} ({formatNumber(quote.profit_margin_percent, 1)}%)
              </strong>
            </div>
            <div className="text-base font-bold text-cyan-400 tabular-nums">
              Total: {formatBRL(quote.total_price)}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
