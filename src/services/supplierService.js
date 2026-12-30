import { apiClient } from './apiClient'

export const supplierService = {
  getAll: ({ search } = {}) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : ''
    return apiClient.get(`/api/suppliers${qs}`)
  },
  getById: (id) => apiClient.get(`/api/suppliers/${id}`),
  create: (payload) => apiClient.post('/api/suppliers', payload),
  update: (id, payload) => apiClient.put(`/api/suppliers/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/suppliers/${id}`),
}
