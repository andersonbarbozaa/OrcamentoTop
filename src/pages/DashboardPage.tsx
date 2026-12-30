import React, { useEffect, useState } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  Search,
  Plus,
  Edit3,
  Download,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBRL, formatDateBR, formatNumber } from '../lib/format';
import { generateQuotePDF } from '../lib/pdf';
import { StatusBadge } from '../components/StatusBadge';
import { QuotePreviewModal } from '../components/QuotePreviewModal';
import { useToast } from '../components/Toast';
import type { CompanySettings, DashboardStats, Quote } from '../shared/types';

interface DashboardPageProps {
  onNewQuote: () => void;
  onEditQuote: (id: number) => void;
  onOpenOS?: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNewQuote,
  onEditQuote,
  onOpenOS,
}) => {
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [search, setSearch] = useState('');
  const [previewQuote, setPreviewQuote] = useState<Quote | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboard(), api.getCompany()])
      .then(([d, c]) => {
        setStats(d);
        setCompany(c);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleDownloadPdf = async (quoteId: number) => {
    try {
      const fullQuote = await api.getQuote(quoteId);
      if (company) {
        await generateQuotePDF(fullQuote, company);
        showToast('PDF gerado com sucesso!');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar PDF', 'error');
    }
  };

  const handleOpenPreview = async (quoteId: number) => {
    try {
      const fullQuote = await api.getQuote(quoteId);
      setPreviewQuote(fullQuote);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar orçamento', 'error');
    }
  };

  const handleCreateOS = async (quoteId: number) => {
    try {
      const os = await api.createServiceOrder(quoteId);
      showToast(`Ordem de Serviço ${os.os_code} gerada!`);
      setPreviewQuote(null);
      onOpenOS?.();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar OS', 'error');
    }
  };

  const filteredQuotes = (stats?.recentQuotes || []).filter((q: Quote) => {
    const matchStatus = statusFilter === 'Todos' || q.status === statusFilter;
    const term = search.trim().toLowerCase();
    const matchSearch =
      !term ||
      q.code.toLowerCase().includes(term) ||
      (q.client_name_snapshot || '').toLowerCase().includes(term);
    return matchStatus && matchSearch;
  });

  if (loading) {
    return (
      <div className="p-6 text-slate-400 text-sm">Carregando indicadores do dashboard...</div>
    );
  }

  const kpis = [
    {
      label: 'Orçamentos no Mês',
      value: String(stats?.quotesThisMonth ?? 0),
      sub: `Em aberto: ${stats?.openCountThisMonth ?? 0}  •  Fechados: ${stats?.closedCountThisMonth ?? 0}`,
      icon: FileText,
      color: 'text-indigo-400',
      bg: 'bg-indigo-500/10 border-indigo-500/20',
    },
    {
      label: 'Valor em Aberto',
      value: formatBRL(stats?.openValue ?? 0),
      icon: Clock,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Aprovados (R$)',
      value: formatBRL(stats?.approvedValue ?? 0),
      icon: CheckCircle2,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Valor Pago (OS Entregues)',
      value: formatBRL(stats?.paidDeliveredValue ?? 0),
      icon: Wallet,
      color: 'text-teal-400',
      bg: 'bg-teal-500/10 border-teal-500/20',
    },
    {
      label: 'Taxa de Conversão',
      value: `${formatNumber(stats?.conversionRate ?? 0, 1)}%`,
      icon: TrendingUp,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10 border-cyan-500/20',
    },
    {
      label: 'Lucro Estimado',
      value: formatBRL(stats?.estimatedProfit ?? 0),
      icon: DollarSign,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Visão geral de orçamentos, vendas e lucratividade
          </p>
        </div>
        <button
          onClick={onNewQuote}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Orçamento
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <div className={`p-2 rounded-xl border ${kpi.bg}`}>
                  <Icon className={`w-4 h-4 ${kpi.color}`} />
                </div>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
                {kpi.value}
              </div>
              {'sub' in kpi && kpi.sub && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
                  {kpi.sub}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Recent Quotes */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Últimos Lançamentos
          </h2>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente ou código..."
                className="pl-9 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Todos">Todos os status</option>
              <option value="Rascunho">Rascunho</option>
              <option value="Enviado">Enviado</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Em Produção">Em Produção</option>
              <option value="Recusado">Recusado</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Lucro Est.</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-xs">
                    Nenhum orçamento encontrado.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q) => (
                  <tr
                    key={q.id}
                    onClick={() => q.id && handleOpenPreview(q.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400">
                      {q.code}
                    </td>
                    <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                      {q.client_name_snapshot || 'Cliente Avulso'}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                      {formatDateBR(q.quote_date)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={q.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatBRL(q.total_price)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatBRL(q.total_profit)}
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => q.id && onEditQuote(q.id)}
                          title="Editar"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => q.id && handleDownloadPdf(q.id)}
                          title="Baixar PDF"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Download className="w-4 h-4" />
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

      <QuotePreviewModal
        quote={previewQuote}
        company={company}
        onClose={() => setPreviewQuote(null)}
        onEdit={onEditQuote}
        onCreateOS={onOpenOS ? handleCreateOS : undefined}
      />
    </div>
  );
};
