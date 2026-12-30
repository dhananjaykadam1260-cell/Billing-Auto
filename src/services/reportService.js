import { apiClient } from './apiClient'

function dateParams({ fromDate, toDate } = {}) {
  const params = new URLSearchParams()
  if (fromDate) params.set('fromDate', fromDate)
  if (toDate) params.set('toDate', toDate)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const reportService = {
  getSales: (range = {}) => apiClient.get(`/api/reports/sales${dateParams(range)}`),
  getPurchases: (range = {}) => apiClient.get(`/api/reports/purchases${dateParams(range)}`),
  getProfitLoss: (range = {}) => apiClient.get(`/api/reports/profit-loss${dateParams(range)}`),
  getStock: () => apiClient.get('/api/reports/stock'),
  getCustomerOutstanding: () => apiClient.get('/api/reports/customer-outstanding'),
  getSupplierOutstanding: () => apiClient.get('/api/reports/supplier-outstanding'),
  getPayments: (range = {}) => apiClient.get(`/api/reports/payments${dateParams(range)}`),
  getGst: (range = {}) => apiClient.get(`/api/reports/gst${dateParams(range)}`),
  getExpenses: (range = {}) => apiClient.get(`/api/reports/expenses${dateParams(range)}`),
}
