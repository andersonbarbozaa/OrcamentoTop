import React, { useEffect, useState } from 'react';
import { Save, Upload, Building2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import type { CompanySettings } from '../shared/types';

export const SettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState<CompanySettings>({
    id: 1,
    name: '',
    document: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    logo_url: '',
    pdf_terms: '',
    default_validity_days: 7,
    os_pdf_title: 'ORDEM DE SERVIÇO / PRODUÇÃO',
    os_pdf_show_client_contact: true,
    os_pdf_show_previews: true,
    os_pdf_footer_notes: 'Conferir medidas, material e acabamentos antes de iniciar a produção.',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getCompany()
      .then(setForm)
      .catch((err) => showToast(err.message, 'error'));
  }, [showToast]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.uploadImage(file);
      setForm((prev) => ({ ...prev, logo_url: url }));
      showToast('Logo carregada!');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro no upload', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await api.saveCompany(form);
      setForm(saved);
      showToast('Configurações salvas com sucesso!');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Configurações da Empresa
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Esses dados aparecem no cabeçalho e rodapé dos PDFs gerados para seus clientes
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
      >
        {/* Logo */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            {form.logo_url ? (
              <img src={form.logo_url} alt="Logo" className="w-full h-full object-contain p-1" />
            ) : (
              <Building2 className="w-8 h-8 text-slate-400" />
            )}
          </div>
          <div className="flex-1 space-y-2 w-full">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Logo da Empresa (Upload ou URL)
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Enviar Imagem
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              <input
                type="text"
                value={form.logo_url}
                onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                placeholder="Ou cole a URL da logo..."
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Nome da Empresa *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              CNPJ / CPF
            </label>
            <input
              value={form.document}
              onChange={(e) => setForm({ ...form, document: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              WhatsApp Comercial
            </label>
            <input
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Telefone
            </label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              E-mail
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Validade Padrão do Orçamento (dias)
            </label>
            <input
              type="number"
              min={1}
              value={form.default_validity_days}
              onChange={(e) =>
                setForm({ ...form, default_validity_days: Number(e.target.value) || 7 })
              }
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Endereço Completo
          </label>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Termos e Condições Padrão (PDF do Orçamento)
          </label>
          <textarea
            rows={4}
            value={form.pdf_terms}
            onChange={(e) => setForm({ ...form, pdf_terms: e.target.value })}
            className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        {/* OS PDF Sheet Configuration */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Configuração da Folha PDF — Ordem de Serviço (OS)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personalize a ficha de produção gerada em PDF para sua equipe (sempre oculta valores financeiros)
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Título do Cabeçalho da OS
            </label>
            <input
              value={form.os_pdf_title || ''}
              onChange={(e) => setForm({ ...form, os_pdf_title: e.target.value })}
              placeholder="ORDEM DE SERVIÇO / PRODUÇÃO"
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Incluir Prévias / Mockups
                </div>
                <div className="text-[11px] text-slate-400">Anexa imagens de referência na OS</div>
              </div>
              <input
                type="checkbox"
                checked={form.os_pdf_show_previews}
                onChange={(e) => setForm({ ...form, os_pdf_show_previews: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Mostrar Endereço da Empresa
                </div>
                <div className="text-[11px] text-slate-400">Exibe local no cabeçalho da ficha</div>
              </div>
              <input
                type="checkbox"
                checked={form.os_pdf_show_client_contact}
                onChange={(e) =>
                  setForm({ ...form, os_pdf_show_client_contact: e.target.checked })
                }
                className="w-4 h-4 accent-indigo-600"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Aviso / Rodapé Padrão da Folha de OS
            </label>
            <textarea
              rows={2}
              value={form.os_pdf_footer_notes || ''}
              onChange={(e) => setForm({ ...form, os_pdf_footer_notes: e.target.value })}
              placeholder="Ex: Conferir medidas, material e acabamentos antes de iniciar a produção."
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>
      </form>
    </div>
  );
};
