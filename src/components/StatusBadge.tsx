import React from 'react';
import type { QuoteStatus, ServiceOrderStatus } from '../shared/types';

const quoteColors: Record<QuoteStatus, string> = {
  Rascunho: 'bg-slate-700/60 text-slate-200 border-slate-600/60 dark:bg-slate-800 dark:text-slate-300',
  Enviado: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  Aprovado: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  Recusado: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  'Em Produção': 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
};

const osColors: Record<ServiceOrderStatus, string> = {
  'Aguardando Arte': 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
  'Em Impressão/Recorte': 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  Acabamento: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  'Pronto/Instalação': 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  Entregue: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
};

export const StatusBadge: React.FC<{ status: QuoteStatus | ServiceOrderStatus | string }> = ({
  status,
}) => {
  const cls =
    (quoteColors as Record<string, string>)[status] ||
    (osColors as Record<string, string>)[status] ||
    'bg-slate-500/15 text-slate-400 border-slate-500/30';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}
    >
      {status}
    </span>
  );
};
