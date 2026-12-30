import { useState, useMemo, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  UserPlus,
  UserCheck,
  Search,
  Wrench,
  Package,
  Trash2,
  Printer,
  Save,
  Info,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Loader2,
  Cloud,
  CloudOff,
  X,
  FileText,
  IndianRupee,
} from 'lucide-react'
import StatusBadge from '../common/Badge'
import { FormField } from '../common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { customerService } from '../../services/customerService'
import { googleContactsService } from '../../services/googleContactsService'
import { calculateInvoiceTotals, formatINR, formatINRExact } from '../../utils/money'
import { getTodayISO } from '../../utils/date'
import { isValidMobile } from '../../utils/validation'
import { createId } from '../../services/dataService'

const compactInput =
  'w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 transition hover:border-slate-400 disabled:bg-slate-50 disabled:cursor-not-allowed'

const compactSelect =
  'w-full h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 transition hover:border-slate-400 disabled:bg-slate-50 disabled:cursor-not-allowed'

const compactActionBtn =
  'inline-flex items-center justify-center gap-1.5 h-10 rounded-lg text-sm font-semibold px-4 transition whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed'

function normalizePhone10(value) {
  const digits = String(value || '').replace(/\D/g, '')
  return digits.length > 10 ? digits.slice(-10) : digits
}

function generateClientRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `inv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function buildInitialDraft(editingInvoice, settings) {
  if (editingInvoice) {
    const option =
      editingInvoice.paymentStatus === 'Paid'
        ? 'full'
        : editingInvoice.paymentStatus === 'Partial'
        ? 'partial'
        : 'unpaid'
    return {
      date: editingInvoice.date,
      customerId: String(editingInvoice.customerId),
      isGst: Boolean(editingInvoice.isGst),
      taxMode: editingInvoice.taxMode || 'cgst_sgst',
      discountType: editingInvoice.discountType || 'amount',
      discountValue: editingInvoice.discountValue || 0,
      paymentOption: option,
      paymentMethod: editingInvoice.paymentMethod || 'Cash',
      paidAmount: String(editingInvoice.paidAmount || ''),
      notes: editingInvoice.notes || '',
      items: (editingInvoice.items || []).map((it) => ({
        id: it.id || createId('item'),
        type: it.type,
        productId: it.productId || null,
        name: it.name,
        sku: it.sku || (it.type === 'service' ? 'LABOUR' : ''),
        quantity: it.quantity,
        rate: it.rate,
        gstRate: it.gstRate,
      })),
    }
  }

  return {
    date: getTodayISO(),
    customerId: '',
    isGst: settings.isGstRegistered !== false,
    taxMode: settings.defaultTaxMode || 'cgst_sgst',
    discountType: 'amount',
    discountValue: 0,
    paymentOption: 'full',
    paymentMethod: 'Cash',
    paidAmount: '',
    notes: '',
    items: [],
  }
}

export default function UnifiedCustomerInvoiceForm({
  editingInvoice,
  customers,
  products,
  settings,
  nextInvoiceNoPreview,
  onCancel,
  onSaveCustomer,
  onCreateInvoice,
  onUpdateInvoice,
  onSaved,
}) {
  const { t } = useLanguage()
  const { success, error: showError, info } = useToast()

  const [draft, setDraft] = useState(() => buildInitialDraft(editingInvoice, settings))
  const [customerMode, setCustomerMode] = useState(editingInvoice ? 'existing' : 'new') // new | existing
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' })
  const [selectedCustomer, setSelectedCustomer] = useState(() => {
    if (!editingInvoice) return null
    return (
      customers.find((c) => String(c.id) === String(editingInvoice.customerId)) || {
        id: editingInvoice.customerId,
        name: editingInvoice.customerName,
        phone: '',
        balance: 0,
        googleSyncStatus: 'NOT_CONNECTED',
      }
    )
  })

  // Existing customer search state
  const [customerSearch, setCustomerSearch] = useState('')
  const [remoteSearchState, setRemoteSearchState] = useState({ query: '', items: null })
  const [searchingCustomers, setSearchingCustomers] = useState(false)
  const searchReqIdRef = useRef(0)

  // Product search state
  const [productQuery, setProductQuery] = useState('')
  const [showProductResults, setShowProductResults] = useState(false)

  // Google Contacts status indicator (read-only, never prompts OAuth)
  const [googleStatus, setGoogleStatus] = useState({ loaded: false, connected: false })

  // Validation & submission guards
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitAction, setSubmitAction] = useState('save') // save | print
  const submittingRef = useRef(false)
  const clientRequestIdRef = useRef(generateClientRequestId())
  const createdCustomerRef = useRef(null)

  // Fetch Google connection status quietly (non-blocking)
  useEffect(() => {
    let cancelled = false
    googleContactsService
      .getStatus()
      .then((res) => {
        if (!cancelled) {
          setGoogleStatus({ loaded: true, connected: Boolean(res?.connected) })
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGoogleStatus({ loaded: true, connected: false })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Derive fresh customer record without calling setState in an effect
  const activeCustomer = useMemo(() => {
    if (!selectedCustomer) return null
    return customers.find((c) => String(c.id) === String(selectedCustomer.id)) || selectedCustomer
  }, [customers, selectedCustomer])

  // Instant local customer matches blended with latest backend search response
  const customerResults = useMemo(() => {
    const q = customerSearch.trim()
    if (remoteSearchState.query === q && Array.isArray(remoteSearchState.items)) {
      return remoteSearchState.items
    }
    const localLower = q.toLowerCase()
    return customers
      .filter((c) => {
        if (!localLower) return true
        return (
          (c.name || '').toLowerCase().includes(localLower) ||
          (c.phone || '').toLowerCase().includes(localLower)
        )
      })
      .slice(0, 15)
  }, [customerSearch, customers, remoteSearchState])

  // Live existing customer search via backend API (debounced, race-safe)
  useEffect(() => {
    if (customerMode !== 'existing' || activeCustomer) return

    const q = customerSearch.trim()
    const reqId = ++searchReqIdRef.current
    const timer = setTimeout(() => {
      setSearchingCustomers(true)
      customerService
        .getAll({ search: q || undefined })
        .then((res) => {
          if (reqId !== searchReqIdRef.current) return
          if (Array.isArray(res)) {
            setRemoteSearchState({ query: q, items: res.slice(0, 20) })
          }
        })
        .catch(() => {
          // Keep instant local matches on transient failure
        })
        .finally(() => {
          if (reqId === searchReqIdRef.current) {
            setSearchingCustomers(false)
          }
        })
    }, 220)

    return () => clearTimeout(timer)
  }, [customerMode, customerSearch, activeCustomer])

  // Duplicate mobile detection in New Customer mode
  const duplicateCustomerMatch = useMemo(() => {
    if (customerMode !== 'new') return null
    const digits = normalizePhone10(newCustomer.phone)
    if (digits.length < 10) return null
    return customers.find((c) => normalizePhone10(c.phone) === digits) || null
  }, [customerMode, newCustomer.phone, customers])

  // Helper: compute product metadata & available stock (accounts for editing invoice previous qty)
  const getProductStockInfo = (productId) => {
    if (!productId) return { available: null, minStock: 0 }
    const prod = products.find((p) => String(p.id) === String(productId))
    if (!prod) return { available: null, minStock: 0 }
    const prevQty = editingInvoice
      ? (editingInvoice.items || [])
          .filter((oi) => oi.type === 'product' && String(oi.productId) === String(productId))
          .reduce((s, oi) => s + Number(oi.quantity || 0), 0)
      : 0
    return {
      available: Number(prod.currentStock || 0) + prevQty,
      minStock: Number(prod.minStock || 0),
    }
  }

  // Live invoice totals calculation (exact paise arithmetic)
  const liveCalc = useMemo(() => {
    const baseCalc = calculateInvoiceTotals({
      items: draft.items,
      discountType: draft.discountType,
      discountValue: draft.discountValue,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      paidAmount: 0,
    })

    let effectivePaid = 0
    if (draft.paymentOption === 'full') {
      effectivePaid = baseCalc.grandTotal
    } else if (draft.paymentOption === 'partial') {
      effectivePaid = Math.max(0, Math.min(baseCalc.grandTotal, Number(draft.paidAmount) || 0))
    }

    return calculateInvoiceTotals({
      items: draft.items,
      discountType: draft.discountType,
      discountValue: draft.discountValue,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      paidAmount: effectivePaid,
    })
  }, [draft])

  // Product dropdown matches
  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase()
    if (!q) return products.slice(0, 8)
    return products
      .filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [products, productQuery])

  const selectExistingCustomer = (customer) => {
    setSelectedCustomer(customer)
    setDraft((prev) => ({ ...prev, customerId: String(customer.id) }))
    setCustomerMode('existing')
    setCustomerSearch('')
    setFormErrors((prev) => ({ ...prev, customer: '', customerName: '', customerPhone: '' }))
  }

  const switchCustomerMode = (mode) => {
    setCustomerMode(mode)
    setFormErrors((prev) => ({ ...prev, customer: '', customerName: '', customerPhone: '' }))
    if (mode === 'existing' && selectedCustomer) {
      setDraft((prev) => ({ ...prev, customerId: String(selectedCustomer.id) }))
    }
  }

  const addProductLine = (product) => {
    setDraft((prev) => {
      const existingIdx = prev.items.findIndex(
        (it) => it.type === 'product' && String(it.productId) === String(product.id)
      )
      if (existingIdx > -1) {
        const nextItems = [...prev.items]
        nextItems[existingIdx] = {
          ...nextItems[existingIdx],
          quantity: Number(nextItems[existingIdx].quantity) + 1,
        }
        return { ...prev, items: nextItems }
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: createId('item'),
            type: 'product',
            productId: product.id,
            name: product.name,
            sku: product.sku || '',
            quantity: 1,
            rate: product.sellingPrice,
            gstRate: product.gstRate,
          },
        ],
      }
    })
    setProductQuery('')
    setShowProductResults(false)
    if (formErrors.items) setFormErrors((e) => ({ ...e, items: '' }))
  }

  const addServiceLine = () => {
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: createId('srv'),
          type: 'service',
          productId: null,
          name: '',
          sku: 'LABOUR',
          quantity: 1,
          rate: 0,
          gstRate: 18,
        },
      ],
    }))
    if (formErrors.items) setFormErrors((e) => ({ ...e, items: '' }))
  }

  const updateLine = (itemId, field, value) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)),
    }))
    if (formErrors.items) setFormErrors((e) => ({ ...e, items: '' }))
  }

  const removeLine = (itemId) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== itemId),
    }))
  }

  const validateForm = () => {
    const errs = {}

    if (customerMode === 'new') {
      if (!newCustomer.name.trim()) {
        errs.customerName = t('validation.required')
      }
      if (!isValidMobile(newCustomer.phone)) {
        errs.customerPhone = t('validation.invalidMobile')
      }
    } else {
      if (!selectedCustomer && !draft.customerId) {
        errs.customer = t('billing.selectCustomerRequired')
      }
    }

    if (draft.items.length === 0) {
      errs.items = t('billing.atLeastOneItem')
    } else {
      const hasInvalidItem = draft.items.some(
        (it) => !it.name.trim() || Number(it.quantity) <= 0 || Number(it.rate) < 0
      )
      if (hasInvalidItem) {
        errs.items = t('billing.atLeastOneItem')
      } else {
        for (const item of draft.items) {
          if (item.type !== 'product' || !item.productId) continue
          const { available } = getProductStockInfo(item.productId)
          if (available !== null && Number(item.quantity) > available) {
            errs.items = `${t('billing.insufficientStock')} ${item.name} (${available} max)`
            break
          }
        }
      }
    }

    setFormErrors(errs)
    return errs
  }

  const handleSubmit = async (shouldPrint = false) => {
    if (submittingRef.current) return

    const errs = validateForm()
    if (Object.keys(errs).length > 0) {
      const firstMsg = errs.customerName || errs.customerPhone || errs.customer || errs.items
      if (firstMsg) showError(firstMsg)
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setSubmitAction(shouldPrint ? 'print' : 'save')

    let resolvedCustomer = activeCustomer
    let createdNewCustomer = null

    try {
      // Step 1: Create new customer via existing API (auto-triggers Google Contacts sync in backend)
      if (!editingInvoice && customerMode === 'new') {
        if (createdCustomerRef.current) {
          resolvedCustomer = createdCustomerRef.current
        } else {
          const created = await onSaveCustomer({
            name: newCustomer.name.trim(),
            phone: newCustomer.phone.trim(),
          })
          createdNewCustomer = created
          createdCustomerRef.current = created
          resolvedCustomer = created

          // Immediately switch form to the saved customer so any invoice retry reuses its ID
          setSelectedCustomer(created)
          setCustomerMode('existing')
          setDraft((prev) => ({ ...prev, customerId: String(created.id) }))
        }
      }

      const customerId = resolvedCustomer?.id || draft.customerId
      if (!customerId) {
        throw new Error(t('billing.selectCustomerRequired'))
      }

      // Step 2: Create or update sales invoice (with idempotency clientRequestId on create)
      const invoicePayload = {
        date: draft.date,
        customerId,
        isGst: draft.isGst,
        taxMode: draft.taxMode,
        discountType: draft.discountType,
        discountValue: Number(draft.discountValue) || 0,
        paymentMethod: draft.paymentMethod,
        paidAmount: liveCalc.paidAmount,
        notes: draft.notes,
        items: draft.items,
        ...(editingInvoice ? {} : { clientRequestId: clientRequestIdRef.current }),
      }

      let savedInvoice
      if (editingInvoice) {
        savedInvoice = await onUpdateInvoice(editingInvoice.id, invoicePayload)
        success(t('billing.invoiceUpdated'))
      } else {
        savedInvoice = await onCreateInvoice(invoicePayload)
        if (createdNewCustomer) {
          const syncStatus = createdNewCustomer.googleSyncStatus
          if (syncStatus === 'SYNCED') {
            success(t('billing.invoiceSavedWithSync'))
          } else if (syncStatus === 'FAILED') {
            success(t('billing.invoiceSaved'))
            info(t('billing.invoiceSavedSyncFailed'))
          } else if (syncStatus === 'NOT_CONNECTED') {
            success(t('billing.invoiceSavedSyncNotConnected'))
          } else {
            success(t('billing.invoiceSaved'))
          }
        } else {
          success(t('billing.invoiceSaved'))
        }
      }

      onSaved(savedInvoice, shouldPrint, resolvedCustomer)
    } catch (err) {
      if (createdNewCustomer) {
        showError(`${err?.message || t('common.error')} (${t('billing.customerSavedRetrying')})`)
      } else {
        showError(err?.message || t('common.error'))
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-3.5 min-w-0">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition shrink-0 disabled:opacity-50"
          >
            <ArrowLeft size={15} /> {t('common.back')}
          </button>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-[#172554] truncate">
              {editingInvoice ? t('billing.editInvoice') : t('billing.createInvoice')}
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-xs font-bold text-[#2563EB] font-mono tabular-nums">
              {editingInvoice ? editingInvoice.invoiceNo : nextInvoiceNoPreview || '...'}
            </span>
          </div>
        </div>

        {googleStatus.loaded && (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
              googleStatus.connected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {googleStatus.connected ? <Cloud size={13} /> : <CloudOff size={13} />}
            {googleStatus.connected
              ? t('billing.googleSyncActiveBadge')
              : t('billing.googleSyncOffBadge')}
          </span>
        )}
      </div>

      {/* Main Two-Column Billing Workspace */}
      <form
        id="unified-invoice-form"
        onSubmit={(e) => {
          e.preventDefault()
          handleSubmit(false)
        }}
        className="space-y-3.5 min-w-0"
      >
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_328px] 2xl:grid-cols-[minmax(0,1fr)_364px] gap-4 items-start min-w-0">
          {/* LEFT COLUMN: Customer + Invoice Details + Line Items */}
          <div className="space-y-3.5 min-w-0">
            {/* 1. Customer Details */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                    <UserPlus size={14} />
                  </div>
                  <h3 className="text-sm font-bold text-[#172554]">
                    {t('billing.customerDetails')}
                  </h3>
                </div>

                {!editingInvoice && (
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => switchCustomerMode('new')}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                        customerMode === 'new'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-slate-600 hover:text-[#172554]'
                      }`}
                    >
                      <UserPlus size={13} />
                      {t('billing.newCustomerTab')}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => switchCustomerMode('existing')}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                        customerMode === 'existing'
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-slate-600 hover:text-[#172554]'
                      }`}
                    >
                      <UserCheck size={13} />
                      {t('billing.existingCustomerTab')}
                    </button>
                  </div>
                )}
              </div>

              {customerMode === 'new' && !editingInvoice ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      label={t('customers.customerName')}
                      required
                      error={formErrors.customerName}
                    >
                      <input
                        type="text"
                        disabled={submitting}
                        value={newCustomer.name}
                        onChange={(e) => {
                          setNewCustomer((p) => ({ ...p, name: e.target.value }))
                          if (formErrors.customerName) {
                            setFormErrors((er) => ({ ...er, customerName: '' }))
                          }
                        }}
                        placeholder="e.g. Rajesh Patil"
                        className={compactInput}
                      />
                    </FormField>

                    <FormField
                      label={t('common.phone')}
                      required
                      error={formErrors.customerPhone}
                    >
                      <input
                        type="tel"
                        maxLength={10}
                        disabled={submitting}
                        value={newCustomer.phone}
                        onChange={(e) => {
                          setNewCustomer((p) => ({
                            ...p,
                            phone: e.target.value.replace(/\D/g, ''),
                          }))
                          if (formErrors.customerPhone) {
                            setFormErrors((er) => ({ ...er, customerPhone: '' }))
                          }
                        }}
                        placeholder="98XXXXXXXX"
                        className={`${compactInput} tabular-nums`}
                      />
                    </FormField>
                  </div>

                  {/* Duplicate phone warning */}
                  {duplicateCustomerMatch && (
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-semibold">
                            {t('billing.duplicatePhoneWarning')}{' '}
                          </span>
                          <span className="text-amber-800">
                            <strong>{duplicateCustomerMatch.name}</strong> (
                            {duplicateCustomerMatch.phone})
                            {Number(duplicateCustomerMatch.balance) > 0 &&
                              ` • Due: ${formatINR(duplicateCustomerMatch.balance)}`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectExistingCustomer(duplicateCustomerMatch)}
                        className="inline-flex items-center gap-1 h-7 rounded-md bg-amber-600 px-2.5 text-xs font-semibold text-white hover:bg-amber-700 transition shrink-0"
                      >
                        <UserCheck size={12} />
                        {t('billing.useExistingCustomer')}
                      </button>
                    </div>
                  )}

                  {googleStatus.loaded && (
                    <div
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] border ${
                        googleStatus.connected
                          ? 'bg-emerald-50/80 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {googleStatus.connected ? (
                        <Cloud size={13} className="shrink-0" />
                      ) : (
                        <Info size={13} className="shrink-0" />
                      )}
                      <span>
                        {googleStatus.connected
                          ? t('billing.googleSyncActiveHint')
                          : t('billing.googleSyncOffHint')}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeCustomer ? (
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                          <CheckCircle2 size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#172554] truncate">
                              {activeCustomer.name}
                            </p>
                            <StatusBadge
                              status={activeCustomer.googleSyncStatus || 'NOT_CONNECTED'}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-0.5">
                            {activeCustomer.phone && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone size={11} /> {activeCustomer.phone}
                              </span>
                            )}
                            {Number(activeCustomer.balance) > 0 && (
                              <span className="font-semibold text-amber-700 tabular-nums">
                                {t('billing.balanceDue')}: {formatINRExact(activeCustomer.balance)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setSelectedCustomer(null)
                          setDraft((prev) => ({ ...prev, customerId: '' }))
                        }}
                        className="inline-flex items-center gap-1 h-8 rounded-lg border border-blue-200 bg-white px-2.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 transition shrink-0"
                      >
                        <X size={13} />
                        {t('billing.changeCustomer')}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="relative">
                        <Search
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          disabled={submitting}
                          value={customerSearch}
                          onChange={(e) => {
                            setCustomerSearch(e.target.value)
                            if (formErrors.customer) {
                              setFormErrors((er) => ({ ...er, customer: '' }))
                            }
                          }}
                          placeholder={t('billing.searchCustomerPlaceholder')}
                          className={`${compactInput} pl-9 pr-9`}
                        />
                        {searchingCustomers && (
                          <Loader2
                            size={14}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#2563EB] animate-spin"
                          />
                        )}
                      </div>

                      {formErrors.customer && (
                        <p className="text-xs text-red-600">{formErrors.customer}</p>
                      )}

                      <div className="border border-slate-200 rounded-lg max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white">
                        {customerResults.length === 0 ? (
                          <div className="p-3 text-center text-xs text-slate-500">
                            {t('billing.noCustomerMatch')}
                          </div>
                        ) : (
                          customerResults.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => selectExistingCustomer(c)}
                              className="w-full px-3 py-2 text-left hover:bg-blue-50 transition flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-800 truncate">
                                  {c.name}
                                </p>
                                <p className="text-[11px] text-slate-500 tabular-nums">{c.phone}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {Number(c.balance) > 0 && (
                                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 tabular-nums">
                                    Due {formatINR(c.balance)}
                                  </span>
                                )}
                                <StatusBadge status={c.googleSyncStatus || 'NOT_CONNECTED'} />
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. Invoice Details (compact aligned row) */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
              <div
                className={`grid grid-cols-1 gap-3 ${
                  draft.isGst ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
                }`}
              >
                <FormField label={t('billing.invoiceNo')}>
                  <div className="relative">
                    <FileText
                      size={14}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#2563EB]"
                    />
                    <input
                      type="text"
                      readOnly
                      value={editingInvoice ? editingInvoice.invoiceNo : nextInvoiceNoPreview || ''}
                      className="w-full h-10 rounded-lg border border-blue-200 bg-blue-50/60 pl-8 pr-3 text-sm font-bold text-[#2563EB] font-mono tabular-nums cursor-default"
                    />
                  </div>
                </FormField>

                <FormField label={t('billing.invoiceDate')} required>
                  <input
                    type="date"
                    disabled={submitting}
                    value={draft.date}
                    onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                    className={compactInput}
                  />
                </FormField>

                <FormField label={t('billing.invoiceType')}>
                  <select
                    disabled={submitting}
                    value={draft.isGst ? 'gst' : 'nongst'}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, isGst: e.target.value === 'gst' }))
                    }
                    className={compactSelect}
                  >
                    <option value="gst">{t('billing.gstInvoice')}</option>
                    <option value="nongst">{t('billing.nonGstInvoice')}</option>
                  </select>
                </FormField>

                {draft.isGst && (
                  <FormField label={t('billing.taxMode')}>
                    <select
                      disabled={submitting}
                      value={draft.taxMode}
                      onChange={(e) => setDraft((p) => ({ ...p, taxMode: e.target.value }))}
                      className={compactSelect}
                    >
                      <option value="cgst_sgst">{t('billing.cgstSgst')}</option>
                      <option value="igst">{t('billing.igst')}</option>
                    </select>
                  </FormField>
                )}
              </div>
            </section>

            {/* 3. Products & Labour / Service Section */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3 min-w-0">
              {/* Header + count */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                    <Package size={14} />
                  </div>
                  <h3 className="text-sm font-bold text-[#172554]">
                    {t('billing.product')} &amp; {t('billing.service')}
                  </h3>
                  {draft.items.length > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 tabular-nums">
                      {draft.items.length} {t('billing.itemsLabel')}
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Info size={12} className="text-[#2563EB] shrink-0" />
                  {t('billing.labourNote')}
                </span>
              </div>

              {/* Search Bar + Add Labour Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    disabled={submitting}
                    value={productQuery}
                    onFocus={() => setShowProductResults(true)}
                    onBlur={() => setTimeout(() => setShowProductResults(false), 180)}
                    onChange={(e) => {
                      setProductQuery(e.target.value)
                      setShowProductResults(true)
                    }}
                    placeholder={t('billing.searchProductPlaceholder')}
                    className={`${compactInput} pl-9 pr-3 border-slate-300 shadow-2xs`}
                  />

                  {showProductResults && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {matchingProducts.length === 0 ? (
                        <div className="p-3.5 text-xs text-slate-500 text-center">
                          {t('billing.noProductMatch')}
                        </div>
                      ) : (
                        matchingProducts.map((p) => {
                          const isOut = Number(p.currentStock) <= 0
                          const isLow =
                            !isOut && Number(p.currentStock) <= Math.max(Number(p.minStock || 0), 5)
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                addProductLine(p)
                              }}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50/80 transition flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800 truncate">{p.name}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                                  {p.sku}
                                  <span className="font-sans"> • GST {p.gstRate}%</span>
                                </p>
                              </div>
                              <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                                <p className="font-bold text-[#172554] tabular-nums">
                                  {formatINR(p.sellingPrice)}
                                </p>
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums ${
                                    isOut
                                      ? 'bg-red-100 text-red-700'
                                      : isLow
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {t('billing.availableStock')}: {p.currentStock}
                                </span>
                              </div>
                            </button>
                          )
                        })
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={addServiceLine}
                  className={`${compactActionBtn} border border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 shrink-0`}
                >
                  <Wrench size={15} /> {t('billing.addLabour')}
                </button>
              </div>

              {formErrors.items && (
                <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{formErrors.items}</span>
                </div>
              )}

              {/* Invoice Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                      <tr>
                        <th className="py-2.5 px-2.5 text-left min-w-[175px]">
                          {t('billing.itemName')}
                        </th>
                        <th className="py-2.5 px-2 text-left w-[78px]">{t('billing.sku')}</th>
                        <th className="py-2.5 px-2 text-center w-[72px]">{t('dashboard.availableQty')}</th>
                        <th className="py-2.5 px-2 text-right w-[68px]">{t('common.quantity')}</th>
                        <th className="py-2.5 px-2 text-right w-[90px]">{t('common.rate')}</th>
                        {draft.isGst && (
                          <th className="py-2.5 px-2 text-right w-[66px]">
                            {t('billing.gstPercent')}
                          </th>
                        )}
                        <th className="py-2.5 px-2.5 text-right w-[90px]">
                          {t('common.amount')}
                        </th>
                        <th className="py-2.5 px-1.5 text-center w-[38px]">
                          <span className="sr-only">{t('common.delete')}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {draft.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={draft.isGst ? 8 : 7}
                            className="py-9 px-4 text-center bg-slate-50/40"
                          >
                            <div className="flex flex-col items-center gap-1.5 text-slate-400">
                              <Package size={24} className="text-slate-300" />
                              <p className="text-xs font-medium text-slate-500">
                                {t('billing.emptyItemsHint')}
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        liveCalc.items.map((item) => {
                          const isService = item.type === 'service'
                          const { available, minStock } = isService
                            ? { available: null, minStock: 0 }
                            : getProductStockInfo(item.productId)
                          const exceedsStock =
                            available !== null && Number(item.quantity) > available
                          const isLowStock =
                            available !== null &&
                            !exceedsStock &&
                            available > 0 &&
                            available <= Math.max(minStock, 5)
                          const isOutOfStock = available !== null && available <= 0

                          const rowCls = exceedsStock
                            ? 'bg-red-50/60'
                            : isService
                            ? 'bg-indigo-50/25 hover:bg-indigo-50/45'
                            : 'hover:bg-slate-50/80'

                          return (
                            <tr key={item.id} className={`transition-colors ${rowCls}`}>
                              <td
                                className={`py-2 px-2.5 align-top border-l-3 ${
                                  exceedsStock
                                    ? 'border-l-red-500'
                                    : isService
                                    ? 'border-l-indigo-500'
                                    : 'border-l-[#2563EB]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 mb-1">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none ${
                                      isService
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-blue-50 text-[#1d4ed8]'
                                    }`}
                                  >
                                    {isService ? <Wrench size={9} /> : <Package size={9} />}
                                    {isService ? t('billing.service') : t('billing.product')}
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  disabled={submitting}
                                  value={item.name}
                                  onChange={(e) => updateLine(item.id, 'name', e.target.value)}
                                  placeholder={t('billing.itemName')}
                                  className="w-full h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 hover:border-slate-300"
                                />
                              </td>
                              <td className="py-2 px-2 align-middle">
                                <span
                                  className={`inline-block font-mono text-[10px] px-1.5 py-0.5 rounded max-w-[74px] truncate ${
                                    isService
                                      ? 'bg-indigo-50 text-indigo-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                  title={item.sku || (isService ? 'LABOUR' : '-')}
                                >
                                  {item.sku || (isService ? 'LABOUR' : '-')}
                                </span>
                              </td>
                              <td className="py-2 px-2 text-center align-middle whitespace-nowrap">
                                {available === null ? (
                                  <span className="text-[11px] text-slate-400">—</span>
                                ) : (
                                  <span
                                    className={`inline-flex items-center justify-center min-w-[34px] px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                      exceedsStock || isOutOfStock
                                        ? 'bg-red-100 text-red-700'
                                        : isLowStock
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                    }`}
                                    title={
                                      exceedsStock
                                        ? t('billing.stockExceeded')
                                        : isLowStock
                                        ? t('common.lowStock')
                                        : t('common.inStock')
                                    }
                                  >
                                    {available}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-2 align-middle">
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  disabled={submitting}
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateLine(item.id, 'quantity', Number(e.target.value) || 0)
                                  }
                                  className={`w-full h-8 rounded-md border px-2 text-xs text-right tabular-nums bg-white ${
                                    exceedsStock
                                      ? 'border-red-400 bg-red-50 text-red-700 font-bold'
                                      : 'border-slate-200 hover:border-slate-300'
                                  }`}
                                />
                                {exceedsStock && (
                                  <p className="text-[9px] font-semibold text-red-600 text-right mt-0.5 leading-tight">
                                    {t('billing.stockExceeded')}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-2 align-middle">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  disabled={submitting}
                                  value={item.rate}
                                  onChange={(e) => updateLine(item.id, 'rate', e.target.value)}
                                  className="w-full h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-right tabular-nums hover:border-slate-300"
                                />
                              </td>
                              {draft.isGst && (
                                <td className="py-2 px-2 align-middle">
                                  <select
                                    disabled={submitting}
                                    value={item.gstRate}
                                    onChange={(e) =>
                                      updateLine(item.id, 'gstRate', Number(e.target.value))
                                    }
                                    className="w-full h-8 rounded-md border border-slate-200 bg-white px-1 text-xs text-right tabular-nums hover:border-slate-300"
                                  >
                                    {[0, 5, 12, 18, 28].map((r) => (
                                      <option key={r} value={r}>
                                        {r}%
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              )}
                              <td className="py-2 px-2.5 text-right align-middle font-bold text-[#172554] tabular-nums whitespace-nowrap">
                                {formatINRExact(item.amount)}
                              </td>
                              <td className="py-2 px-1.5 text-center align-middle">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => removeLine(item.id)}
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                                  aria-label="Remove item"
                                  title={t('common.delete')}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Compact Notes */}
              <FormField label={t('common.notes')}>
                <textarea
                  rows={2}
                  disabled={submitting}
                  value={draft.notes}
                  onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={t('common.optional')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 transition hover:border-slate-400 disabled:bg-slate-50"
                />
              </FormField>
            </section>
          </div>

          {/* RIGHT COLUMN: Sticky Payment Details Card */}
          <aside className="xl:sticky xl:top-[92px] xl:max-h-[calc(100vh-168px)] xl:overflow-y-auto min-w-0">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                    <IndianRupee size={14} />
                  </div>
                  <h3 className="text-sm font-bold text-[#172554]">
                    {t('billing.paymentDetails')}
                  </h3>
                </div>
                <StatusBadge status={liveCalc.paymentStatus} />
              </div>

              {/* Subtotals & Tax Breakdown */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('billing.productsSubtotal')}</span>
                  <span className="tabular-nums font-medium text-slate-800">
                    {formatINRExact(liveCalc.productsSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('billing.labourSubtotal')}</span>
                  <span className="tabular-nums font-medium text-slate-800">
                    {formatINRExact(liveCalc.labourSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t border-slate-100 pt-1.5">
                  <span className="text-slate-700 font-semibold">{t('common.subtotal')}</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatINRExact(liveCalc.subtotal)}
                  </span>
                </div>

                {/* Discount */}
                <div className="pt-1">
                  <div className="grid grid-cols-[1fr_104px] gap-2">
                    <select
                      disabled={submitting}
                      value={draft.discountType}
                      onChange={(e) => setDraft((p) => ({ ...p, discountType: e.target.value }))}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="amount">{t('billing.discountFlat')}</option>
                      <option value="percent">{t('billing.discountPercent')}</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={submitting}
                      value={draft.discountValue}
                      onChange={(e) => setDraft((p) => ({ ...p, discountValue: e.target.value }))}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-right tabular-nums text-slate-800"
                    />
                  </div>
                  {liveCalc.discountAmount > 0 && (
                    <div className="flex justify-between items-center text-emerald-700 mt-1.5 font-medium">
                      <span>{t('common.discount')}</span>
                      <span className="tabular-nums">
                        - {formatINRExact(liveCalc.discountAmount)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Taxable & GST */}
                <div className="border-t border-slate-100 pt-1.5 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('billing.taxableAmount')}</span>
                    <span className="tabular-nums font-medium text-slate-800">
                      {formatINRExact(liveCalc.taxableAmount)}
                    </span>
                  </div>

                  {draft.isGst && (
                    <>
                      {draft.taxMode === 'igst' ? (
                        <div className="flex justify-between items-center text-slate-500">
                          <span>{t('billing.igstLabel')}</span>
                          <span className="tabular-nums">
                            {formatINRExact(liveCalc.igstAmount)}
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-center text-slate-500">
                            <span>{t('billing.cgst')}</span>
                            <span className="tabular-nums">
                              {formatINRExact(liveCalc.cgstAmount)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-slate-500">
                            <span>{t('billing.sgst')}</span>
                            <span className="tabular-nums">
                              {formatINRExact(liveCalc.sgstAmount)}
                            </span>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between items-center font-semibold text-slate-700">
                        <span>{t('billing.invoiceTotalGst')}</span>
                        <span className="tabular-nums">
                          {formatINRExact(liveCalc.totalTax)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Prominent Grand Total */}
              <div className="rounded-lg bg-[#172554] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-blue-100">
                  {t('common.grandTotal')}
                </span>
                <span className="text-xl font-bold tabular-nums leading-none">
                  {formatINRExact(liveCalc.grandTotal)}
                </span>
              </div>

              {/* Payment Options */}
              <div className="space-y-2.5 pt-1 border-t border-slate-100">
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'full', label: t('common.paid') },
                    { id: 'partial', label: t('common.partial') },
                    { id: 'unpaid', label: t('common.unpaid') },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          paymentOption: opt.id,
                          paidAmount:
                            opt.id === 'full'
                              ? String(liveCalc.grandTotal)
                              : opt.id === 'unpaid'
                              ? '0'
                              : p.paidAmount,
                        }))
                      }
                      className={`h-9 rounded-lg text-xs font-semibold border transition ${
                        draft.paymentOption === opt.id
                          ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {draft.paymentOption === 'partial' && (
                  <FormField label={t('billing.amountPaidNow')}>
                    <input
                      type="number"
                      min="0"
                      max={liveCalc.grandTotal}
                      step="0.01"
                      disabled={submitting}
                      value={draft.paidAmount}
                      onChange={(e) => setDraft((p) => ({ ...p, paidAmount: e.target.value }))}
                      className={`${compactInput} text-right tabular-nums font-semibold`}
                    />
                  </FormField>
                )}

                {draft.paymentOption !== 'unpaid' && (
                  <FormField label={t('common.paymentMethod')}>
                    <select
                      disabled={submitting}
                      value={draft.paymentMethod}
                      onChange={(e) => setDraft((p) => ({ ...p, paymentMethod: e.target.value }))}
                      className={compactSelect}
                    >
                      <option value="Cash">{t('paymentMethods.Cash')}</option>
                      <option value="UPI">{t('paymentMethods.UPI')}</option>
                      <option value="Bank">{t('paymentMethods.Bank')}</option>
                      <option value="Card">{t('paymentMethods.Card')}</option>
                    </select>
                  </FormField>
                )}
              </div>

              {/* Paid & Balance Due Strip */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 divide-y divide-slate-200/80 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-slate-600 font-medium">{t('common.paid')}</span>
                  <strong className="text-emerald-700 tabular-nums text-sm">
                    {formatINRExact(liveCalc.paidAmount)}
                  </strong>
                </div>
                <div
                  className={`flex items-center justify-between px-3 py-2 rounded-b-lg ${
                    liveCalc.dueAmount > 0 ? 'bg-red-50/80' : 'bg-emerald-50/60'
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      liveCalc.dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {t('billing.balanceDue')}
                  </span>
                  <strong
                    className={`tabular-nums text-sm ${
                      liveCalc.dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatINRExact(liveCalc.dueAmount)}
                  </strong>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 z-20 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs shadow-[0_-4px_16px_rgba(15,23,42,0.06)] px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Live summary readout (hidden on tiny mobile to avoid crowding) */}
          <div className="hidden sm:flex items-center gap-4 text-xs min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">{t('common.grandTotal')}:</span>
              <strong className="text-sm text-[#172554] tabular-nums">
                {formatINRExact(liveCalc.grandTotal)}
              </strong>
            </div>
            <span className="h-4 w-px bg-slate-200" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">{t('billing.balanceDue')}:</span>
              <strong
                className={`text-sm tabular-nums ${
                  liveCalc.dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatINRExact(liveCalc.dueAmount)}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
            <button
              type="button"
              disabled={submitting}
              onClick={onCancel}
              className={`${compactActionBtn} border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex-1 sm:flex-none`}
            >
              {t('common.cancel')}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className={`${compactActionBtn} bg-[#2563EB] hover:bg-blue-700 text-white flex-1 sm:flex-none shadow-2xs`}
            >
              {submitting && submitAction === 'save' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Save size={15} />
              )}
              {submitting && submitAction === 'save'
                ? t('billing.saving')
                : editingInvoice
                ? t('billing.updateInvoice')
                : t('billing.saveInvoice')}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              className={`${compactActionBtn} border border-[#2563EB] bg-blue-50 hover:bg-blue-100 text-[#1d4ed8] w-full sm:w-auto`}
            >
              {submitting && submitAction === 'print' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Printer size={15} />
              )}
              {t('billing.saveAndPrint')}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
