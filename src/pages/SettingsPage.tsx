import React, { useEffect, useState } from 'react';
import {
  Save,
  Upload,
  Building2,
  ClipboardList,
  Users,
  Plus,
  Edit3,
  KeyRound,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import type { CompanySettings, User } from '../shared/types';

type SettingsTab = 'company' | 'os-pdf' | 'users';

interface SettingsPageProps {
  currentUser: User;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ currentUser }) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsTab>('company');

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

  // Users state
  const [users, setUsers] = useState<User[]>([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<User> & { password?: string }>({});
  const [passwordModalUser, setPasswordModalUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const loadCompany = () => {
    api
      .getCompany()
      .then(setForm)
      .catch((err) => showToast(err.message, 'error'));
  };

  const loadUsers = () => {
    api
      .getUsers()
      .then(setUsers)
      .catch((err) => showToast(err.message, 'error'));
  };

  useEffect(() => {
    loadCompany();
    loadUsers();
  }, []);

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

  const handleSubmitCompany = async (e: React.FormEvent) => {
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

  const handleOpenNewUser = () => {
    setEditingUser({
      name: '',
      username: '',
      email: '',
      role: 'Vendedor',
      password: '',
      active: true,
    });
    setUserModalOpen(true);
  };

  const handleEditUser = (u: User) => {
    setEditingUser({ ...u });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser.id) {
        await api.updateUser(editingUser.id, editingUser);
        showToast('Usuário atualizado!');
      } else {
        await api.createUser({
          ...editingUser,
          password: editingUser.password || '',
        });
        showToast('Usuário criado!');
      }
      setUserModalOpen(false);
      loadUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar usuário', 'error');
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser) return;
    try {
      await api.changeUserPassword(passwordModalUser.id, newPassword);
      showToast(`Senha de ${passwordModalUser.name} atualizada!`);
      setPasswordModalUser(null);
      setNewPassword('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao alterar senha', 'error');
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (!confirm(`Deseja excluir o usuário "${u.name}"?`)) return;
    try {
      await api.deleteUser(u.id);
      showToast('Usuário excluído!');
      loadUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir', 'error');
    }
  };

  const isMaster = currentUser.is_master || currentUser.role.toLowerCase() === 'administrador';

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'company', label: 'Empresa & PDF Orçamento', icon: Building2 },
    { id: 'os-pdf', label: 'Folha OS (PDF)', icon: ClipboardList },
    { id: 'users', label: 'Usuários & Acesso', icon: Users },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Configurações</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Gerencie dados da empresa, layout das folhas PDF e usuários do sistema
        </p>
      </div>

      {/* Sub-menus */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMPANY & QUOTE PDF */}
      {activeTab === 'company' && (
        <form
          onSubmit={handleSubmitCompany}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
        >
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
      )}

      {/* TAB 2: SERVICE ORDER PDF SHEET */}
      {activeTab === 'os-pdf' && (
        <form
          onSubmit={handleSubmitCompany}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Folha da Ordem de Serviço (Quadro Meia Folha A4)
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
                <div className="text-[11px] text-slate-400">Anexa imagens em página extra na OS</div>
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
                <div className="text-[11px] text-slate-400">Exibe local no quadro da ficha</div>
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
              rows={3}
              value={form.os_pdf_footer_notes || ''}
              onChange={(e) => setForm({ ...form, os_pdf_footer_notes: e.target.value })}
              placeholder="Ex: Conferir medidas, material e acabamentos antes de iniciar a produção."
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar Folha OS'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: USERS & PERMISSIONS */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Usuários do Sistema
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Admin Master pode criar novos usuários, definir cargos e alterar senhas
              </p>
            </div>
            {isMaster && (
              <button
                type="button"
                onClick={handleOpenNewUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20"
              >
                <Plus className="w-4 h-4" /> Novo Usuário
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Nome</th>
                    <th className="px-4 py-3 font-medium">Login</th>
                    <th className="px-4 py-3 font-medium">E-mail</th>
                    <th className="px-4 py-3 font-medium">Cargo</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    {isMaster && <th className="px-4 py-3 font-medium text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white flex items-center gap-2">
                        {u.is_master && (
                          <span title="Usuário Master">
                            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                          </span>
                        )}
                        {u.name}
                      </td>
                      <td className="px-4 py-3 text-indigo-400 font-mono text-xs">{u.username}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                        {u.email || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium ${
                            u.active
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {u.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      {isMaster && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPasswordModalUser(u);
                                setNewPassword('');
                              }}
                              title="Alterar Senha"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditUser(u)}
                              title="Editar Usuário"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {!u.is_master && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                title="Excluir Usuário"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* User Create/Edit Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser.id ? 'Editar Usuário' : 'Novo Usuário'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveUser} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nome Completo *</label>
            <input
              required
              value={editingUser.name || ''}
              onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Login *</label>
            <input
              required
              value={editingUser.username || ''}
              onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">E-mail</label>
            <input
              type="email"
              value={editingUser.email || ''}
              onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cargo *</label>
            <select
              value={editingUser.role || 'Vendedor'}
              onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="Administrador">Administrador</option>
              <option value="Vendedor">Vendedor</option>
              <option value="Orçamentista">Orçamentista</option>
              <option value="Produção">Produção</option>
              <option value="Arte Final">Arte Final</option>
            </select>
          </div>
          {!editingUser.id && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Senha Inicial *</label>
              <input
                required
                type="password"
                minLength={4}
                value={editingUser.password || ''}
                onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
          )}
          <label className="flex items-center gap-2 text-xs text-slate-400 pt-1">
            <input
              type="checkbox"
              checked={editingUser.active !== false}
              onChange={(e) => setEditingUser({ ...editingUser, active: e.target.checked })}
              className="accent-indigo-600"
            />
            Usuário ativo
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-400"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white"
            >
              Salvar
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Change Password Modal */}
      <Modal
        open={Boolean(passwordModalUser)}
        onClose={() => setPasswordModalUser(null)}
        title={passwordModalUser ? `Alterar Senha — ${passwordModalUser.name}` : ''}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nova Senha *</label>
            <input
              required
              type="password"
              minLength={4}
              autoFocus
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasswordModalUser(null)}
              className="px-4 py-2 rounded-xl text-sm text-slate-400"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white"
            >
              Atualizar Senha
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
