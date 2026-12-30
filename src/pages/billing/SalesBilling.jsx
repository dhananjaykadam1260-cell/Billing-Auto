import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Printer,
  Wrench,
  Package,
  IndianRupee,
  ArrowLeft,
  UserPlus,
  Info,
} from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import Pagination from '../../components/common/Pagination'
import EmptyState from '../../components/common/EmptyState'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import InvoicePrintModal from '../../components/billing/InvoicePrintModal'
import PaymentModal from '../../components/forms/PaymentModal'
import PartyFormModal from '../../components/forms/PartyFormModal'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { calculateInvoiceTotals, formatINR, formatINRExact, addMoney } from '../../utils/money'
import { getTodayISO, formatDateDDMMYYYY, isDateInRange } from '../../utils/date'
import { createId } from '../../services/dataService'

const PAGE_SIZE = 8

function emptyDraft(settings) {
  return {
    date: getTodayISO(),
    customerId: '',
    isGst: settings.isGstRegistered !== false,
    taxMode: settings.defaultTaxMode || 'cgst_sgst',
    discountType: 'amount',
    discountValue: 0,
    paymentOption: 'full', // full | partial | unpaid
    paymentMethod: 'Cash',
    paidAmount: '',
    notes: '',
    items: [],
  }
}

export default function SalesBilling() {
  const { t } = useLanguage()
  const {
    invoices,
    customers,
    products,
    settings,
    nextInvoiceNoPreview,
    loading,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    recordInvoicePayment,
    addCustomer,
  } = useAppData()
  const { success, error: showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [mode, setMode] = useState('list') // list | form
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [draft, setDraft] = useState(() => emptyDraft(settings))
  const [productQuery, setProductQuery] = useState('')
  const [showProductResults, setShowProductResults] = useState(false)
  const [formErrors, setFormErrors] = useState({})

  // List filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [gstFilter, setGstFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  // Modals
  const [previewInvoice, setPreviewInvoice] = useState(null)
  const [paymentTarget, setPaymentTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [addCustomerOpen, setAddCustomerOpen] = useState(false)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingInvoice(null)
      setDraft(emptyDraft(settings))
      setFormErrors({})
      setMode('form')
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
    const statusParam = searchParams.get('status')
    if (statusParam === 'unpaid') {
      setStatusFilter('unpaid')
      searchParams.delete('status')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams, settings])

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

  // Filtered product dropdown
  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase()
    if (!q) return products.slice(0, 8)
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 10)
  }, [products, productQuery])

  // Filtered invoice list
  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return invoices.filter((inv) => {
      if (q) {
        const hit =
          inv.invoiceNo.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.paymentMethod || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      if (statusFilter === 'unpaid') {
        if (inv.paymentStatus === 'Paid') return false
      } else if (statusFilter !== 'all' && inv.paymentStatus !== statusFilter) {
        return false
      }
      if (gstFilter === 'gst' && !inv.isGst) return false
      if (gstFilter === 'nongst' && inv.isGst) return false
      if ((fromDate || toDate) && !isDateInRange(inv.date, fromDate, toDate)) return false
      return true
    })
  }, [invoices, search, statusFilter, gstFilter, fromDate, toDate])

  const paginatedInvoices = useMemo(
    () => filteredInvoices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredInvoices, page]
  )

  const summary = useMemo(
    () => ({
      billed: invoices.reduce((s, i) => addMoney(s, i.grandTotal), 0),
      collected: invoices.reduce((s, i) => addMoney(s, i.paidAmount), 0),
      due: invoices.reduce((s, i) => addMoney(s, i.dueAmount), 0),
    }),
    [invoices]
  )

  const openNewForm = () => {
    setEditingInvoice(null)
    setDraft(emptyDraft(settings))
    setProductQuery('')
    setFormErrors({})
    setMode('form')
  }

  const openEditForm = (inv) => {
    setEditingInvoice(inv)
    const option =
      inv.paymentStatus === 'Paid'
        ? 'full'
        : inv.paymentStatus === 'Partial'
        ? 'partial'
        : 'unpaid'
    setDraft({
      date: inv.date,
      customerId: inv.customerId,
      isGst: inv.isGst,
      taxMode: inv.taxMode || 'cgst_sgst',
      discountType: inv.discountType || 'amount',
      discountValue: inv.discountValue || 0,
      paymentOption: option,
      paymentMethod: inv.paymentMethod || 'Cash',
      paidAmount: String(inv.paidAmount || ''),
      notes: inv.notes || '',
      items: inv.items.map((it) => ({
        id: it.id || createId('item'),
        type: it.type,
        productId: it.productId || null,
        name: it.name,
        sku: it.sku || '',
        quantity: it.quantity,
        rate: it.rate,
        gstRate: it.gstRate,
      })),
    })
    setProductQuery('')
    setFormErrors({})
    setMode('form')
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
            sku: product.sku,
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

  const addServiceLine = (preset = null) => {
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: createId('srv'),
          type: 'service',
          productId: null,
          name: preset?.name || '',
          sku: 'LABOUR',
          quantity: 1,
          rate: preset?.rate || 0,
          gstRate: preset?.gstRate ?? 18,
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
  }

  const removeLine = (itemId) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== itemId),
    }))
  }

  const handleSaveInvoice = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!draft.customerId) errs.customerId = t('billing.selectCustomerRequired')
    if (draft.items.length === 0) errs.items = t('billing.atLeastOneItem')

    const hasInvalidItem = draft.items.some(
      (it) => !it.name.trim() || Number(it.quantity) <= 0 || Number(it.rate) < 0
    )
    if (hasInvalidItem) errs.items = t('billing.atLeastOneItem')

    // Validate available stock for product items (NOT labour/service!)
    for (const item of draft.items) {
      if (item.type !== 'product' || !item.productId) continue
      const prod = products.find((p) => String(p.id) === String(item.productId))
      if (!prod) continue
      const prevQty = editingInvoice
        ? editingInvoice.items
            .filter((oi) => oi.type === 'product' && String(oi.productId) === String(item.productId))
            .reduce((s, oi) => s + Number(oi.quantity), 0)
        : 0
      const available = prod.currentStock + prevQty
      if (Number(item.quantity) > available) {
        errs.items = `${t('billing.insufficientStock')} ${prod.name} (${available} max)`
        break
      }
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs)
      showError(errs.customerId || errs.items)
      return
    }

    const payload = {
      date: draft.date,
      customerId: draft.customerId,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      discountType: draft.discountType,
      discountValue: Number(draft.discountValue) || 0,
      paymentMethod: draft.paymentMethod,
      paidAmount: liveCalc.paidAmount,
      notes: draft.notes,
      items: draft.items,
    }

    try {
      if (editingInvoice) {
        await updateInvoice(editingInvoice.id, payload)
        success(t('billing.invoiceUpdated'))
      } else {
        await createInvoice(payload)
        success(t('billing.invoiceSaved'))
      }
      setMode('list')
      setEditingInvoice(null)
    } catch (err) {
      showError(err?.message || t('common.error'))
    }
  }

  const handleInlineAddCustomer = async (custData) => {
    try {
      const created = await addCustomer(custData)
      setDraft((prev) => ({ ...prev, customerId: String(created.id) }))
      setFormErrors((e) => ({ ...e, customerId: '' }))
      success(t('customers.customerSaved'))
      return true
    } catch (err) {
      showError(err?.message || t('common.error'))
      return false
    }
  }

  // ---------- FORM VIEW ----------
  if (mode === 'form') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('list')
                setEditingInvoice(null)
              }}
              className={btnSecondary}
            >
              <ArrowLeft size={16} /> {t('common.back')}
            </button>
            <div>
              <h2 className="text-lg font-bold text-[#172554]">
                {editingInvoice
                  ? `${t('billing.editInvoice')} (${editingInvoice.invoiceNo})`
                  : `${t('billing.createInvoice')} (${nextInvoiceNoPreview})`}
              </h2>
              <p className="text-xs text-slate-500">{t('billing.labourNote')}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveInvoice} className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left: Invoice meta & line items */}
          <div className="xl:col-span-2 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FormField label={t('billing.invoiceNo')}>
                  <input
                    type="text"
                    readOnly
                    value={editingInvoice ? editingInvoice.invoiceNo : nextInvoiceNoPreview}
                    className={`${inputClass} bg-slate-50 font-semibold text-[#2563EB]`}
                  />
                </FormField>

                <FormField label={t('billing.invoiceDate')} required>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                    className={inputClass}
                  />
                </FormField>

                <FormField label={t('billing.invoiceType')}>
                  <select
                    value={draft.isGst ? 'gst' : 'nongst'}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, isGst: e.target.value === 'gst' }))
                    }
                    className={inputClass}
                  >
                    <option value="gst">{t('billing.gstInvoice')}</option>
                    <option value="nongst">{t('billing.nonGstInvoice')}</option>
                  </select>
                </FormField>

                {draft.isGst && (
                  <FormField label={t('billing.taxMode')}>
                    <select
                      value={draft.taxMode}
                      onChange={(e) => setDraft((p) => ({ ...p, taxMode: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="cgst_sgst">{t('billing.cgstSgst')}</option>
                      <option value="igst">{t('billing.igst')}</option>
                    </select>
                  </FormField>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                <FormField
                  label={t('billing.customer')}
                  required
                  error={formErrors.customerId}
                  className="flex-1"
                >
                  <select
                    value={draft.customerId}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, customerId: e.target.value }))
                      if (formErrors.customerId) setFormErrors((er) => ({ ...er, customerId: '' }))
                    }}
                    className={inputClass}
                  >
                    <option value="">{t('billing.selectCustomer')}</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                  </select>
                </FormField>

                <button
                  type="button"
                  onClick={() => setAddCustomerOpen(true)}
                  className={`${btnSecondary} shrink-0`}
                >
                  <UserPlus size={16} /> {t('billing.addNewCustomer')}
                </button>
              </div>
            </div>

            {/* Add Products / Services */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={productQuery}
                    onFocus={() => setShowProductResults(true)}
                    onBlur={() => setTimeout(() => setShowProductResults(false), 180)}
                    onChange={(e) => {
                      setProductQuery(e.target.value)
                      setShowProductResults(true)
                    }}
                    placeholder={t('billing.searchProductPlaceholder')}
                    className={`${inputClass} pl-9`}
                  />

                  {showProductResults && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {matchingProducts.length === 0 ? (
                        <div className="p-3 text-xs text-slate-500 text-center">
                          {t('billing.noProductMatch')}
                        </div>
                      ) : (
                        matchingProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              addProductLine(p)
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-800">{p.name}</p>
                              <p className="text-[11px] text-slate-500">
                                SKU: {p.sku} • GST {p.gstRate}%
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-[#172554] tabular-nums">
                                {formatINR(p.sellingPrice)}
                              </p>
                              <p
                                className={`text-[10px] font-medium ${
                                  p.currentStock <= p.minStock ? 'text-red-600' : 'text-emerald-600'
                                }`}
                              >
                                Stock: {p.currentStock}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => addServiceLine()}
                  className={btnSecondary}
                >
                  <Wrench size={16} className="text-[#2563EB]" /> {t('billing.addLabour')}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                <Info size={14} className="shrink-0" />
                <span>{t('billing.labourNote')}</span>
              </div>

              {formErrors.items && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formErrors.items}
                </div>
              )}

              {/* Line Items Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="py-2.5 px-3 text-left">{t('billing.itemType')}</th>
                      <th className="py-2.5 px-3 text-left min-w-[180px]">{t('billing.itemName')}</th>
                      <th className="py-2.5 px-2 text-right w-20">{t('common.quantity')}</th>
                      <th className="py-2.5 px-2 text-right w-28">{t('common.rate')}</th>
                      {draft.isGst && (
                        <th className="py-2.5 px-2 text-right w-20">{t('billing.gstPercent')}</th>
                      )}
                      <th className="py-2.5 px-3 text-right w-28">{t('common.amount')}</th>
                      <th className="py-2.5 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draft.items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={draft.isGst ? 7 : 6}
                          className="py-8 text-center text-slate-400"
                        >
                          {t('billing.atLeastOneItem')}
                        </td>
                      </tr>
                    ) : (
                      liveCalc.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                item.type === 'service'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {item.type === 'service' ? (
                                <Wrench size={11} />
                              ) : (
                                <Package size={11} />
                              )}
                              {item.type === 'service' ? t('billing.service') : t('billing.product')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateLine(item.id, 'name', e.target.value)}
                              placeholder={t('billing.itemName')}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateLine(item.id, 'quantity', Number(e.target.value) || 0)
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-right tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.rate}
                              onChange={(e) =>
                                updateLine(item.id, 'rate', e.target.value)
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-right tabular-nums"
                            />
                          </td>
                          {draft.isGst && (
                            <td className="py-2.5 px-2">
                              <select
                                value={item.gstRate}
                                onChange={(e) =>
                                  updateLine(item.id, 'gstRate', Number(e.target.value))
                                }
                                className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs text-right"
                              >
                                {[0, 5, 12, 18, 28].map((r) => (
                                  <option key={r} value={r}>
                                    {r}%
                                  </option>
                                ))}
                              </select>
                            </td>
                          )}
                          <td className="py-2.5 px-3 text-right font-semibold text-[#172554] tabular-nums">
                            {formatINRExact(item.amount)}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeLine(item.id)}
                              className="text-slate-400 hover:text-red-600 p-1"
                              aria-label="Remove item"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <FormField label={t('common.notes')}>
                <textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={t('common.optional')}
                  className={inputClass}
                />
              </FormField>
            </div>
          </div>

          {/* Right: Totals & Payment */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 sticky top-24">
              <h3 className="font-bold text-[#172554] border-b border-slate-100 pb-2">
                {t('common.summary')}
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('billing.productsSubtotal')}</span>
                  <span className="tabular-nums font-medium">{formatINRExact(liveCalc.productsSubtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('billing.labourSubtotal')}</span>
                  <span className="tabular-nums font-medium">{formatINRExact(liveCalc.labourSubtotal)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2">
                  <span className="text-slate-600 font-medium">{t('common.subtotal')}</span>
                  <span className="tabular-nums font-semibold">{formatINRExact(liveCalc.subtotal)}</span>
                </div>

                {/* Discount input */}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <select
                    value={draft.discountType}
                    onChange={(e) => setDraft((p) => ({ ...p, discountType: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="amount">{t('billing.discountFlat')}</option>
                    <option value="percent">{t('billing.discountPercent')}</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.discountValue}
                    onChange={(e) => setDraft((p) => ({ ...p, discountValue: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-right tabular-nums"
                  />
                </div>
                {liveCalc.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t('common.discount')}</span>
                    <span className="tabular-nums">- {formatINRExact(liveCalc.discountAmount)}</span>
                  </div>
                )}

                {draft.isGst && (
                  <div className="space-y-1 border-t border-slate-100 pt-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">{t('billing.taxableAmount')}</span>
                      <span className="tabular-nums">{formatINRExact(liveCalc.taxableAmount)}</span>
                    </div>
                    {draft.taxMode === 'igst' ? (
                      <div className="flex justify-between">
                        <span className="text-slate-500">{t('billing.igstLabel')}</span>
                        <span className="tabular-nums">{formatINRExact(liveCalc.igstAmount)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t('billing.cgst')}</span>
                          <span className="tabular-nums">{formatINRExact(liveCalc.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t('billing.sgst')}</span>
                          <span className="tabular-nums">{formatINRExact(liveCalc.sgstAmount)}</span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="flex justify-between text-base font-bold text-[#172554] border-t-2 border-slate-200 pt-3 mt-2">
                  <span>{t('common.grandTotal')}</span>
                  <span className="tabular-nums">{formatINRExact(liveCalc.grandTotal)}</span>
                </div>
              </div>

              {/* Payment details */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-xs font-bold text-slate-700">{t('billing.paymentDetails')}</p>

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'full', label: t('billing.fullPayment') },
                    { id: 'partial', label: t('billing.partialPayment') },
                    { id: 'unpaid', label: t('billing.unpaidCredit') },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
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
                      className={`px-2 py-2 rounded-lg text-[11px] font-medium border transition ${
                        draft.paymentOption === opt.id
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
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
                      value={draft.paidAmount}
                      onChange={(e) => setDraft((p) => ({ ...p, paidAmount: e.target.value }))}
                      className={`${inputClass} text-right tabular-nums`}
                    />
                  </FormField>
                )}

                {draft.paymentOption !== 'unpaid' && (
                  <FormField label={t('common.paymentMethod')}>
                    <select
                      value={draft.paymentMethod}
                      onChange={(e) => setDraft((p) => ({ ...p, paymentMethod: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="Cash">{t('paymentMethods.Cash')}</option>
                      <option value="UPI">{t('paymentMethods.UPI')}</option>
                      <option value="Card">{t('paymentMethods.Card')}</option>
                      <option value="Bank">{t('paymentMethods.Bank')}</option>
                    </select>
                  </FormField>
                )}

                <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('common.paid')}</span>
                    <strong className="text-emerald-700 tabular-nums">
                      {formatINRExact(liveCalc.paidAmount)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.balanceDue')}</span>
                    <strong className="text-red-700 tabular-nums">
                      {formatINRExact(liveCalc.dueAmount)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('list')
                    setEditingInvoice(null)
                  }}
                  className={`${btnSecondary} flex-1`}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className={`${btnPrimary} flex-1`}>
                  {editingInvoice ? t('billing.updateInvoice') : t('billing.saveInvoice')}
                </button>
              </div>
            </div>
          </div>
        </form>

        <PartyFormModal
          open={addCustomerOpen}
          onClose={() => setAddCustomerOpen(false)}
          title={t('customers.addCustomer')}
          nameLabel={t('customers.customerName')}
          onSubmit={handleInlineAddCustomer}
        />
      </div>
    )
  }

  // ---------- LIST VIEW ----------
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('billing.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('billing.subtitle')}</p>
        </div>
        <button type="button" onClick={openNewForm} className={btnPrimary}>
          <Plus size={17} /> {t('billing.createInvoice')}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('billing.totalInvoices')} value={invoices.length} icon={Printer} tone="blue" />
        <StatCard title={t('billing.totalBilled')} value={formatINR(summary.billed)} icon={IndianRupee} tone="indigo" />
        <StatCard title={t('billing.totalCollected')} value={formatINR(summary.collected)} icon={IndianRupee} tone="emerald" />
        <StatCard title={t('billing.totalDue')} value={formatINR(summary.due)} icon={IndianRupee} tone="amber" />
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={`${t('common.search')} ${t('billing.invoiceNo')}, ${t('billing.customer')}...`}
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">{t('common.all')} {t('common.status')}</option>
            <option value="Paid">{t('common.paid')}</option>
            <option value="Partial">{t('common.partial')}</option>
            <option value="Unpaid">{t('common.unpaid')}</option>
            <option value="unpaid">{t('common.pending')} ({t('common.partial')} + {t('common.unpaid')})</option>
          </select>

          <select
            value={gstFilter}
            onChange={(e) => {
              setGstFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">{t('common.all')}</option>
            <option value="gst">GST</option>
            <option value="nongst">Non-GST</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
          />

          {(search || statusFilter !== 'all' || gstFilter !== 'all' || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
                setGstFilter('all')
                setFromDate('')
                setToDate('')
                setPage(1)
              }}
              className="text-xs font-medium text-[#2563EB] hover:underline px-2"
            >
              {t('common.clearFilters')}
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
        ) : filteredInvoices.length === 0 ? (
          <EmptyState
            title={t('common.noData')}
            action={
              <button type="button" onClick={openNewForm} className={btnPrimary}>
                <Plus size={16} /> {t('billing.createInvoice')}
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">{t('billing.invoiceNo')}</th>
                  <th className="py-3 px-4">{t('common.date')}</th>
                  <th className="py-3 px-4">{t('billing.customer')}</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">{t('common.grandTotal')}</th>
                  <th className="py-3 px-4 text-right">{t('common.paid')}</th>
                  <th className="py-3 px-4 text-right">{t('common.due')}</th>
                  <th className="py-3 px-4">{t('common.status')}</th>
                  <th className="py-3 px-4 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-[#2563EB] whitespace-nowrap">
                      {inv.invoiceNo}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatDateDDMMYYYY(inv.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{inv.customerName}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={inv.isGst ? 'GST' : 'Non-GST'} />
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#172554]">
                      {formatINRExact(inv.grandTotal)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                      {formatINRExact(inv.paidAmount)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-red-700 font-medium">
                      {formatINRExact(inv.dueAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={inv.paymentStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {inv.dueAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => setPaymentTarget(inv)}
                            title={t('billing.recordAdditionalPayment')}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                          >
                            <IndianRupee size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          title={t('common.view')}
                          className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(inv)}
                          title={t('common.edit')}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(inv)}
                          title={t('common.delete')}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filteredInvoices.length}
          onPageChange={setPage}
        />
      </div>

      {/* Print Preview Modal */}
      <InvoicePrintModal
        invoice={previewInvoice}
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
      />

      {/* Record Payment Modal */}
      <PaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={t('billing.recordAdditionalPayment')}
        partyName={paymentTarget?.customerName || ''}
        refNo={paymentTarget?.invoiceNo || ''}
        dueAmount={paymentTarget?.dueAmount || 0}
        onSubmit={async (payload) => {
          try {
            await recordInvoicePayment(paymentTarget.id, payload)
            success(t('billing.paymentRecorded'))
          } catch (err) {
            showError(err?.message || t('common.error'))
          }
        }}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          try {
            await deleteInvoice(deleteTarget.id)
            success(t('billing.invoiceDeleted'))
          } catch (err) {
            showError(err?.message || t('common.error'))
          }
        }}
        message={`${t('common.confirmDeleteMsg')} (${deleteTarget?.invoiceNo || ''})`}
      />
    </div>
  )
}
