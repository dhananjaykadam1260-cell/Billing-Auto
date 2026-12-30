import { apiClient } from './apiClient'

function dateParams({ fromDate, toDate } = {}) {
  const params = new URLSearchParams()
  if (fromDate) params.set('fromDate', fromDate)
  if (toDate) params.set('toDate', toDate)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const ledgerService = {
  getCustomerLedger: ({ customerId, fromDate, toDate } = {}) => {
    const params = new URLSearchParams()
    if (customerId && customerId !== 'all') params.set('customerId', customerId)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    const qs = params.toString()
    return apiClient.get(`/api/ledger/customer${qs ? `?${qs}` : ''}`)
  },
  getSupplierLedger: ({ supplierId, fromDate, toDate } = {}) => {
    const params = new URLSearchParams()
    if (supplierId && supplierId !== 'all') params.set('supplierId', supplierId)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    const qs = params.toString()
    return apiClient.get(`/api/ledger/supplier${qs ? `?${qs}` : ''}`)
  },
  getCashLedger: (range = {}) => apiClient.get(`/api/ledger/cash${dateParams(range)}`),
  getBankLedger: (range = {}) => apiClient.get(`/api/ledger/bank${dateParams(range)}`),
}
