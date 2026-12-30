import React, { useEffect, useState } from 'react';
import { ClipboardList, Eye, Printer, Calendar, Download } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateBR, formatNumber } from '../lib/format';
import { generateServiceOrderPDF } from '../lib/pdf';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import type { CompanySettings, ServiceOrder, ServiceOrderStatus } from '../shared/types';

const OS_STATUSES: ServiceOrderStatus[] = [
  'Aguardando Arte',
  'Em Impressão/Recorte',
  'Acabamento',
  'Pronto/Instalação',
  'Entregue',
];

export const ServiceOrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOS, setSelectedOS] = useState<ServiceOrder | null>(null);
  const [statusFilter, setStatusFilter] = useState('Todos');

  const load = async () => {
    setLoading(true);
    try {
      const [data, comp] = await Promise.all([api.getServiceOrders(), api.getCompany()]);
      setOrders(data);
      setCompany(comp);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar OS', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (id: number, status: ServiceOrderStatus) => {
    try {
      await api.updateServiceOrder(id, { status });
      showToast(`Status da OS atualizado para ${status}`);
      load();
      if (selectedOS && selectedOS.id === id) {
        setSelectedOS({ ...selectedOS, status });
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar OS', 'error');
    }
  };

  const filtered = orders.filter(
    (o) => statusFilter === 'Todos' || o.status === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Ordens de Serviço (Produção)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Visualização técnica sem valores financeiros para a equipe de produção
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="Todos">Todos os status</option>
          {OS_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Carregando ordens de serviço...</div>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400 text-sm">
          Nenhuma Ordem de Serviço encontrada. Gere uma OS a partir de um orçamento aprovado!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((os) => (
            <div
              key={os.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-amber-400" />
                    <span className="font-bold text-slate-900 dark:text-white">{os.os_code}</span>
                    <span className="text-xs text-slate-400">({os.quote_code})</span>
                  </div>
                  <StatusBadge status={os.status} />
                </div>

                <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {os.client_name || 'Cliente Avulso'}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <div>{os.items?.length || 0} item(ns) para produção</div>
                  {os.due_date && (
                    <div className="flex items-center gap-1 text-amber-400">
                      <Calendar className="w-3.5 h-3.5" /> Entrega: {formatDateBR(os.due_date)}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <select
                  value={os.status}
                  onChange={(e) => handleStatusChange(os.id, e.target.value as ServiceOrderStatus)}
                  className="flex-1 px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {OS_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => company && generateServiceOrderPDF(os, company)}
                  title="Baixar PDF da OS"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  onClick={() => setSelectedOS(os)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Ficha OS
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Production OS Modal (Strictly NO financial values) */}
      <Modal
        open={Boolean(selectedOS)}
        onClose={() => setSelectedOS(null)}
        title={selectedOS ? `Ordem de Serviço ${selectedOS.os_code}` : ''}
        subtitle={
          selectedOS
            ? `Ref. Orçamento ${selectedOS.quote_code} • Cliente: ${selectedOS.client_name}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {selectedOS && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <StatusBadge status={selectedOS.status} />
              <div className="flex items-center gap-2 no-print">
                <button
                  onClick={() => company && generateServiceOrderPDF(selectedOS, company)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
                >
                  <Download className="w-3.5 h-3.5" /> Baixar PDF OS
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimir Ficha
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Itens e Medidas de Produção
              </h4>
              {(selectedOS.items || []).map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      {idx + 1}. {item.name}
                      {item.variation_label ? ` — ${item.variation_label}` : ''}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-indigo-500/15 text-indigo-400">
                      Qtd: {item.qty}
                    </span>
                  </div>
                  {item.sell_by_measure && (
                    <div className="text-xs text-cyan-400 font-medium">
                      Medidas: {item.width_cm} cm × {item.height_cm} cm (
                      {formatNumber(item.area_m2)} m²/pç • {formatNumber(item.total_area_m2)} m² total)
                    </div>
                  )}
                  {item.finishes && item.finishes.length > 0 && (
                    <div className="text-xs text-amber-400">
                      Acabamentos:{' '}
                      {item.finishes
                        .map((f) => `${f.finish_name} (${f.qty_per_piece}/pç = ${f.total_qty} total)`)
                        .join(' | ')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {selectedOS.production_notes && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                <div className="text-xs font-semibold text-slate-400 mb-1">
                  Observações de Produção
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {selectedOS.production_notes}
                </p>
              </div>
            )}

            {selectedOS.previews && selectedOS.previews.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Prévias / Mockups de Referência
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedOS.previews.map((p, i) => (
                    <div
                      key={i}
                      className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950"
                    >
                      <img src={p.image_url} alt={p.caption} className="w-full h-44 object-contain" />
                      {p.caption && (
                        <div className="p-2 text-xs text-slate-300 bg-slate-900">{p.caption}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
