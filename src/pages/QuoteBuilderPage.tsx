import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  Copy,
  Trash2,
  Sparkles,
  Upload,
  Pencil,
  Save,
  Download,
  ClipboardCheck,
  UserPlus,
  CheckCircle2,
  ArrowRight,
  Package,
  MessageCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  calcMarginOnSale,
  formatBRL,
  formatNumber,
  generateWhatsAppLink,
  generateWhatsAppSummary,
} from '../lib/format';
import { generateQuotePDF } from '../lib/pdf';
import { Modal } from '../components/Modal';
import { FinishesModal } from '../components/FinishesModal';
import { VariationsMatrixModal } from '../components/VariationsMatrixModal';
import { CanvasAnnotatorModal } from '../components/CanvasAnnotatorModal';
import { useToast } from '../components/Toast';
import type {
  Client,
  CompanySettings,
  PaymentEntry,
  Product,
  ProductVariation,
  Quote,
  QuoteItem,
  QuoteItemFinish,
  QuotePreview,
  QuoteStatus,
} from '../shared/types';

interface QuoteBuilderPageProps {
  editQuoteId: number | null;
  onDoneNavigate: (route: 'quotes' | 'service-orders' | 'new-quote') => void;
}

const PAYMENT_OPTIONS = [
  'PIX',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
  'Boleto',
  'Transferência',
];

function recalculateItem(item: QuoteItem): QuoteItem {
  const qty = Math.max(0.01, Number(item.qty || 1));
  let areaM2 = 0;
  let totalAreaM2 = 0;
  let baseCost = 0;
  let basePrice = 0;

  if (item.sell_by_measure) {
    const w = Math.max(0, Number(item.width_cm || 0));
    const h = Math.max(0, Number(item.height_cm || 0));
    areaM2 = (w / 100) * (h / 100);
    totalAreaM2 = areaM2 * qty;
    baseCost = totalAreaM2 * item.unit_cost;
    basePrice = totalAreaM2 * item.unit_price;
  } else {
    baseCost = qty * item.unit_cost;
    basePrice = qty * item.unit_price;
  }

  let finishesCost = 0;
  let finishesPrice = 0;
  const updatedFinishes: QuoteItemFinish[] = (item.finishes || []).map((f) => {
    const totalQty = f.qty_per_piece * qty;
    const tc = Number((totalQty * f.unit_cost).toFixed(2));
    const tp = Number((totalQty * f.unit_price).toFixed(2));
    finishesCost += tc;
    finishesPrice += tp;
    return {
      ...f,
      total_qty: totalQty,
      total_cost: tc,
      total_price: tp,
    };
  });

  return {
    ...item,
    area_m2: areaM2,
    total_area_m2: totalAreaM2,
    finishes: updatedFinishes,
    finishes_cost: Number(finishesCost.toFixed(2)),
    finishes_price: Number(finishesPrice.toFixed(2)),
    total_cost: Number((baseCost + finishesCost).toFixed(2)),
    total_price: Number((basePrice + finishesPrice).toFixed(2)),
  };
}

