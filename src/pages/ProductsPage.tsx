import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Upload,
  Ruler,
  Sparkles,
  Grid3X3,
  Layers,
  Package,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  calcMarginOnSale,
  calcMarkupFromSale,
  calcSaleFromMarkup,
  formatBRL,
  formatNumber,
} from '../lib/format';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import type { Category, Product, ProductComponent, ProductVariation } from '../shared/types';

const MARGIN_SHORTCUTS = [30, 50, 65, 80, 100];

const emptyProduct = (): Partial<Product> => ({
  name: '',
  sku: '',
  item_type: 'product',
  primary_category_id: null,
  category_ids: [],
  image_url: '',
  status: 'active',
  cost_price: 0,
  sale_price: 0,
  markup_percent: 100,
  sell_by_measure: false,
  is_finish: false,
  has_variations: false,
  track_stock: false,
  stock_qty: 0,
  unit_label: 'un',
  notes: '',
  variations: [],
  components: [],
});

export const ProductsPage: React.FC = () => {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<Partial<Product>>(emptyProduct());
  const [useFichaTecnica, setUseFichaTecnica] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([api.getProducts(), api.getCategories()]);
      setProducts(prods);
      setCategories(cats);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar produtos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    const firstCat = categories[0]?.id || null;
    setForm({
      ...emptyProduct(),
      primary_category_id: firstCat,
      category_ids: firstCat ? [firstCat] : [],
    });
    setUseFichaTecnica(false);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm({
      ...p,
      variations: p.variations ? [...p.variations] : [],
      components: p.components ? [...p.components] : [],
    });
    setUseFichaTecnica((p.components?.length || 0) > 0);
    setModalOpen(true);
  };

  // Bidirectional Pricing Handlers
  const handleCostChange = (newCost: number) => {
    const cost = Math.max(0, newCost);
    const markup = form.markup_percent ?? 0;
    const sale = calcSaleFromMarkup(cost, markup);
    setForm((prev) => ({ ...prev, cost_price: cost, sale_price: sale }));
  };

  const handleMarkupChange = (newMarkup: number) => {
    const cost = form.cost_price ?? 0;
    const sale = calcSaleFromMarkup(cost, newMarkup);
    setForm((prev) => ({ ...prev, markup_percent: newMarkup, sale_price: sale }));
  };

  const handleSaleChange = (newSale: number) => {
    const sale = Math.max(0, newSale);
    const cost = form.cost_price ?? 0;
    const markup = calcMarkupFromSale(cost, sale);
    setForm((prev) => ({ ...prev, sale_price: sale, markup_percent: markup }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.uploadImage(file);
      setForm((prev) => ({ ...prev, image_url: url }));
      showToast('Imagem enviada!');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro no upload', 'error');
    }
  };

  // Category multi-select
  const toggleCategory = (catId: number) => {
    const current = form.category_ids || [];
    const exists = current.includes(catId);
    const next = exists ? current.filter((id) => id !== catId) : [...current, catId];
    let primary = form.primary_category_id;
    if (!exists && !primary) primary = catId;
    if (exists && primary === catId) primary = next[0] || null;
    setForm({ ...form, category_ids: next, primary_category_id: primary });
  };

  // Variations CRUD in modal
  const addVariation = () => {
    const vars = [...(form.variations || [])];
    vars.push({
      color: '',
      thickness: '',
      size: '',
      sku_suffix: '',
      cost_price: null,
      sale_price: null,
      stock_qty: 0,
    });
    setForm({ ...form, variations: vars });
  };

  const updateVariation = (idx: number, patch: Partial<ProductVariation>) => {
    const vars = [...(form.variations || [])];
    vars[idx] = { ...vars[idx], ...patch };
    setForm({ ...form, variations: vars });
  };

  const removeVariation = (idx: number) => {
    const vars = [...(form.variations || [])];
    vars.splice(idx, 1);
    setForm({ ...form, variations: vars });
  };

  // Ficha Técnica (Linked components)
  const recalcFromComponents = (comps: ProductComponent[]) => {
    let totalCost = 0;
    let totalSale = 0;
    for (const c of comps) {
      const target = products.find((p) => p.id === c.component_product_id);
      if (target) {
        totalCost += target.cost_price * c.qty;
        totalSale += target.sale_price * c.qty;
      }
    }
    const markup = calcMarkupFromSale(totalCost, totalSale);
    setForm((prev) => ({
      ...prev,
      components: comps,
      cost_price: Number(totalCost.toFixed(2)),
      sale_price: Number(totalSale.toFixed(2)),
      markup_percent: markup,
    }));
  };

  const addComponent = () => {
    const available = products.filter((p) => p.id !== form.id);
    if (available.length === 0) return;
    const first = available[0];
    const comps: ProductComponent[] = [
      ...(form.components || []),
      {
        component_product_id: first.id,
        component_name: first.name,
        component_cost_price: first.cost_price,
        component_sale_price: first.sale_price,
        qty: 1,
      },
    ];
    recalcFromComponents(comps);
  };

  const updateComponent = (idx: number, patch: Partial<ProductComponent>) => {
    const comps = [...(form.components || [])];
    comps[idx] = { ...comps[idx], ...patch };
    recalcFromComponents(comps);
  };

  const removeComponent = (idx: number) => {
    const comps = [...(form.components || [])];
    comps.splice(idx, 1);
    recalcFromComponents(comps);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        components: useFichaTecnica ? form.components : [],
      };
      if (form.id) {
        await api.updateProduct(form.id, payload);
        showToast('Produto atualizado!');
      } else {
        await api.createProduct(payload);
        showToast('Produto cadastrado!');
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar produto', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Excluir este produto?')) return;
    try {
      await api.deleteProduct(id);
      showToast('Produto excluído!');
      load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir', 'error');
    }
  };

  const filtered = products.filter((p) => {
    const term = search.trim().toLowerCase();
    const matchSearch =
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.sku.toLowerCase().includes(term) ||
      (p.primary_category_name || '').toLowerCase().includes(term);

    const matchCat =
      filterCat === 'all' ||
      p.primary_category_id === Number(filterCat) ||
      p.category_ids.includes(Number(filterCat));

    const matchMode =
      filterMode === 'all' ||
      (filterMode === 'm2' && p.sell_by_measure) ||
      (filterMode === 'finish' && p.is_finish) ||
      (filterMode === 'service' && p.item_type === 'service') ||
      (filterMode === 'variations' && p.has_variations);

    return matchSearch && matchCat && matchMode;
  });

  const unitProfit = (form.sale_price || 0) - (form.cost_price || 0);
  const marginOnSale = calcMarginOnSale(form.cost_price || 0, form.sale_price || 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Produtos, Serviços & Acabamentos
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Catálogo com precificação bidirecional, m², grade de variações e ficha técnica
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20"
        >
          <Plus className="w-4 h-4" />
          Novo Item
        </button>
      </div>

      {/* Compact Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, SKU ou categoria..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="all">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="all">Todos os tipos</option>
          <option value="m2">Por m²</option>
          <option value="finish">Acabamentos</option>
          <option value="variations">Com Variações</option>
          <option value="service">Serviços</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Carregando catálogo...</div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Produto / Serviço</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Modos</th>
                  <th className="px-4 py-3 font-medium text-right">Custo</th>
                  <th className="px-4 py-3 font-medium text-right">Venda</th>
                  <th className="px-4 py-3 font-medium text-right">Lucro</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((p) => {
                  const profit = p.sale_price - p.cost_price;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setPreviewProduct(p)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                              <span>{p.name}</span>
                              {p.status === 'inactive' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                                  Inativo
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {p.sku || 'Sem SKU'} • {p.unit_label}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-300">
                        {p.primary_category_name || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {p.sell_by_measure && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-cyan-500/15 text-cyan-400 border border-cyan-500/20">
                              <Ruler className="w-3 h-3" /> m²
                            </span>
                          )}
                          {p.is_finish && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-400 border border-amber-500/20">
                              <Sparkles className="w-3 h-3" /> Acabamento
                            </span>
                          )}
                          {p.has_variations && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-purple-500/15 text-purple-400 border border-purple-500/20">
                              <Grid3X3 className="w-3 h-3" /> {p.variations?.length || 0} var.
                            </span>
                          )}
                          {(p.components?.length || 0) > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                              <Layers className="w-3 h-3" /> Ficha ({p.components?.length})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-500 dark:text-slate-400">
                        {formatBRL(p.cost_price)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatBRL(p.sale_price)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-500 font-medium">
                        {formatBRL(profit)}
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar Produto / Serviço' : 'Novo Produto / Serviço'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {/* Basic Info + Image */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
              {form.image_url ? (
                <img src={form.image_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <Package className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Nome do Item *
                </label>
                <input
                  required
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  SKU / Código
                </label>
                <input
                  value={form.sku || ''}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Tipo
                  </label>
                  <select
                    value={form.item_type}
                    onChange={(e) =>
                      setForm({ ...form, item_type: e.target.value as 'product' | 'service' })
                    }
                    className="w-full px-2.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="product">Produto</option>
                    <option value="service">Serviço</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full px-2.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="active">Ativo</option>
                    <option value="inactive">Inativo</option>
                  </select>
                </div>
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Foto
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <input
                  value={form.image_url || ''}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  placeholder="Ou URL da imagem..."
                  className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Categories */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Categorias (clique para marcar; selecione a principal ao lado)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {categories.map((cat) => {
                const selected = (form.category_ids || []).includes(cat.id);
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
            {(form.category_ids?.length || 0) > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Categoria Principal:</span>
                <select
                  value={form.primary_category_id || ''}
                  onChange={(e) =>
                    setForm({ ...form, primary_category_id: Number(e.target.value) || null })
                  }
                  className="px-2.5 py-1 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {categories
                    .filter((c) => form.category_ids?.includes(c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* Bidirectional Pricing */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Precificação Bidirecional {form.sell_by_measure ? '(por m²)' : '(por unidade)'}
              </span>
              <div className="flex items-center gap-1">
                {MARGIN_SHORTCUTS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleMarkupChange(m)}
                    className="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 border border-indigo-500/20"
                  >
                    +{m}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Preço de Custo (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.cost_price ?? 0}
                  onChange={(e) => handleCostChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Margem sobre Custo (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.markup_percent ?? 0}
                  onChange={(e) => handleMarkupChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Preço de Venda (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.sale_price ?? 0}
                  onChange={(e) => handleSaleChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 border border-indigo-500/50 text-indigo-600 dark:text-indigo-400 tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <div className="text-slate-500 dark:text-slate-400">
                Lucro por unidade:{' '}
                <strong className="text-emerald-500 tabular-nums">{formatBRL(unitProfit)}</strong>
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Margem sobre a venda:{' '}
                <strong className="text-cyan-400 tabular-nums">{formatNumber(marginOnSale)}%</strong>
              </div>
            </div>
          </div>

          {/* 4 Mode Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Vender por medida (m²)
                </div>
                <div className="text-[11px] text-slate-400">Calcula por Largura x Altura</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.sell_by_measure)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sell_by_measure: e.target.checked,
                    unit_label: e.target.checked ? 'm²' : 'un',
                  })
                }
                className="w-4 h-4 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  É acabamento
                </div>
                <div className="text-[11px] text-slate-400">Aparece no modal +Acabamentos</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.is_finish)}
                onChange={(e) => setForm({ ...form, is_finish: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Tem variações (Grade)
                </div>
                <div className="text-[11px] text-slate-400">Cor / Espessura / Tamanho</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.has_variations)}
                onChange={(e) => setForm({ ...form, has_variations: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Ficha Técnica (Composição)
                </div>
                <div className="text-[11px] text-slate-400">Soma custo/venda de outros itens</div>
              </div>
              <input
                type="checkbox"
                checked={useFichaTecnica}
                onChange={(e) => setUseFichaTecnica(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>
          </div>

          {/* Variations Table */}
          {form.has_variations && (
            <div className="p-4 rounded-2xl border border-purple-500/30 bg-purple-500/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-purple-400 uppercase">
                  Grade de Variações
                </span>
                <button
                  type="button"
                  onClick={addVariation}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-purple-600 text-white hover:bg-purple-500"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar Variação
                </button>
              </div>
              <div className="space-y-2">
                {(form.variations || []).map((v, idx) => (
                  <div key={idx} className="grid grid-cols-6 gap-2 items-center">
                    <input
                      placeholder="Cor"
                      value={v.color}
                      onChange={(e) => updateVariation(idx, { color: e.target.value })}
                      className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      placeholder="Espessura"
                      value={v.thickness}
                      onChange={(e) => updateVariation(idx, { thickness: e.target.value })}
                      className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      placeholder="Tamanho"
                      value={v.size}
                      onChange={(e) => updateVariation(idx, { size: e.target.value })}
                      className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Custo opc."
                      value={v.cost_price ?? ''}
                      onChange={(e) =>
                        updateVariation(idx, {
                          cost_price: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Venda opc."
                      value={v.sale_price ?? ''}
                      onChange={(e) =>
                        updateVariation(idx, {
                          sale_price: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="px-2 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariation(idx)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg justify-self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ficha Técnica */}
          {useFichaTecnica && (
            <div className="p-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-400 uppercase">
                  Ficha Técnica (Produtos/Serviços Vinculados)
                </span>
                <button
                  type="button"
                  onClick={addComponent}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-500"
                >
                  <Plus className="w-3.5 h-3.5" /> Vincular Item
                </button>
              </div>
              <div className="space-y-2">
                {(form.components || []).map((comp, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={comp.component_product_id}
                      onChange={(e) =>
                        updateComponent(idx, { component_product_id: Number(e.target.value) })
                      }
                      className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      {products
                        .filter((p) => p.id !== form.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Custo: {formatBRL(p.cost_price)} | Venda:{' '}
                            {formatBRL(p.sale_price)})
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={comp.qty}
                      onChange={(e) => updateComponent(idx, { qty: Number(e.target.value) || 1 })}
                      className="w-20 px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => removeComponent(idx)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Descritivo / Observações
            </label>
            <textarea
              rows={3}
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Detalhes técnicos, especificações, materiais inclusos..."
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Salvar Item
            </button>
          </div>
        </form>
      </Modal>
      {/* Product Detail Preview Modal */}
      <Modal
        open={Boolean(previewProduct)}
        onClose={() => setPreviewProduct(null)}
        title={previewProduct ? previewProduct.name : ''}
        subtitle={
          previewProduct
            ? `${previewProduct.item_type === 'service' ? 'Serviço' : 'Produto'} • SKU: ${
                previewProduct.sku || 'Sem SKU'
              } • Unidade: ${previewProduct.unit_label}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {previewProduct && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                {previewProduct.image_url ? (
                  <img
                    src={previewProduct.image_url}
                    alt={previewProduct.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-8 h-8 text-slate-400" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      previewProduct.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-500/15 text-slate-400 border border-slate-500/20'
                    }`}
                  >
                    {previewProduct.status === 'active' ? 'Ativo' : 'Inativo'}
                  </span>
                  {previewProduct.primary_category_name && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {previewProduct.primary_category_name}
                    </span>
                  )}
                  {previewProduct.sell_by_measure && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-cyan-500/15 text-cyan-400 border border-cyan-500/20">
                      <Ruler className="w-3 h-3" /> Por m²
                    </span>
                  )}
                  {previewProduct.is_finish && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-amber-500/15 text-amber-400 border border-amber-500/20">
                      <Sparkles className="w-3 h-3" /> Acabamento
                    </span>
                  )}
                  {previewProduct.has_variations && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-purple-500/15 text-purple-400 border border-purple-500/20">
                      <Grid3X3 className="w-3 h-3" /> {previewProduct.variations?.length || 0} var.
                    </span>
                  )}
                  {(previewProduct.components?.length || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                      <Layers className="w-3 h-3" /> Ficha Técnica
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <div className="text-[11px] text-slate-400">Custo</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatBRL(previewProduct.cost_price)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <div className="text-[11px] text-slate-400">Markup</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatNumber(previewProduct.markup_percent, 1)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <div className="text-[11px] text-slate-400">Preço de Venda</div>
                    <div className="text-sm font-bold text-indigo-500 dark:text-indigo-400 tabular-nums">
                      {formatBRL(previewProduct.sale_price)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <div className="text-[11px] text-slate-400">Lucro Unit.</div>
                    <div className="text-sm font-semibold text-emerald-500 tabular-nums">
                      {formatBRL(previewProduct.sale_price - previewProduct.cost_price)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Descritivo / Observações
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                {previewProduct.notes?.trim()
                  ? previewProduct.notes
                  : 'Nenhum descritivo ou observação cadastrada para este item.'}
              </p>
            </div>

            {previewProduct.has_variations &&
              previewProduct.variations &&
              previewProduct.variations.length > 0 && (
                <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/5 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-purple-400">
                    Grade de Variações ({previewProduct.variations.length})
                  </div>
                  <div className="space-y-1.5">
                    {previewProduct.variations.map((v, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {[v.color, v.thickness, v.size].filter(Boolean).join(' • ') ||
                            `Variação ${idx + 1}`}
                        </div>
                        <div className="flex items-center gap-3 tabular-nums text-slate-500 dark:text-slate-400">
                          <span>
                            Custo:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {formatBRL(v.cost_price ?? previewProduct.cost_price)}
                            </strong>
                          </span>
                          <span>
                            Venda:{' '}
                            <strong className="text-indigo-500 dark:text-indigo-400">
                              {formatBRL(v.sale_price ?? previewProduct.sale_price)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {previewProduct.components && previewProduct.components.length > 0 && (
              <div className="p-3.5 rounded-xl border border-indigo-500/30 bg-indigo-500/5 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                  Ficha Técnica / Composição ({previewProduct.components.length})
                </div>
                <div className="space-y-1.5">
                  {previewProduct.components.map((comp, idx) => {
                    const target = products.find((item) => item.id === comp.component_product_id);
                    const compName = comp.component_name || target?.name || `Item #${comp.component_product_id}`;
                    const unitCost = comp.component_cost_price ?? target?.cost_price ?? 0;
                    const unitSale = comp.component_sale_price ?? target?.sale_price ?? 0;
                    return (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {comp.qty}× {compName}
                        </div>
                        <div className="flex items-center gap-3 tabular-nums text-slate-500 dark:text-slate-400">
                          <span>Custo: {formatBRL(unitCost * comp.qty)}</span>
                          <span className="text-indigo-500 dark:text-indigo-400 font-semibold">
                            Venda: {formatBRL(unitSale * comp.qty)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  const item = previewProduct;
                  setPreviewProduct(null);
                  openEdit(item);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                <Edit3 className="w-4 h-4" />
                Editar Item
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
