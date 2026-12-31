import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('ams_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        localStorage.removeItem('ams_token');
        localStorage.removeItem('ams_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth API
export const authAPI = {
  login: (email: string, password: string) => api.post('/api/auth/login', { email, password }),
  register: (data: any) => api.post('/api/auth/register', data),
  logout: () => api.post('/api/auth/logout'),
  getMe: () => api.get('/api/auth/me'),
};

// Dashboard API
export const dashboardAPI = {
  getSummary: (params?: any) => api.get('/api/dashboard/summary', { params }),
  getMonthlyCollection: (year: number, propertyId?: string) => api.get('/api/dashboard/chart/monthly-collection', { params: { year, propertyId } }),
  getOutstandingByProperty: () => api.get('/api/dashboard/chart/outstanding-by-property'),
  getOccupancy: () => api.get('/api/dashboard/chart/occupancy'),
  getArrearsAgeing: () => api.get('/api/dashboard/chart/arrears-ageing'),
  getIncomeVsExpenses: (year: number) => api.get('/api/dashboard/chart/income-vs-expenses', { params: { year } }),
  getPaymentRegister: (params: any) => api.get('/api/dashboard/payment-register', { params }),
};

// Properties API
export const propertiesAPI = {
  list: (params?: any) => api.get('/api/properties', { params }),
  get: (id: string) => api.get(`/api/properties/${id}`),
  create: (data: any) => api.post('/api/properties', data),
  update: (id: string, data: any) => api.put(`/api/properties/${id}`, data),
  delete: (id: string) => api.delete(`/api/properties/${id}`),
};

// Apartments API
export const apartmentsAPI = {
  list: (params?: any) => api.get('/api/apartments', { params }),
  get: (id: string) => api.get(`/api/apartments/${id}`),
  create: (data: any) => api.post('/api/apartments', data),
  update: (id: string, data: any) => api.put(`/api/apartments/${id}`, data),
  delete: (id: string) => api.delete(`/api/apartments/${id}`),
};

// Tenants API
export const tenantsAPI = {
  list: (params?: any) => api.get('/api/tenants', { params }),
  get: (id: string) => api.get(`/api/tenants/${id}`),
  create: (data: any) => api.post('/api/tenants', data),
  update: (id: string, data: any) => api.put(`/api/tenants/${id}`, data),
  checkIn: (id: string, data: any) => api.post(`/api/tenants/${id}/check-in`, data),
  checkOut: (id: string, data: any) => api.post(`/api/tenants/${id}/check-out`, data),
  getStatement: (id: string, params?: any) => api.get(`/api/tenants/${id}/statement`, { params }),
};

// Invoices API
export const invoicesAPI = {
  list: (params?: any) => api.get('/api/invoices', { params }),
  get: (id: string) => api.get(`/api/invoices/${id}`),
  create: (data: any) => api.post('/api/invoices', data),
  generateMonthly: (data: any) => api.post('/api/invoices/generate-monthly', data),
  markOverdue: () => api.post('/api/invoices/mark-overdue'),
};

// Payments API
export const paymentsAPI = {
  list: (params?: any) => api.get('/api/payments', { params }),
  get: (id: string) => api.get(`/api/payments/${id}`),
  create: (data: any) => api.post('/api/payments', data),
  reverse: (id: string, reason: string) => api.post(`/api/payments/${id}/reverse`, { reason }),
  getAllocations: (id: string) => api.get(`/api/payments/${id}/allocations`),
};

// M-Pesa API
export const mpesaAPI = {
  getTransactions: (params?: any) => api.get('/api/mpesa/transactions', { params }),
  getUnallocated: (params?: any) => api.get('/api/mpesa/unallocated', { params }),
  allocateUnallocated: (id: string, tenantId: string) => api.post(`/api/mpesa/unallocated/${id}/allocate`, { tenant_id: tenantId }),
  stkPush: (data: any) => api.post('/api/mpesa/stk-push', data),
  getAccounts: () => api.get('/api/mpesa/accounts'),
  createAccount: (data: any) => api.post('/api/mpesa/accounts', data),
  registerUrls: (data?: any) => api.post('/api/mpesa/register-urls', data || {}),
};

// Landlords API
export const landlordsAPI = {
  list: (params?: any) => api.get('/api/landlords', { params }),
  get: (id: string) => api.get(`/api/landlords/${id}`),
  create: (data: any) => api.post('/api/landlords', data),
  update: (id: string, data: any) => api.put(`/api/landlords/${id}`, data),
  delete: (id: string) => api.delete(`/api/landlords/${id}`),
};

// Expenses API
export const expensesAPI = {
  list: (params?: any) => api.get('/api/expenses', { params }),
  get: (id: string) => api.get(`/api/expenses/${id}`),
  create: (data: any) => api.post('/api/expenses', data),
  approve: (id: string) => api.post(`/api/expenses/${id}/approve`),
  getCategories: () => api.get('/api/expenses/categories/list'),
};

// Users API
export const usersAPI = {
  list: (params?: any) => api.get('/api/users', { params }),
  get: (id: string) => api.get(`/api/users/${id}`),
  getRoles: () => api.get('/api/users/roles/list'),
  assignRole: (userId: string, roleId: number) => api.post(`/api/users/${userId}/roles`, { role_id: roleId }),
  removeRole: (userId: string, roleId: number) => api.delete(`/api/users/${userId}/roles/${roleId}`),
};

// Settings API
export const settingsAPI = {
  list: () => api.get('/api/settings'),
  update: (key: string, value: any) => api.put(`/api/settings/${key}`, { value }),
};

// Audit logs API
export const auditAPI = {
  list: (params?: any) => api.get('/api/audit-logs', { params }),
};

// Reports API
export const reportsAPI = {
  rentCollection: (params?: any) => api.get('/api/reports/rent-collection', { params }),
  outstanding: (params?: any) => api.get('/api/reports/outstanding', { params }),
  occupancy: () => api.get('/api/reports/occupancy'),
  exportExcel: (type: string, params?: any) => api.get(`/api/reports/export/excel/${type}`, { params, responseType: 'blob' }),
};
