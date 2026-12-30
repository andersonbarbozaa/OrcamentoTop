import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { Modal } from './Modal';
import { formatBRL } from '../lib/format';
import type { Product, ProductVariation } from '../shared/types';

interface VariationsMatrixModalProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onConfirm: (selections: { variation: ProductVariation; qty: number }[]) => void;
}

export const VariationsMatrixModal: React.FC<VariationsMatrixModalProps> = ({
  open,
  product,
  onClose,
  onConfirm,
}) => {
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  if (!product) return null;
  const variations = product.variations || [];

  const handleQty = (varId: number, val: number) => {
    setQuantities((prev) => ({ ...prev, [varId]: Math.max(0, val) }));
  };

  const handleSubmit = () => {
    const selections: { variation: ProductVariation; qty: number }[] = [];
    variations.forEach((v, idx) => {
      const key = v.id ?? idx;
      const qty = quantities[key] || 0;
      if (qty > 0) {
        selections.push({ variation: v, qty });
      }
    });
    if (selections.length === 0) return;
    onConfirm(selections);
    setQuantities({});
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setQuantities({});
        onClose();
      }}
      title={`Grade de Variações — ${product.name}`}
      subtitle="Digite as quantidades desejadas por variação (cada combinação preenchida gera uma linha)"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-2.5">Cor</th>
                <th className="px-3 py-2.5">Espessura</th>
                <th className="px-3 py-2.5">Tamanho</th>
                <th className="px-3 py-2.5 text-right">
                  Venda ({product.sell_by_measure ? 'm²' : 'un'})
                </th>
                <th className="px-3 py-2.5 text-center w-28">Qtd</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {variations.map((v, idx) => {
                const key = v.id ?? idx;
                const sale = v.sale_price !== null ? v.sale_price : product.sale_price;
                return (
                  <tr key={key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                      {v.color || '-'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                      {v.thickness || '-'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                      {v.size || '-'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-indigo-500 dark:text-indigo-400 font-semibold">
                      {formatBRL(sale)}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={quantities[key] || ''}
                        placeholder="0"
                        onChange={(e) => handleQty(key, Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg text-center text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setQuantities({});
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Check className="w-4 h-4" /> Adicionar Selecionados
          </button>
        </div>
      </div>
    </Modal>
  );
};
