import { apiClient } from './apiClient'

export const settingsService = {
  get: () => apiClient.get('/api/settings'),
  update: (payload) => apiClient.put('/api/settings', payload),
}
