import { apiClient } from './apiClient'

export const purchaseService = {
  getAll: ({ search, status, fromDate, toDate } = {}) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (status && status !== 'all') params.set('status', status)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    const qs = params.toString()
    return apiClient.get(`/api/purchases${qs ? `?${qs}` : ''}`)
  },
  getById: (id) => apiClient.get(`/api/purchases/${id}`),
  create: (payload) => apiClient.post('/api/purchases', payload),
  update: (id, payload) => apiClient.put(`/api/purchases/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/purchases/${id}`),
  recordPayment: (id, payload) => apiClient.post(`/api/purchases/${id}/payments`, payload),
}
