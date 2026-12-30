import { apiClient } from './apiClient'

export const customerService = {
  getAll: ({ search, balanceFilter } = {}) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (balanceFilter && balanceFilter !== 'all') params.set('balanceFilter', balanceFilter)
    const qs = params.toString()
    return apiClient.get(`/api/customers${qs ? `?${qs}` : ''}`)
  },
  getById: (id) => apiClient.get(`/api/customers/${id}`),
  create: (payload) => apiClient.post('/api/customers', payload),
  update: (id, payload) => apiClient.put(`/api/customers/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/customers/${id}`),
}
