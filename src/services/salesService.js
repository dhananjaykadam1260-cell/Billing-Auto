import { apiClient } from './apiClient'

export const salesService = {
  getAll: ({ search, status, gstFilter, fromDate, toDate } = {}) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (status && status !== 'all') params.set('status', status)
    if (gstFilter && gstFilter !== 'all') params.set('gstFilter', gstFilter)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    const qs = params.toString()
    return apiClient.get(`/api/sales${qs ? `?${qs}` : ''}`)
  },
  getNextInvoiceNo: () => apiClient.get('/api/sales/next-invoice-no'),
  getById: (id) => apiClient.get(`/api/sales/${id}`),
  create: (payload) => apiClient.post('/api/sales', payload),
  update: (id, payload) => apiClient.put(`/api/sales/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/sales/${id}`),
  recordPayment: (id, payload) => apiClient.post(`/api/sales/${id}/payments`, payload),
}
