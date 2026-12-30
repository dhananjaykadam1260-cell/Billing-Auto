import { apiClient } from './apiClient'

export const expenseService = {
  getAll: ({ search, category, paymentMethod, fromDate, toDate } = {}) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (category && category !== 'all') params.set('category', category)
    if (paymentMethod && paymentMethod !== 'all') params.set('paymentMethod', paymentMethod)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    const qs = params.toString()
    return apiClient.get(`/api/expenses${qs ? `?${qs}` : ''}`)
  },
  getById: (id) => apiClient.get(`/api/expenses/${id}`),
  create: (payload) => apiClient.post('/api/expenses', payload),
  update: (id, payload) => apiClient.put(`/api/expenses/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/expenses/${id}`),
}