export const QuoteBuilderPage: React.FC<QuoteBuilderPageProps> = ({
  editQuoteId,
  onDoneNavigate,
}) => {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [company, setCompany] = useState<CompanySettings | null>(null);

  // Catalog state
  const [catalogTab, setCatalogTab] = useState<'product' | 'service'>('product');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogView, setCatalogView] = useState<'cards' | 'list'>('cards');

  // Quote state
  const today = new Date().toISOString().slice(0, 10);
  const plus7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [quoteId, setQuoteId] = useState<number | undefined>(undefined);
  const [quoteCode, setQuoteCode] = useState<string>('');
  const [clientId, setClientId] = useState<number | null>(null);
  const [status, setStatus] = useState<QuoteStatus>('Rascunho');
  const [quoteDate, setQuoteDate] = useState(today);
  const [validUntil, setValidUntil] = useState(plus7);
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [previews, setPreviews] = useState<QuotePreview[]>([]);
  const [notes, setNotes] = useState('');

  // Payment & Totals state
  const [paymentMethods, setPaymentMethods] = useState<PaymentEntry[]>([
    { method: 'PIX', amount: 0 },
  ]);
  const [installments, setInstallments] = useState(1);
  const [passCardFee, setPassCardFee] = useState(false);
  const [cardFeePercent, setCardFeePercent] = useState(3.5);
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed');
  const [discountValue, setDiscountValue] = useState(0);
  const [shippingAmount, setShippingAmount] = useState(0);

  // Modals
  const [finishesTargetIdx, setFinishesTargetIdx] = useState<number | null>(null);
  const [variationProduct, setVariationProduct] = useState<Product | null>(null);
  const [annotatingIdx, setAnnotatingIdx] = useState<number | null>(null);
  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClientForm, setQuickClientForm] = useState({
    name: '',
    company_name: '',
    whatsapp: '',
  });
  const [savedQuoteModal, setSavedQuoteModal] = useState<Quote | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.getProducts(), api.getClients(), api.getCompany()])
      .then(([prods, clis, comp]) => {
        setProducts(prods);
        setClients(clis);
        setCompany(comp);
        if (!editQuoteId && comp.default_validity_days) {
          const vDate = new Date(Date.now() + comp.default_validity_days * 86400000)
            .toISOString()
            .slice(0, 10);
          setValidUntil(vDate);
        }
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [editQuoteId, showToast]);

  useEffect(() => {
    if (!editQuoteId) {
      setQuoteId(undefined);
      setQuoteCode('');
      setItems([]);
      setPreviews([]);
      setNotes('');
      setClientId(null);
      setStatus('Rascunho');
      return;
    }
    api
      .getQuote(editQuoteId)
      .then((q) => {
        setQuoteId(q.id);
        setQuoteCode(q.code);
        setClientId(q.client_id);
        setStatus(q.status);
        setQuoteDate(q.quote_date);
        setValidUntil(q.valid_until);
        setItems(q.items.map((it) => ({ ...it, local_id: String(Math.random()) })));
        setPreviews(q.previews.map((p) => ({ ...p, local_id: String(Math.random()) })));
        setNotes(q.notes || '');
        setPaymentMethods(
          q.payment_methods?.length ? q.payment_methods : [{ method: 'PIX', amount: 0 }]
        );
        setInstallments(q.installments || 1);
        setPassCardFee(Boolean(q.pass_card_fee));
        setCardFeePercent(q.card_fee_percent || 3.5);
        setDiscountType(q.discount_type || 'fixed');
        setDiscountValue(q.discount_value || 0);
        setShippingAmount(q.shipping_amount || 0);
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [editQuoteId, showToast]);

  const finishesCatalog = useMemo(
    () => products.filter((p) => p.is_finish && p.status === 'active'),
    [products]
  );

  const catalogItems = useMemo(() => {
    const term = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status !== 'active' || p.is_finish) return false;
      if (p.item_type !== catalogTab) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term) ||
        (p.primary_category_name || '').toLowerCase().includes(term)
      );
    });
  }, [products, catalogTab, catalogSearch]);

  // Add item from catalog
  const handleSelectCatalogProduct = (prod: Product) => {
    if (prod.has_variations && (prod.variations?.length || 0) > 0) {
      setVariationProduct(prod);
      return;
    }

    const newItem = recalculateItem({
      local_id: String(Date.now() + Math.random()),
      product_id: prod.id,
      variation_id: null,
      name: prod.name,
      variation_label: '',
      item_type: prod.item_type,
      sell_by_measure: prod.sell_by_measure,
      qty: 1,
      width_cm: prod.sell_by_measure ? 100 : 0,
      height_cm: prod.sell_by_measure ? 100 : 0,
      area_m2: prod.sell_by_measure ? 1 : 0,
      total_area_m2: prod.sell_by_measure ? 1 : 0,
      unit_cost: prod.cost_price,
      unit_price: prod.sale_price,
      finishes_cost: 0,
      finishes_price: 0,
      total_cost: 0,
      total_price: 0,
      finishes: [],
    });
    setItems((prev) => [...prev, newItem]);
  };

  const handleConfirmVariations = (
    selections: { variation: ProductVariation; qty: number }[]
  ) => {
    if (!variationProduct) return;
    const added: QuoteItem[] = selections.map(({ variation, qty }) => {
      const labelParts = [variation.color, variation.thickness, variation.size].filter(Boolean);
      const unitCost =
        variation.cost_price !== null ? variation.cost_price : variationProduct.cost_price;
      const unitPrice =
        variation.sale_price !== null ? variation.sale_price : variationProduct.sale_price;

      return recalculateItem({
        local_id: String(Date.now() + Math.random()),
        product_id: variationProduct.id,
        variation_id: variation.id || null,
        name: variationProduct.name,
        variation_label: labelParts.join(' / '),
        item_type: variationProduct.item_type,
        sell_by_measure: variationProduct.sell_by_measure,
        qty,
        width_cm: variationProduct.sell_by_measure ? 100 : 0,
        height_cm: variationProduct.sell_by_measure ? 100 : 0,
        area_m2: variationProduct.sell_by_measure ? 1 : 0,
        total_area_m2: variationProduct.sell_by_measure ? qty : 0,
        unit_cost: unitCost,
        unit_price: unitPrice,
        finishes_cost: 0,
        finishes_price: 0,
        total_cost: 0,
        total_price: 0,
        finishes: [],
      });
    });

    setItems((prev) => [...prev, ...added]);
    setVariationProduct(null);
  };

  const updateItem = (idx: number, patch: Partial<QuoteItem>) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = recalculateItem({ ...next[idx], ...patch });
      return next;
    });
  };

  const duplicateItem = (idx: number) => {
    const copy = {
      ...items[idx],
      local_id: String(Date.now() + Math.random()),
      finishes: items[idx].finishes.map((f) => ({ ...f })),
    };
    setItems((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  // Previews upload
  const handleUploadPreview = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.uploadImage(file);
      setPreviews((prev) => [
        ...prev,
        { local_id: String(Date.now() + Math.random()), image_url: url, caption: '' },
      ]);
      showToast('Prévia adicionada!');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro no upload', 'error');
    }
  };

  // Totals calculations
  const totals = useMemo(() => {
    const subtotalPrice = items.reduce((acc, it) => acc + it.total_price, 0);
    const totalCost = items.reduce((acc, it) => acc + it.total_cost, 0);
    const discountAmount =
      discountType === 'percent'
        ? Number(((subtotalPrice * discountValue) / 100).toFixed(2))
        : Math.min(subtotalPrice, Number(discountValue || 0));

    const afterDiscount = Math.max(0, subtotalPrice - discountAmount) + Number(shippingAmount || 0);
    const cardFeeAmount = passCardFee
      ? Number(((afterDiscount * Number(cardFeePercent || 0)) / 100).toFixed(2))
      : 0;
    const totalPrice = Number((afterDiscount + cardFeeAmount).toFixed(2));
    const totalProfit = Number((totalPrice - totalCost).toFixed(2));
    const profitMarginPercent = calcMarginOnSale(totalCost, totalPrice);

    return {
      subtotalPrice,
      totalCost,
      discountAmount,
      cardFeeAmount,
      totalPrice,
      totalProfit,
      profitMarginPercent,
    };
  }, [items, discountType, discountValue, shippingAmount, passCardFee, cardFeePercent]);

  const handleQuickCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createClient(quickClientForm);
      setClients((prev) => [...prev, created]);
      setClientId(created.id);
      setQuickClientOpen(false);
      setQuickClientForm({ name: '', company_name: '', whatsapp: '' });
      showToast('Cliente cadastrado e selecionado!');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao cadastrar cliente', 'error');
    }
  };

  const handleSaveQuote = async () => {
    if (items.length === 0) {
      showToast('Adicione pelo menos um item ao orçamento.', 'error');
      return;
    }
    setSaving(true);
    try {
      const selectedClient = clients.find((c) => c.id === clientId);
      const clientSnapshot = selectedClient
        ? selectedClient.company_name
          ? `${selectedClient.name} (${selectedClient.company_name})`
          : selectedClient.name
        : 'Cliente Avulso';

      const payload: Partial<Quote> = {
        client_id: clientId,
        client_name_snapshot: clientSnapshot,
        status,
        quote_date: quoteDate,
        valid_until: validUntil,
        payment_methods: paymentMethods,
        installments,
        pass_card_fee: passCardFee,
        card_fee_percent: cardFeePercent,
        card_fee_amount: totals.cardFeeAmount,
        discount_type: discountType,
        discount_value: discountValue,
        discount_amount: totals.discountAmount,
        shipping_amount: shippingAmount,
        subtotal_price: totals.subtotalPrice,
        total_price: totals.totalPrice,
        total_cost: totals.totalCost,
        total_profit: totals.totalProfit,
        profit_margin_percent: totals.profitMarginPercent,
        notes,
        items,
        previews,
      };

      const saved = quoteId
        ? await api.updateQuote(quoteId, payload)
        : await api.createQuote(payload);

      setQuoteId(saved.id);
      setQuoteCode(saved.code);
      setSavedQuoteModal(saved);
      showToast(`Orçamento ${saved.code} salvo com sucesso!`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar orçamento', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateOSFromSaved = async () => {
    if (!savedQuoteModal?.id) return;
    try {
      const os = await api.createServiceOrder(savedQuoteModal.id);
      showToast(`Ordem de Serviço ${os.os_code} criada!`);
      setSavedQuoteModal(null);
      onDoneNavigate('service-orders');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar OS', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {quoteCode ? `Editar Orçamento ${quoteCode}` : 'Novo Orçamento'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monte o pedido com medidas em m², acabamentos, variações e prévias visuais
          </p>
        </div>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (Catalog + Items + Previews + Notes) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Quick Catalog */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setCatalogTab('product')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    catalogTab === 'product'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Produtos
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogTab('service')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    catalogTab === 'service'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Serviços
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-md">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Buscar produto, SKU ou categoria..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setCatalogView('cards')}
                    className={`p-1.5 ${
                      catalogView === 'cards'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogView('list')}
                    className={`p-1.5 ${
                      catalogView === 'list'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Catalog Items */}
            {catalogView === 'cards' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {catalogItems.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleSelectCatalogProduct(prod)}
                    className="text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-all flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {prod.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 truncate">
                        {prod.sell_by_measure ? 'por m²' : prod.unit_label}
                      </span>
                      <span className="font-bold text-indigo-500 dark:text-indigo-400 tabular-nums">
                        {formatBRL(prod.sale_price)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-60 overflow-y-auto">
                {catalogItems.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleSelectCatalogProduct(prod)}
                    className="w-full flex items-center justify-between py-2 px-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left rounded-lg"
                  >
                    <div>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {prod.name}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-400">
                        {prod.primary_category_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-400 tabular-nums">
                        {formatBRL(prod.sale_price)} / {prod.unit_label}
                      </span>
                      <Plus className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quote Items List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Itens do Orçamento ({items.length})
              </h2>
            </div>

            {items.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-slate-400 text-xs">
                Clique em um produto ou serviço do catálogo acima para adicionar ao orçamento.
              </div>
            ) : (
              items.map((item, idx) => {
                const baseUnitLabel = item.sell_by_measure ? 'm²' : 'Un';
                const pieceCost = item.qty > 0 ? item.total_cost / item.qty : 0;
                const piecePrice = item.qty > 0 ? item.total_price / item.qty : 0;
                const unitProfit = item.unit_price - item.unit_cost;
                const unitMargin = calcMarginOnSale(item.unit_cost, item.unit_price);
                const pieceProfit = piecePrice - pieceCost;
                const pieceMargin = calcMarginOnSale(pieceCost, piecePrice);
                const totalProfit = item.total_price - item.total_cost;
                const totalMargin = calcMarginOnSale(item.total_cost, item.total_price);

                return (
                  <div
                    key={item.local_id || idx}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    {/* Header row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-slate-900 dark:text-white">
                          {idx + 1}. {item.name}
                          {item.variation_label && (
                            <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] bg-purple-500/15 text-purple-400">
                              {item.variation_label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFinishesTargetIdx(idx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 border border-amber-500/25"
                        >
                          <Sparkles className="w-3.5 h-3.5" />+ Acabamentos
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateItem(idx)}
                          title="Duplicar linha"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          title="Remover linha"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Qty / Width / Height / Manual Unit Price */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Qtd (peças)</label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.qty}
                          onChange={(e) => updateItem(idx, { qty: Number(e.target.value) || 1 })}
                          className="w-full px-2.5 py-1.5 rounded-xl text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                      </div>

                      {item.sell_by_measure && (
                        <>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Largura (cm)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={item.width_cm}
                              onChange={(e) =>
                                updateItem(idx, { width_cm: Number(e.target.value) || 0 })
                              }
                              className="w-full px-2.5 py-1.5 rounded-xl text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Altura (cm)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={item.height_cm}
                              onChange={(e) =>
                                updateItem(idx, { height_cm: Number(e.target.value) || 0 })
                              }
                              className="w-full px-2.5 py-1.5 rounded-xl text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Venda ({baseUnitLabel}) R$
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) =>
                            updateItem(idx, { unit_price: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-indigo-500/40 text-indigo-500 dark:text-indigo-400 tabular-nums"
                        />
                      </div>
                    </div>

                    {item.sell_by_measure && (
                      <div className="text-xs font-medium text-cyan-500 dark:text-cyan-400">
                        {formatNumber(item.total_area_m2)} m² no total (
                        {formatNumber(item.area_m2)} m² por peça)
                      </div>
                    )}

                    {/* Applied finishes */}
                    {item.finishes && item.finishes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.finishes.map((f, fIdx) => (
                          <span
                            key={fIdx}
                            className="px-2.5 py-1 rounded-lg text-[11px] bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          >
                            {f.finish_name}: {f.qty_per_piece}/pç ({f.total_qty} total) ={' '}
                            {formatBRL(f.total_price)}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Internal Financial Mini-table (NEVER in PDF) */}
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <table className="w-full text-[11px] tabular-nums">
                        <thead>
                          <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <th className="px-3 py-1.5 text-left font-medium">
                              Resumo Interno (não sai no PDF)
                            </th>
                            <th className="px-3 py-1.5 text-right font-medium">{baseUnitLabel}</th>
                            <th className="px-3 py-1.5 text-right font-medium">Peça</th>
                            <th className="px-3 py-1.5 text-right font-medium">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                          <tr>
                            <td className="px-3 py-1 text-slate-500">Custo</td>
                            <td className="px-3 py-1 text-right text-slate-400">
                              {formatBRL(item.unit_cost)}
                            </td>
                            <td className="px-3 py-1 text-right text-slate-400">
                              {formatBRL(pieceCost)}
                            </td>
                            <td className="px-3 py-1 text-right text-slate-300 font-medium">
                              {formatBRL(item.total_cost)}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1 text-slate-500">Venda</td>
                            <td className="px-3 py-1 text-right text-slate-200">
                              {formatBRL(item.unit_price)}
                            </td>
                            <td className="px-3 py-1 text-right text-slate-200">
                              {formatBRL(piecePrice)}
                            </td>
                            <td className="px-3 py-1 text-right font-bold text-slate-900 dark:text-white">
                              {formatBRL(item.total_price)}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1 text-emerald-500 font-medium">Lucro</td>
                            <td className="px-3 py-1 text-right text-emerald-400">
                              {formatBRL(unitProfit)} ({formatNumber(unitMargin, 0)}%)
                            </td>
                            <td className="px-3 py-1 text-right text-emerald-400">
                              {formatBRL(pieceProfit)} ({formatNumber(pieceMargin, 0)}%)
                            </td>
                            <td className="px-3 py-1 text-right font-bold text-emerald-500">
                              {formatBRL(totalProfit)} ({formatNumber(totalMargin, 1)}%)
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Previews / Mockups */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Prévias / Mockups ("como vai ficar")
                </h3>
                <p className="text-[11px] text-slate-400">
                  As imagens e legendas abaixo serão incluídas no PDF do cliente
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Anexar Imagem
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadPreview}
                  className="hidden"
                />
              </label>
            </div>

            {previews.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {previews.map((p, idx) => (
                  <div
                    key={p.local_id || idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950/50"
                  >
                    <div className="relative h-40 bg-slate-950 flex items-center justify-center">
                      <img
                        src={p.image_url}
                        alt={p.caption}
                        className="max-h-full max-w-full object-contain"
                      />
                      <div className="absolute top-2 right-2 flex gap-1">
                        <button
                          type="button"
                          onClick={() => setAnnotatingIdx(idx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-indigo-600 text-white shadow"
                        >
                          <Pencil className="w-3 h-3" /> Anotar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviews((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 rounded-lg bg-rose-600 text-white shadow"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="p-2 bg-white dark:bg-slate-900">
                      <input
                        type="text"
                        value={p.caption}
                        onChange={(e) => {
                          const next = [...previews];
                          next[idx] = { ...next[idx], caption: e.target.value };
                          setPreviews(next);
                        }}
                        placeholder="Legenda da prévia (ex: Fachada vista frontal)..."
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Observações (Prazos de entrega, condições de instalação)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Prazo de produção 3 dias úteis após aprovação da arte. Instalação inclusa em horário comercial."
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* RIGHT COLUMN (Fixed Details & Totals) */}
        <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            {/* Client */}
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Cliente
              </label>
              <div className="flex gap-2">
                <select
                  value={clientId ?? ''}
                  onChange={(e) =>
                    setClientId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="flex-1 px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="">Cliente Avulso</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.company_name ? `(${c.company_name})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setQuickClientOpen(true)}
                  title="Cadastro rápido de cliente"
                  className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Dates & Status */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data
                </label>
                <input
                  type="date"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Validade
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Status do Orçamento
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="Rascunho">Rascunho</option>
                <option value="Enviado">Enviado</option>
                <option value="Aprovado">Aprovado</option>
                <option value="Em Produção">Em Produção</option>
                <option value="Recusado">Recusado</option>
              </select>
            </div>

            {/* Payment Methods */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Formas de Pagamento
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPaymentMethods((prev) => [...prev, { method: 'PIX', amount: 0 }])
                  }
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  + Adicionar
                </button>
              </div>
              {paymentMethods.map((pm, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={pm.method}
                    onChange={(e) => {
                      const next = [...paymentMethods];
                      next[idx] = { ...next[idx], method: e.target.value };
                      setPaymentMethods(next);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    {PAYMENT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Valor opc."
                    value={pm.amount || ''}
                    onChange={(e) => {
                      const next = [...paymentMethods];
                      next[idx] = { ...next[idx], amount: Number(e.target.value) || 0 };
                      setPaymentMethods(next);
                    }}
                    className="w-24 px-2 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                  {paymentMethods.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentMethods((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={installments}
                    onChange={(e) => setInstallments(Number(e.target.value) || 1)}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={passCardFee}
                      onChange={(e) => setPassCardFee(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    Repassar Taxa (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    disabled={!passCardFee}
                    value={cardFeePercent}
                    onChange={(e) => setCardFeePercent(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-40"
                  />
                </div>
              </div>
            </div>

            {/* Discount & Shipping */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Desconto</label>
                <div className="flex">
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')}
                    className="px-1.5 py-1.5 rounded-l-xl text-xs bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700"
                  >
                    <option value="fixed">R$</option>
                    <option value="percent">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                    className="w-full px-2 py-1.5 rounded-r-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Frete / Deslocamento
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingAmount}
                  onChange={(e) => setShippingAmount(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            {/* Internal Financial Footer Summary */}
            <div className="p-3.5 rounded-xl bg-slate-950 text-slate-100 space-y-2 border border-slate-800">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Subtotal dos Itens</span>
                <span className="tabular-nums">{formatBRL(totals.subtotalPrice)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-xs text-rose-400">
                  <span>Desconto</span>
                  <span className="tabular-nums">- {formatBRL(totals.discountAmount)}</span>
                </div>
              )}
              {totals.cardFeeAmount > 0 && (
                <div className="flex justify-between text-xs text-amber-400">
                  <span>Taxa Maquininha ({cardFeePercent}%)</span>
                  <span className="tabular-nums">{formatBRL(totals.cardFeeAmount)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-800 flex justify-between text-xs text-slate-400">
                <span>Custo Total (Interno)</span>
                <span className="tabular-nums">{formatBRL(totals.totalCost)}</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-400 font-medium">
                <span>Lucro Estimado</span>
                <span className="tabular-nums">
                  {formatBRL(totals.totalProfit)} ({formatNumber(totals.profitMarginPercent, 1)}%)
                </span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex justify-between items-baseline">
                <span className="text-sm font-semibold">Total do Orçamento</span>
                <span className="text-xl font-bold text-cyan-400 tabular-nums">
                  {formatBRL(totals.totalPrice)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveQuote}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : quoteId ? 'Atualizar Orçamento' : 'Salvar Orçamento'}
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <FinishesModal
        open={finishesTargetIdx !== null}
        item={finishesTargetIdx !== null ? items[finishesTargetIdx] : null}
        finishesCatalog={finishesCatalog}
        onClose={() => setFinishesTargetIdx(null)}
        onSave={(finishes) => {
          if (finishesTargetIdx !== null) {
            updateItem(finishesTargetIdx, { finishes });
          }
          setFinishesTargetIdx(null);
        }}
      />

      <VariationsMatrixModal
        open={Boolean(variationProduct)}
        product={variationProduct}
        onClose={() => setVariationProduct(null)}
        onConfirm={handleConfirmVariations}
      />

      <CanvasAnnotatorModal
        open={annotatingIdx !== null}
        imageUrl={annotatingIdx !== null ? previews[annotatingIdx]?.image_url || '' : ''}
        onClose={() => setAnnotatingIdx(null)}
        onSave={(annotatedUrl) => {
          if (annotatingIdx !== null) {
            const next = [...previews];
            next[annotatingIdx] = { ...next[annotatingIdx], image_url: annotatedUrl };
            setPreviews(next);
          }
          setAnnotatingIdx(null);
          showToast('Anotações aplicadas à prévia!');
        }}
      />

      {/* Quick Client Modal */}
      <Modal
        open={quickClientOpen}
        onClose={() => setQuickClientOpen(false)}
        title="Cadastro Rápido de Cliente"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleQuickCreateClient} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nome *</label>
            <input
              required
              value={quickClientForm.name}
              onChange={(e) => setQuickClientForm({ ...quickClientForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Empresa</label>
            <input
              value={quickClientForm.company_name}
              onChange={(e) =>
                setQuickClientForm({ ...quickClientForm, company_name: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">WhatsApp</label>
            <input
              value={quickClientForm.whatsapp}
              onChange={(e) =>
                setQuickClientForm({ ...quickClientForm, whatsapp: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setQuickClientOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-400"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white"
            >
              Salvar Cliente
            </button>
          </div>
        </form>
      </Modal>

      {/* Post-Creation Success Modal */}
      <Modal
        open={Boolean(savedQuoteModal)}
        onClose={() => setSavedQuoteModal(null)}
        title="Orçamento Salvo com Sucesso!"
        maxWidth="max-w-lg"
      >
        {savedQuoteModal && (
          <div className="space-y-5 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {savedQuoteModal.code} — {formatBRL(savedQuoteModal.total_price)}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Cliente: {savedQuoteModal.client_name_snapshot}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              <button
                type="button"
                onClick={() => company && generateQuotePDF(savedQuoteModal, company)}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-sm"
              >
                <Download className="w-4 h-4 shrink-0" />
                Baixar PDF (A4)
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!company) return;
                  const url = generateWhatsAppLink(savedQuoteModal, company);
                  window.open(url, '_blank', 'noopener,noreferrer');
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Enviar no WhatsApp
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!company) return;
                  const txt = generateWhatsAppSummary(savedQuoteModal, company);
                  await navigator.clipboard.writeText(txt);
                  showToast('Resumo copiado para WhatsApp!');
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm"
              >
                <Copy className="w-4 h-4 shrink-0" />
                Copiar Texto
              </button>

              <button
                type="button"
                onClick={handleGenerateOSFromSaved}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm"
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                Transformar em OS
              </button>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSavedQuoteModal(null);
                  setQuoteId(undefined);
                  setQuoteCode('');
                  setItems([]);
                  setPreviews([]);
                  setNotes('');
                  onDoneNavigate('new-quote');
                }}
                className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium"
              >
                <Package className="w-3.5 h-3.5" /> Novo Orçamento
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedQuoteModal(null);
                  onDoneNavigate('quotes');
                }}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200 font-medium"
              >
                Ir para lista de orçamentos <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
