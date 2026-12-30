import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Download,
  Trash2,
  ClipboardCheck,
  Copy,
  MessageCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  formatBRL,
  formatDateBR,
  formatNumber,
  generateWhatsAppLink,
  generateWhatsAppSummary,
} from '../lib/format';
import { generateQuotePDF } from '../lib/pdf';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import type { CompanySettings, Quote, QuoteStatus } from '../shared/types';

interface QuotesListPageProps {
  onNewQuote: () => void;
  onEditQuote: (id: number) => void;
  onOpenOS: () => void;
}

export const QuotesListPage: React.FC<QuotesListPageProps> = ({
  onNewQuote,
  onEditQuote,
  onOpenOS,
}) => {
  const { showToast } = useToast();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [previewQuote, setPreviewQuote] = useState<Quote | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [qList, comp] = await Promise.all([
        api.getQuotes(statusFilter, search),
        api.getCompany(),
      ]);
      setQuotes(qList);
      setCompany(comp);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar orçamentos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleStatusChange = async (id: number, status: QuoteStatus) => {
    try {
      await api.updateQuoteStatus(id, status);
      showToast('Status atualizado!');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar status', 'error');
    }
  };

  const handlePdf = async (id: number) => {
    try {
      const full = await api.getQuote(id);
      if (company) {
        await generateQuotePDF(full, company);
        showToast('PDF baixado!');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar PDF', 'error');
    }
  };

  const handleCopyWhatsApp = async (id: number) => {
    try {
      const full = await api.getQuote(id);
      if (company) {
        const text = generateWhatsAppSummary(full, company);
        await navigator.clipboard.writeText(text);
        showToast('Resumo copiado para o WhatsApp!');
      }
    } catch {
      showToast('Erro ao copiar texto', 'error');
    }
  };

  const handleOpenWhatsAppLink = async (id: number) => {
    try {
      const full = await api.getQuote(id);
      if (company) {
        const url = generateWhatsAppLink(full, company);
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar link do WhatsApp', 'error');
    }
  };

  const handleOpenPreview = async (id: number) => {
    try {
      const full = await api.getQuote(id);
      setPreviewQuote(full);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar detalhes', 'error');
    }
  };

  const handleCreateOS = async (id: number) => {
    try {
      const os = await api.createServiceOrder(id);
      showToast(`Ordem de Serviço ${os.os_code} gerada!`);
      onOpenOS();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar OS', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Deseja excluir este orçamento?')) return;
    try {
      await api.deleteQuote(id);
      showToast('Orçamento excluído!');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Orçamentos</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gerencie propostas, status, PDFs e gere Ordens de Serviço
          </p>
        </div>
        <button
          onClick={onNewQuote}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20"
        >
          <Plus className="w-4 h-4" />
          Novo Orçamento
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Buscar por código ou cliente..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="Todos">Todos os status</option>
          <option value="Rascunho">Rascunho</option>
          <option value="Enviado">Enviado</option>
          <option value="Aprovado">Aprovado</option>
          <option value="Em Produção">Em Produção</option>
          <option value="Recusado">Recusado</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Emissão / Validade</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Lucro</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-xs">
                    Carregando orçamentos...
                  </td>
                </tr>
              ) : quotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-xs">
                    Nenhum orçamento encontrado.
                  </td>
                </tr>
              ) : (
                quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-indigo-500 dark:text-indigo-400">
                      <button
                        type="button"
                        onClick={() => q.id && handleOpenPreview(q.id)}
                        className="hover:underline text-left font-semibold cursor-pointer"
                        title="Clique para visualizar orçamento"
                      >
                        {q.code}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-white">
                      {q.client_name_snapshot || 'Cliente Avulso'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateBR(q.quote_date)} → {formatDateBR(q.valid_until)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={q.status}
                        onChange={(e) =>
                          q.id && handleStatusChange(q.id, e.target.value as QuoteStatus)
                        }
                        className="text-xs rounded-full px-2 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                      >
                        <option value="Rascunho">Rascunho</option>
                        <option value="Enviado">Enviado</option>
                        <option value="Aprovado">Aprovado</option>
                        <option value="Em Produção">Em Produção</option>
                        <option value="Recusado">Recusado</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatBRL(q.total_price)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-emerald-500">
                      {formatBRL(q.total_profit)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => q.id && onEditQuote(q.id)}
                          title="Editar"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handlePdf(q.id)}
                          title="Baixar PDF A4"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handleOpenWhatsAppLink(q.id)}
                          title="Enviar no WhatsApp (abre conversa com texto)"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handleCopyWhatsApp(q.id)}
                          title="Copiar texto para WhatsApp"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handleCreateOS(q.id)}
                          title="Gerar Ordem de Serviço"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ClipboardCheck className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handleDelete(q.id)}
                          title="Excluir"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Quote Preview Modal */}
      <Modal
        open={Boolean(previewQuote)}
        onClose={() => setPreviewQuote(null)}
        title={previewQuote ? `Orçamento ${previewQuote.code}` : ''}
        subtitle={
          previewQuote
            ? `${previewQuote.client_name_snapshot || 'Cliente Avulso'} • Emissão: ${formatDateBR(
                previewQuote.quote_date
              )} • Validade: ${formatDateBR(previewQuote.valid_until)}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {previewQuote && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={previewQuote.status} />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = previewQuote.id;
                    setPreviewQuote(null);
                    if (id) onEditQuote(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Editar
                </button>
                <button
                  type="button"
                  onClick={() => company && generateQuotePDF(previewQuote, company)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
                >
                  <Download className="w-3.5 h-3.5" /> PDF A4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!company) return;
                    const url = generateWhatsAppLink(previewQuote, company);
                    window.open(url, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Enviar WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => previewQuote.id && handleCreateOS(previewQuote.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Gerar OS
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {previewQuote.items.map((item, idx) => (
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

            {previewQuote.notes && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-300">
                <strong className="text-slate-400 block mb-1">Observações:</strong>
                {previewQuote.notes}
              </div>
            )}

            {previewQuote.previews && previewQuote.previews.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {previewQuote.previews.map((p, i) => (
                  <div
                    key={i}
                    className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950"
                  >
                    <img src={p.image_url} alt={p.caption} className="w-full h-32 object-contain" />
                    {p.caption && (
                      <div className="p-1.5 text-[11px] text-slate-300 bg-slate-900">
                        {p.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-400">
                Custo: <strong className="text-slate-200">{formatBRL(previewQuote.total_cost)}</strong>
                <span className="mx-2">•</span>
                Lucro:{' '}
                <strong className="text-emerald-400">
                  {formatBRL(previewQuote.total_profit)} (
                  {formatNumber(previewQuote.profit_margin_percent, 1)}%)
                </strong>
              </div>
              <div className="text-base font-bold text-cyan-400 tabular-nums">
                Total: {formatBRL(previewQuote.total_price)}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
