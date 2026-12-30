import { apiClient } from './apiClient'

export const googleContactsService = {
  getStatus: () => apiClient.get('/api/google/status'),
  getConnectUrl: () => apiClient.get('/api/google/oauth/connect'),
  disconnect: () => apiClient.post('/api/google/disconnect'),
  syncCustomer: (id) => apiClient.post(`/api/google/customers/${id}/sync`),
  syncPending: () => apiClient.post('/api/google/customers/sync-pending'),
}
