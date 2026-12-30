import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'
import { useAuth } from './AuthContext'
import { settingsService } from '../services/settingsService'
import { productService } from '../services/productService'
import { customerService } from '../services/customerService'
import { supplierService } from '../services/supplierService'
import { salesService } from '../services/salesService'
import { purchaseService } from '../services/purchaseService'
import { expenseService } from '../services/expenseService'
import { EMPTY_SETTINGS } from '../utils/constants'

const AppDataContext = createContext(null)

function emptyState() {
  return {
    settings: { ...EMPTY_SETTINGS },
    products: [],
    customers: [],
    suppliers: [],
    invoices: [],
    purchases: [],
    expenses: [],
    stockMovements: [],
    nextInvoiceNoPreview: '',
  }
}

export function AppDataProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const [data, setData] = useState(emptyState)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refreshAll = useCallback(async () => {
    if (!isAuthenticated) {
      setData(emptyState())
      setError('')
      return
    }

    setLoading(true)
    setError('')

    const results = await Promise.allSettled([
      settingsService.get(),
      productService.getAll(),
      customerService.getAll(),
      supplierService.getAll(),
      salesService.getAll(),
      purchaseService.getAll(),
      expenseService.getAll(),
      productService.getStockMovements(),
      salesService.getNextInvoiceNo(),
    ])

    const [
      settingsRes,
      productsRes,
      customersRes,
      suppliersRes,
      invoicesRes,
      purchasesRes,
      expensesRes,
      movementsRes,
      nextNoRes,
    ] = results

    const firstRejected = results.find((r) => r.status === 'rejected')
    if (firstRejected) {
      setError(firstRejected.reason?.message || 'Failed to load data from server.')
    }

    setData({
      settings:
        settingsRes.status === 'fulfilled' && settingsRes.value
          ? { ...EMPTY_SETTINGS, ...settingsRes.value }
          : { ...EMPTY_SETTINGS },
      products:
        productsRes.status === 'fulfilled' && Array.isArray(productsRes.value)
          ? productsRes.value
          : [],
      customers:
        customersRes.status === 'fulfilled' && Array.isArray(customersRes.value)
          ? customersRes.value
          : [],
      suppliers:
        suppliersRes.status === 'fulfilled' && Array.isArray(suppliersRes.value)
          ? suppliersRes.value
          : [],
      invoices:
        invoicesRes.status === 'fulfilled' && Array.isArray(invoicesRes.value)
          ? invoicesRes.value
          : [],
      purchases:
        purchasesRes.status === 'fulfilled' && Array.isArray(purchasesRes.value)
          ? purchasesRes.value
          : [],
      expenses:
        expensesRes.status === 'fulfilled' && Array.isArray(expensesRes.value)
          ? expensesRes.value
          : [],
      stockMovements:
        movementsRes.status === 'fulfilled' && Array.isArray(movementsRes.value)
          ? movementsRes.value
          : [],
      nextInvoiceNoPreview:
        nextNoRes.status === 'fulfilled' && nextNoRes.value?.nextInvoiceNo
          ? nextNoRes.value.nextInvoiceNo
          : '',
    })

    setLoading(false)
  }, [isAuthenticated])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  // ---------- SETTINGS ----------
  const updateSettings = useCallback(async (partial) => {
    const payload = {
      businessName: partial.businessName || '',
      ownerName: partial.ownerName || '',
      phone: partial.phone || '',
      email: partial.email || '',
      address: partial.address || '',
      state: partial.state || '',
      isGstRegistered: Boolean(partial.isGstRegistered),
      gstin: (partial.gstin || '').trim().toUpperCase(),
      defaultTaxMode: partial.defaultTaxMode || 'cgst_sgst',
      invoicePrefix: partial.invoicePrefix || 'INV-',
      nextInvoiceSequence: Math.max(1, Number(partial.nextInvoiceSequence) || 1),
      defaultPrintFormat: partial.defaultPrintFormat || 'a4',
      terms: partial.terms || '',
      adminName: partial.adminName || '',
      language: partial.language || 'en',
    }
    const updated = await settingsService.update(payload)
    const nextNo = await salesService.getNextInvoiceNo().catch(() => null)
    setData((prev) => ({
      ...prev,
      settings: updated ? { ...EMPTY_SETTINGS, ...updated } : prev.settings,
      nextInvoiceNoPreview: nextNo?.nextInvoiceNo ?? prev.nextInvoiceNoPreview,
    }))
    return updated
  }, [])

  // ---------- PRODUCTS ----------
  const addProduct = useCallback(async (productInput) => {
    const created = await productService.create(productInput)
    await refreshAll()
    return created
  }, [refreshAll])

  const updateProduct = useCallback(async (id, updates) => {
    const updated = await productService.update(id, updates)
    await refreshAll()
    return updated
  }, [refreshAll])

  const deleteProduct = useCallback(async (id) => {
    await productService.remove(id)
    setData((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }))
  }, [])

  const adjustStock = useCallback(async ({ productId, type, quantity, reason }) => {
    const updated = await productService.adjustStock(productId, {
      type,
      quantity: Math.floor(Number(quantity) || 0),
      reason: reason || '',
    })
    await refreshAll()
    return updated
  }, [refreshAll])

  // ---------- CUSTOMERS ----------
  const addCustomer = useCallback(async (input) => {
    const created = await customerService.create(input)
    setData((prev) => ({
      ...prev,
      customers: [created, ...prev.customers],
    }))
    return created
  }, [])

  const updateCustomer = useCallback(async (id, input) => {
    const updated = await customerService.update(id, input)
    setData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? updated : c)),
    }))
    return updated
  }, [])

  const deleteCustomer = useCallback(async (id) => {
    await customerService.remove(id)
    setData((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
    }))
  }, [])

  // ---------- SUPPLIERS ----------
  const addSupplier = useCallback(async (input) => {
    const created = await supplierService.create(input)
    setData((prev) => ({
      ...prev,
      suppliers: [created, ...prev.suppliers],
    }))
    return created
  }, [])

  const updateSupplier = useCallback(async (id, input) => {
    const updated = await supplierService.update(id, input)
    setData((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) => (s.id === id ? updated : s)),
    }))
    return updated
  }, [])

  const deleteSupplier = useCallback(async (id) => {
    await supplierService.remove(id)
    setData((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== id),
    }))
  }, [])

  // ---------- INVOICES (SALES & BILLING) ----------
  const mapInvoicePayload = (payload) => ({
    date: payload.date,
    customerId: Number(payload.customerId),
    isGst: Boolean(payload.isGst),
    taxMode: payload.taxMode || 'cgst_sgst',
    discountType: payload.discountType || 'amount',
    discountValue: Number(payload.discountValue) || 0,
    paymentMethod: payload.paymentMethod || 'Cash',
    paidAmount: Number(payload.paidAmount) || 0,
    notes: (payload.notes || '').trim(),
    ...(payload.clientRequestId ? { clientRequestId: payload.clientRequestId } : {}),
    items: (payload.items || []).map((it) => ({
      type: it.type,
      productId: it.type === 'product' && it.productId != null ? Number(it.productId) : null,
      name: it.name.trim(),
      sku: it.sku || (it.type === 'service' ? 'LABOUR' : ''),
      quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
      rate: Number(it.rate) || 0,
      gstRate: Number(it.gstRate) || 0,
    })),
  })

  const createInvoice = useCallback(async (payload) => {
    const created = await salesService.create(mapInvoicePayload(payload))
    await refreshAll()
    return created
  }, [refreshAll])

  const updateInvoice = useCallback(async (id, payload) => {
    const updated = await salesService.update(id, mapInvoicePayload(payload))
    await refreshAll()
    return updated
  }, [refreshAll])

  const deleteInvoice = useCallback(async (id) => {
    await salesService.remove(id)
    await refreshAll()
  }, [refreshAll])

  const recordInvoicePayment = useCallback(async (invoiceId, { amount, method, date, note }) => {
    const updated = await salesService.recordPayment(invoiceId, {
      amount: Number(amount),
      method: method || 'Cash',
      date,
      note: (note || '').trim(),
    })
    await refreshAll()
    return updated
  }, [refreshAll])

  // ---------- PURCHASES ----------
  const mapPurchasePayload = (payload) => ({
    billNo: payload.billNo.trim(),
    date: payload.date,
    supplierId: Number(payload.supplierId),
    isGst: Boolean(payload.isGst),
    taxMode: payload.taxMode || 'cgst_sgst',
    paymentMethod: payload.paymentMethod || 'Bank',
    paidAmount: Number(payload.paidAmount) || 0,
    notes: (payload.notes || '').trim(),
    items: (payload.items || []).map((it) => ({
      productId: Number(it.productId),
      quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
      rate: Number(it.rate) || 0,
      gstRate: Number(it.gstRate) || 0,
    })),
  })

  const createPurchase = useCallback(async (payload) => {
    const created = await purchaseService.create(mapPurchasePayload(payload))
    await refreshAll()
    return created
  }, [refreshAll])

  const updatePurchase = useCallback(async (id, payload) => {
    const updated = await purchaseService.update(id, mapPurchasePayload(payload))
    await refreshAll()
    return updated
  }, [refreshAll])

  const deletePurchase = useCallback(async (id) => {
    await purchaseService.remove(id)
    await refreshAll()
  }, [refreshAll])

  const recordPurchasePayment = useCallback(async (purchaseId, { amount, method, date, note }) => {
    const updated = await purchaseService.recordPayment(purchaseId, {
      amount: Number(amount),
      method: method || 'Bank',
      date,
      note: (note || '').trim(),
    })
    await refreshAll()
    return updated
  }, [refreshAll])

  // ---------- EXPENSES ----------
  const addExpense = useCallback(async (input) => {
    const created = await expenseService.create({
      category: input.category,
      amount: Number(input.amount),
      date: input.date,
      paymentMethod: input.paymentMethod || 'Cash',
      description: (input.description || '').trim(),
    })
    setData((prev) => ({
      ...prev,
      expenses: [created, ...prev.expenses],
    }))
    return created
  }, [])

  const updateExpense = useCallback(async (id, input) => {
    const updated = await expenseService.update(id, {
      category: input.category,
      amount: Number(input.amount),
      date: input.date,
      paymentMethod: input.paymentMethod || 'Cash',
      description: (input.description || '').trim(),
    })
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? updated : e)),
    }))
    return updated
  }, [])

  const deleteExpense = useCallback(async (id) => {
    await expenseService.remove(id)
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }))
  }, [])

  const value = useMemo(
    () => ({
      ...data,
      loading,
      error,
      refreshAll,
      updateSettings,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      createInvoice,
      updateInvoice,
      deleteInvoice,
      recordInvoicePayment,
      createPurchase,
      updatePurchase,
      deletePurchase,
      recordPurchasePayment,
      addExpense,
      updateExpense,
      deleteExpense,
    }),
    [
      data,
      loading,
      error,
      refreshAll,
      updateSettings,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      createInvoice,
      updateInvoice,
      deleteInvoice,
      recordInvoicePayment,
      createPurchase,
      updatePurchase,
      deletePurchase,
      recordPurchasePayment,
      addExpense,
      updateExpense,
      deleteExpense,
    ]
  )

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider')
  return ctx
}
