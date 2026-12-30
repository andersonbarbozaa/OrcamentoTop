import React, { useEffect, useState } from 'react';
import { Plus, Search, Trash2, Phone, Building2, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import type { Client } from '../shared/types';

const emptyClient: Partial<Client> = {
  name: '',
  company_name: '',
  document: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  notes: '',
};

export const ClientsPage: React.FC = () => {
  const { showToast } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [form, setForm] = useState<Partial<Client>>(emptyClient);
  const [initialForm, setInitialForm] = useState<Partial<Client>>(emptyClient);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const load = async (q = '') => {
    setLoading(true);
    try {
      const data = await api.getClients(q);
      setClients(data);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar clientes', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleOpenNew = () => {
    const fresh = { ...emptyClient };
    setForm(fresh);
    setInitialForm(fresh);
    setConfirmDiscardOpen(false);
    setModalOpen(true);
  };

  const handleOpenClient = (client: Client) => {
    const snapshot = { ...client };
    setForm(snapshot);
    setInitialForm(snapshot);
    setConfirmDiscardOpen(false);
    setModalOpen(true);
  };

  const handleRequestClose = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      setModalOpen(false);
    }
  };

  const handleDiscardChanges = () => {
    setConfirmDiscardOpen(false);
    setModalOpen(false);
  };

  const saveClient = async () => {
    if (!form.name?.trim()) {
      showToast('Informe o nome do cliente.', 'error');
      setConfirmDiscardOpen(false);
      return;
    }
    try {
      if (form.id) {
        await api.updateClient(form.id, form);
        showToast('Cliente atualizado!');
      } else {
        await api.createClient(form);
        showToast('Cliente cadastrado!');
      }
      setConfirmDiscardOpen(false);
      setModalOpen(false);
      load(search);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveClient();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Deseja excluir este cliente?')) return;
    try {
      await api.deleteClient(id);
      showToast('Cliente excluído!');
      setConfirmDiscardOpen(false);
      setModalOpen(false);
      load(search);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Clientes</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gerencie sua carteira de clientes e contatos
          </p>
        </div>
        <button
          onClick={handleOpenNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20"
        >
          <Plus className="w-4 h-4" />
          Novo Cliente
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            load(e.target.value);
          }}
          placeholder="Buscar por nome, empresa, CNPJ ou WhatsApp..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Carregando clientes...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map((c) => (
            <div
              key={c.id}
              onClick={() => handleOpenClient(c)}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                    {c.name}
                  </h3>
                  {c.company_name && (
                    <div className="flex items-center gap-1.5 text-xs text-indigo-500 dark:text-indigo-400 mt-0.5">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{c.company_name}</span>
                    </div>
                  )}
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {(c.whatsapp || c.phone) && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{c.whatsapp || c.phone}</span>
                    </div>
                  )}
                  {c.address && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{c.address}</span>
                    </div>
                  )}
                </div>
              </div>
              {c.document && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                  CPF/CNPJ: {c.document}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={handleRequestClose}
        title={form.id ? 'Detalhes do Cliente' : 'Novo Cliente'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Nome / Contato *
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
                Empresa / Razão Social
              </label>
              <input
                value={form.company_name || ''}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                WhatsApp
              </label>
              <input
                value={form.whatsapp || ''}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                placeholder="(11) 99999-9999"
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                CPF / CNPJ
              </label>
              <input
                value={form.document || ''}
                onChange={(e) => setForm({ ...form, document: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                E-mail
              </label>
              <input
                type="email"
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Telefone Fixo
              </label>
              <input
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Endereço Completo
            </label>
            <input
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Observações
            </label>
            <textarea
              rows={2}
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div>
              {form.id && (
                <button
                  type="button"
                  onClick={() => form.id && handleDelete(form.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-rose-500 hover:bg-rose-500/10 border border-rose-500/20"
                >
                  <Trash2 className="w-4 h-4" />
                  Excluir
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRequestClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar alterações
              </button>
              <button
                type="button"
                onClick={handleRequestClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Fechar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Salvar
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        title="Alterações não salvas"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Você fez alterações nos dados deste cliente que ainda não foram salvas. Deseja salvar o
            que foi feito ou descartar?
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleDiscardChanges}
              className="px-4 py-2 rounded-xl text-sm font-medium text-rose-500 hover:bg-rose-500/10 border border-rose-500/20"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={saveClient}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Salvar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
