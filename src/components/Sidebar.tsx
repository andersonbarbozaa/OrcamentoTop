import React from 'react';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  ClipboardList,
  Package,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Layers,
  LogOut,
} from 'lucide-react';
import type { User } from '../shared/types';

export type NavRoute =
  | 'dashboard'
  | 'quotes'
  | 'new-quote'
  | 'service-orders'
  | 'products'
  | 'clients'
  | 'settings';

interface SidebarProps {
  active: NavRoute;
  onNavigate: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  currentUser: User;
  onLogout: () => void;
}

const navItems: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-quote', label: 'Novo Orçamento', icon: PlusCircle },
  { id: 'quotes', label: 'Orçamentos', icon: FileText },
  { id: 'service-orders', label: 'Ordens de Serviço', icon: ClipboardList },
  { id: 'products', label: 'Produtos & Serviços', icon: Package },
  { id: 'clients', label: 'Clientes', icon: Users },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  active,
  onNavigate,
  collapsed,
  onToggleCollapse,
  darkMode,
  onToggleTheme,
  currentUser,
  onLogout,
}) => {
  return (
    <aside
      className={`no-print relative flex flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/95 transition-all duration-200 shrink-0 ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {/* Collapse/Expand Button on the divider line */}
      <button
        onClick={onToggleCollapse}
        title={collapsed ? 'Expandir menu' : 'Recolher menu'}
        className="absolute -right-3 top-5 z-20 w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors"
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Brand */}
      <div
        className={`h-16 flex items-center border-b border-slate-200 dark:border-slate-800/80 ${
          collapsed ? 'justify-center px-2' : 'px-3.5'
        }`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shrink-0 shadow-md shadow-indigo-500/20">
            <Layers className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="leading-tight truncate">
              <div className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">
                OrçamentoTop
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Comunicação Visual
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 py-3 px-2.5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
              } ${collapsed ? 'justify-center px-0' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : ''}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Footer / User & Theme Switcher */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800/80 space-y-1">
        {!collapsed && (
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 mb-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {currentUser.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {currentUser.role}
            </div>
          </div>
        )}
        <button
          onClick={onToggleTheme}
          title={darkMode ? 'Mudar para Light Mode' : 'Mudar para Dark Mode'}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          {darkMode ? (
            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500 shrink-0" />
          )}
          {!collapsed && <span>{darkMode ? 'Modo Claro' : 'Modo Escuro'}</span>}
        </button>
        <button
          onClick={onLogout}
          title="Sair"
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-500 hover:bg-rose-500/10 transition-colors ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
      </div>
    </aside>
  );
};
