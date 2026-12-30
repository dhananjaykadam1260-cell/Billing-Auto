import { apiClient } from './apiClient'

export const dashboardService = {
  getSummary: () => apiClient.get('/api/dashboard/summary'),
  getSalesPurchases: (days = 7) =>
    apiClient.get(`/api/dashboard/sales-purchases?days=${encodeURIComponent(days)}`),
  getRecentSales: () => apiClient.get('/api/dashboard/recent-sales'),
  getLowStock: () => apiClient.get('/api/dashboard/low-stock'),
}
