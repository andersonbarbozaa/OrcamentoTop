import type {
  Category,
  Client,
  CompanySettings,
  DashboardStats,
  Product,
  Quote,
  QuoteStatus,
  ServiceOrder,
  ServiceOrderStatus,
  User,
} from '../shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error || `Erro HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Dashboard
  getDashboard: () => request<DashboardStats>('/api/dashboard'),

  // Company
  getCompany: () => request<CompanySettings>('/api/company'),
  saveCompany: (data: Partial<CompanySettings>) =>
    request<CompanySettings>('/api/company', { method: 'PUT', body: JSON.stringify(data) }),

  // Clients
  getClients: (q = '') =>
    request<Client[]>(`/api/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createClient: (data: Partial<Client>) =>
    request<Client>('/api/clients', { method: 'POST', body: JSON.stringify(data) }),
  updateClient: (id: number, data: Partial<Client>) =>
    request<Client>(`/api/clients/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteClient: (id: number) =>
    request<{ ok: boolean }>(`/api/clients/${id}`, { method: 'DELETE' }),

  // Categories
  getCategories: () => request<Category[]>('/api/categories'),
  createCategory: (data: Partial<Category>) =>
    request<Category>('/api/categories', { method: 'POST', body: JSON.stringify(data) }),

  // Products
  getProducts: () => request<Product[]>('/api/products'),
  createProduct: (data: Partial<Product>) =>
    request<Product>('/api/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: Partial<Product>) =>
    request<Product>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id: number) =>
    request<{ ok: boolean }>(`/api/products/${id}`, { method: 'DELETE' }),

  // Quotes
  getQuotes: (status = '', q = '') => {
    const params = new URLSearchParams();
    if (status && status !== 'Todos') params.set('status', status);
    if (q) params.set('q', q);
    const qs = params.toString();
    return request<Quote[]>(`/api/quotes${qs ? `?${qs}` : ''}`);
  },
  getQuote: (id: number) => request<Quote>(`/api/quotes/${id}`),
  createQuote: (data: Partial<Quote>) =>
    request<Quote>('/api/quotes', { method: 'POST', body: JSON.stringify(data) }),
  updateQuote: (id: number, data: Partial<Quote>) =>
    request<Quote>(`/api/quotes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateQuoteStatus: (id: number, status: QuoteStatus) =>
    request<Quote>(`/api/quotes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteQuote: (id: number) =>
    request<{ ok: boolean }>(`/api/quotes/${id}`, { method: 'DELETE' }),

  // Service Orders
  getServiceOrders: () => request<ServiceOrder[]>('/api/service-orders'),
  createServiceOrder: (quoteId: number, dueDate = '', productionNotes = '') =>
    request<ServiceOrder>('/api/service-orders', {
      method: 'POST',
      body: JSON.stringify({ quote_id: quoteId, due_date: dueDate, production_notes: productionNotes }),
    }),
  updateServiceOrder: (
    id: number,
    data: { status?: ServiceOrderStatus; due_date?: string; production_notes?: string }
  ) =>
    request<ServiceOrder>(`/api/service-orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Auth & Users
  login: (username: string, password: string) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getUsers: () => request<User[]>('/api/users'),
  createUser: (data: Partial<User> & { password: string }) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: number, data: Partial<User>) =>
    request<User>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  changeUserPassword: (id: number, password: string) =>
    request<{ ok: boolean }>(`/api/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password }),
    }),
  deleteUser: (id: number) =>
    request<{ ok: boolean }>(`/api/users/${id}`, { method: 'DELETE' }),

  // Upload
  uploadImage: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    if (!res.ok) {
      throw new Error('Falha no upload da imagem');
    }
    const json = (await res.json()) as { url: string };
    return json.url;
  },
};
