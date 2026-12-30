import { apiClient } from './apiClient'

export const productService = {
  getAll: ({ search, category, lowStock } = {}) => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (category && category !== 'all') params.set('category', category)
    if (lowStock) params.set('lowStock', 'true')
    const qs = params.toString()
    return apiClient.get(`/api/products${qs ? `?${qs}` : ''}`)
  },
  getById: (id) => apiClient.get(`/api/products/${id}`),
  create: (payload) => apiClient.post('/api/products', payload),
  update: (id, payload) => apiClient.put(`/api/products/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/products/${id}`),
  stockIn: (id, payload) => apiClient.post(`/api/products/${id}/stock-in`, payload),
  adjustStock: (id, payload) => apiClient.post(`/api/products/${id}/adjust-stock`, payload),
  getStockMovements: (search) => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : ''
    return apiClient.get(`/api/products/stock-movements${qs}`)
  },
  getProductStockMovements: (id) => apiClient.get(`/api/products/${id}/stock-movements`),
}
