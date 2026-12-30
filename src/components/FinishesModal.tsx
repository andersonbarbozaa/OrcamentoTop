import React, { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { formatBRL } from '../lib/format';
import type { Product, QuoteItem, QuoteItemFinish } from '../shared/types';

interface FinishesModalProps {
  open: boolean;
  item: QuoteItem | null;
  finishesCatalog: Product[];
  onClose: () => void;
  onSave: (finishes: QuoteItemFinish[]) => void;
}

export const FinishesModal: React.FC<FinishesModalProps> = ({
  open,
  item,
  finishesCatalog,
  onClose,
  onSave,
}) => {
  const [perPiece, setPerPiece] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!item || !open) return;
    const map: Record<number, number> = {};
    for (const f of item.finishes || []) {
      if (f.finish_product_id) {
        map[f.finish_product_id] = f.qty_per_piece;
      }
    }
    setPerPiece(map);
  }, [item, open]);

  if (!item) return null;

  const totalCostAdd = finishesCatalog.reduce((acc, fin) => {
    const qPerPiece = perPiece[fin.id] || 0;
    return acc + qPerPiece * item.qty * fin.cost_price;
  }, 0);

  const totalPriceAdd = finishesCatalog.reduce((acc, fin) => {
    const qPerPiece = perPiece[fin.id] || 0;
    return acc + qPerPiece * item.qty * fin.sale_price;
  }, 0);

  const handleConfirm = () => {
    const result: QuoteItemFinish[] = [];
    for (const fin of finishesCatalog) {
      const qPerPiece = perPiece[fin.id] || 0;
      if (qPerPiece > 0) {
        const totalQty = qPerPiece * item.qty;
        result.push({
          finish_product_id: fin.id,
          finish_name: fin.name,
          qty_per_piece: qPerPiece,
          total_qty: totalQty,
          unit_cost: fin.cost_price,
          unit_price: fin.sale_price,
          total_cost: Number((totalQty * fin.cost_price).toFixed(2)),
          total_price: Number((totalQty * fin.sale_price).toFixed(2)),
        });
      }
    }
    onSave(result);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`+ Acabamentos — ${item.name}`}
      subtitle={`Defina a quantidade por peça (será multiplicado por ${item.qty} peça(s))`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {finishesCatalog.map((fin) => {
            const qPerPiece = perPiece[fin.id] || 0;
            const totalQty = qPerPiece * item.qty;
            return (
              <div
                key={fin.id}
                className="flex items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {fin.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      Custo: {formatBRL(fin.cost_price)} | Venda: {formatBRL(fin.sale_price)} /{' '}
                      {fin.unit_label}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right text-xs text-slate-400">
                    {totalQty > 0 && (
                      <span className="text-indigo-400 font-semibold">
                        {totalQty} total ({formatBRL(totalQty * fin.sale_price)})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={qPerPiece || ''}
                      onChange={(e) =>
                        setPerPiece((prev) => ({
                          ...prev,
                          [fin.id]: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg text-center text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <span className="text-xs text-slate-400">/pç</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Real-time summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Custo adicional:{' '}
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {formatBRL(totalCostAdd)}
            </strong>
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Valor somado à venda:{' '}
            <strong className="text-emerald-500 tabular-nums">{formatBRL(totalPriceAdd)}</strong>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Check className="w-4 h-4" /> Aplicar Acabamentos
          </button>
        </div>
      </div>
    </Modal>
  );
};
