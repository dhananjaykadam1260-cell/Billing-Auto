import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  ArrowLeft,
  ShoppingCart,
  IndianRupee,
  Info,
} from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import Pagination from '../../components/common/Pagination'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import PaymentModal from '../../components/forms/PaymentModal'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { calculatePurchaseTotals, formatINR, formatINRExact, addMoney } from '../../utils/money'
import { getTodayISO, formatDateDDMMYYYY, isDateInRange } from '../../utils/date'
import { createId } from '../../services/dataService'

const PAGE_SIZE = 8

function emptyDraft() {
  return {
    billNo: '',
    date: getTodayISO(),
    supplierId: '',
    isGst: true,
    taxMode: 'cgst_sgst',
    paymentOption: 'full',
    paymentMethod: 'Bank',
    paidAmount: '',
    notes: '',
    items: [],
  }
}

export default function Purchases() {
  const { t } = useLanguage()
  const {
    purchases,
    suppliers,
    products,
    loading,
    createPurchase,
    updatePurchase,
    deletePurchase,
    recordPurchasePayment,
  } = useAppData()
  const { success, error: showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [mode, setMode] = useState('list')
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [errors, setErrors] = useState({})
  const [selectedProductId, setSelectedProductId] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  // Modals
  const [viewTarget, setViewTarget] = useState(null)
  const [paymentTarget, setPaymentTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null)
      setDraft(emptyDraft())
      setErrors({})
      setMode('form')
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const liveCalc = useMemo(() => {
    const base = calculatePurchaseTotals({
      items: draft.items,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      paidAmount: 0,
    })
    const effectivePaid =
      draft.paymentOption === 'full'
        ? base.grandTotal
        : draft.paymentOption === 'partial'
        ? Math.max(0, Math.min(base.grandTotal, Number(draft.paidAmount) || 0))
        : 0

    return calculatePurchaseTotals({
      items: draft.items,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      paidAmount: effectivePaid,
    })
  }, [draft])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return purchases.filter((pur) => {
      if (q) {
        const hit =
          pur.billNo.toLowerCase().includes(q) ||
          pur.supplierName.toLowerCase().includes(q)
        if (!hit) return false
      }
      if (statusFilter !== 'all' && pur.paymentStatus !== statusFilter) return false
      if ((fromDate || toDate) && !isDateInRange(pur.date, fromDate, toDate)) return false
      return true
    })
  }, [purchases, search, statusFilter, fromDate, toDate])

  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  )

  const totals = useMemo(
    () => ({
      total: purchases.reduce((s, p) => addMoney(s, p.grandTotal), 0),
      paid: purchases.reduce((s, p) => addMoney(s, p.paidAmount), 0),
      due: purchases.reduce((s, p) => addMoney(s, p.dueAmount), 0),
    }),
    [purchases]
  )

  const openNew = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setErrors({})
    setMode('form')
  }

  const openEdit = (pur) => {
    setEditing(pur)
    const option =
      pur.paymentStatus === 'Paid'
        ? 'full'
        : pur.paymentStatus === 'Partial'
        ? 'partial'
        : 'unpaid'
    setDraft({
      billNo: pur.billNo,
      date: pur.date,
      supplierId: pur.supplierId,
      isGst: pur.isGst,
      taxMode: pur.taxMode || 'cgst_sgst',
      paymentOption: option,
      paymentMethod: pur.paymentMethod || 'Bank',
      paidAmount: String(pur.paidAmount || ''),
      notes: pur.notes || '',
      items: pur.items.map((it) => ({
        id: it.id || createId('pi'),
        productId: it.productId,
        name: it.name,
        sku: it.sku,
        quantity: it.quantity,
        rate: it.rate,
        gstRate: it.gstRate,
      })),
    })
    setErrors({})
    setMode('form')
  }

  const addProductItem = () => {
    const product = products.find((p) => String(p.id) === String(selectedProductId))
    if (!product) return
    setDraft((prev) => {
      const idx = prev.items.findIndex((it) => String(it.productId) === String(product.id))
      if (idx > -1) {
        const nextItems = [...prev.items]
        nextItems[idx] = { ...nextItems[idx], quantity: Number(nextItems[idx].quantity) + 1 }
        return { ...prev, items: nextItems }
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: createId('pi'),
            productId: product.id,
            name: product.name,
            sku: product.sku,
            quantity: 1,
            rate: product.purchasePrice,
            gstRate: product.gstRate,
          },
        ],
      }
    })
    setSelectedProductId('')
    if (errors.items) setErrors((e) => ({ ...e, items: '' }))
  }

  const updateItem = (itemId, field, value) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)),
    }))
  }

  const removeItem = (itemId) => {
    setDraft((prev) => ({ ...prev, items: prev.items.filter((it) => it.id !== itemId) }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!draft.supplierId) errs.supplierId = t('validation.required')
    if (!draft.billNo.trim()) errs.billNo = t('validation.required')
    if (draft.items.length === 0) errs.items = t('billing.atLeastOneItem')
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      showError(errs.supplierId || errs.billNo || errs.items)
      return
    }

    const payload = {
      billNo: draft.billNo,
      date: draft.date,
      supplierId: draft.supplierId,
      isGst: draft.isGst,
      taxMode: draft.taxMode,
      paymentMethod: draft.paymentMethod,
      paidAmount: liveCalc.paidAmount,
      notes: draft.notes,
      items: draft.items,
    }

    try {
      if (editing) {
        await updatePurchase(editing.id, payload)
        success(t('purchases.purchaseUpdated'))
      } else {
        await createPurchase(payload)
        success(t('purchases.purchaseSaved'))
      }
      setMode('list')
      setEditing(null)
    } catch (err) {
      showError(err?.message || t('common.error'))
    }
  }

  if (mode === 'form') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('list')
              setEditing(null)
            }}
            className={btnSecondary}
          >
            <ArrowLeft size={16} /> {t('common.back')}
          </button>
          <div>
            <h2 className="text-lg font-bold text-[#172554]">
              {editing ? t('purchases.editPurchase') : t('purchases.newPurchase')}
            </h2>
            <p className="text-xs text-slate-500">{t('purchases.autoStockNote')}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FormField label={t('purchases.supplier')} required error={errors.supplierId} className="sm:col-span-2">
                  <select
                    value={draft.supplierId}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, supplierId: e.target.value }))
                      if (errors.supplierId) setErrors((er) => ({ ...er, supplierId: '' }))
                    }}
                    className={inputClass}
                  >
                    <option value="">{t('purchases.selectSupplier')}</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label={t('purchases.billNo')} required error={errors.billNo}>
                  <input
                    type="text"
                    value={draft.billNo}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, billNo: e.target.value }))
                      if (errors.billNo) setErrors((er) => ({ ...er, billNo: '' }))
                    }}
                    placeholder={t('purchases.billNo')}
                    className={inputClass}
                  />
                </FormField>

                <FormField label={t('purchases.purchaseDate')} required>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                    className={inputClass}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={t('billing.invoiceType')}>
                  <select
                    value={draft.isGst ? 'gst' : 'nongst'}
                    onChange={(e) => setDraft((p) => ({ ...p, isGst: e.target.value === 'gst' }))}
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
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className={`${inputClass} flex-1 min-w-[220px]`}
                >
                  <option value="">{t('common.selectOption')} ({t('products.productName')})</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — SKU: {p.sku} (Stock: {p.currentStock})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addProductItem}
                  disabled={!selectedProductId}
                  className={btnPrimary}
                >
                  <Plus size={16} /> {t('purchases.addItem')}
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                <Info size={14} className="shrink-0" />
                <span>{t('purchases.autoStockNote')}</span>
              </div>

              {errors.items && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {errors.items}
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="py-2.5 px-3 text-left">{t('products.productName')}</th>
                      <th className="py-2.5 px-2 text-right w-20">{t('common.quantity')}</th>
                      <th className="py-2.5 px-2 text-right w-28">{t('purchases.purchaseRate')}</th>
                      {draft.isGst && <th className="py-2.5 px-2 text-right w-20">GST %</th>}
                      <th className="py-2.5 px-3 text-right w-28">{t('common.total')}</th>
                      <th className="py-2.5 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draft.items.length === 0 ? (
                      <tr>
                        <td colSpan={draft.isGst ? 6 : 5} className="py-8 text-center text-slate-400">
                          {t('billing.atLeastOneItem')}
                        </td>
                      </tr>
                    ) : (
                      liveCalc.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-slate-800">{item.name}</p>
                            <p className="text-[10px] text-slate-500">SKU: {item.sku}</p>
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value) || 0)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-right tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.rate}
                              onChange={(e) => updateItem(item.id, 'rate', e.target.value)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-right tabular-nums"
                            />
                          </td>
                          {draft.isGst && (
                            <td className="py-2.5 px-2">
                              <select
                                value={item.gstRate}
                                onChange={(e) => updateItem(item.id, 'gstRate', Number(e.target.value))}
                                className="w-full rounded border border-slate-200 px-1.5 py-1 text-right"
                              >
                                {[0, 5, 12, 18, 28].map((r) => (
                                  <option key={r} value={r}>{r}%</option>
                                ))}
                              </select>
                            </td>
                          )}
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#172554]">
                            {formatINRExact(item.totalAmount)}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="text-slate-400 hover:text-red-600 p-1"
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
                  className={inputClass}
                />
              </FormField>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit sticky top-24">
            <h3 className="font-bold text-[#172554] border-b border-slate-100 pb-2">
              {t('common.summary')}
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">{t('common.subtotal')}</span>
                <span className="tabular-nums font-medium">{formatINRExact(liveCalc.subtotal)}</span>
              </div>
              {draft.isGst && draft.taxMode === 'igst' && (
                <div className="flex justify-between">
                  <span className="text-slate-500">IGST</span>
                  <span className="tabular-nums">{formatINRExact(liveCalc.igstAmount)}</span>
                </div>
              )}
              {draft.isGst && draft.taxMode !== 'igst' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">CGST</span>
                    <span className="tabular-nums">{formatINRExact(liveCalc.cgstAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">SGST</span>
                    <span className="tabular-nums">{formatINRExact(liveCalc.sgstAmount)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-base font-bold text-[#172554] border-t-2 border-slate-200 pt-2">
                <span>{t('common.grandTotal')}</span>
                <span className="tabular-nums">{formatINRExact(liveCalc.grandTotal)}</span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'full', label: t('common.paid') },
                  { id: 'partial', label: t('common.partial') },
                  { id: 'unpaid', label: t('common.unpaid') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        paymentOption: opt.id,
                        paidAmount: opt.id === 'full' ? String(liveCalc.grandTotal) : opt.id === 'unpaid' ? '0' : p.paidAmount,
                      }))
                    }
                    className={`px-2 py-2 rounded-lg text-[11px] font-medium border ${
                      draft.paymentOption === opt.id
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {draft.paymentOption === 'partial' && (
                <FormField label={t('purchases.paidAmount')}>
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
                    <option value="Bank">{t('paymentMethods.Bank')}</option>
                    <option value="UPI">{t('paymentMethods.UPI')}</option>
                    <option value="Cash">{t('paymentMethods.Cash')}</option>
                    <option value="Card">{t('paymentMethods.Card')}</option>
                  </select>
                </FormField>
              )}

              <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('purchases.paidAmount')}</span>
                  <strong className="text-emerald-700 tabular-nums">{formatINRExact(liveCalc.paidAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('purchases.unpaidAmount')}</span>
                  <strong className="text-red-700 tabular-nums">{formatINRExact(liveCalc.dueAmount)}</strong>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('list')
                  setEditing(null)
                }}
                className={`${btnSecondary} flex-1`}
              >
                {t('common.cancel')}
              </button>
              <button type="submit" className={`${btnPrimary} flex-1`}>
                {editing ? t('purchases.updatePurchase') : t('purchases.savePurchase')}
              </button>
            </div>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('purchases.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('purchases.subtitle')}</p>
        </div>
        <button type="button" onClick={openNew} className={btnPrimary}>
          <Plus size={17} /> {t('purchases.newPurchase')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title={t('purchases.totalPurchases')} value={formatINR(totals.total)} icon={ShoppingCart} tone="blue" />
        <StatCard title={t('purchases.paidAmount')} value={formatINR(totals.paid)} icon={IndianRupee} tone="emerald" />
        <StatCard title={t('purchases.unpaidAmount')} value={formatINR(totals.due)} icon={IndianRupee} tone="amber" />
      </div>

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
              placeholder={`${t('common.search')} ${t('purchases.billNo')}, ${t('purchases.supplier')}...`}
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
          </select>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
        ) : filtered.length === 0 ? (
          <EmptyState title={t('common.noData')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">{t('purchases.billNo')}</th>
                  <th className="py-3 px-4">{t('common.date')}</th>
                  <th className="py-3 px-4">{t('purchases.supplier')}</th>
                  <th className="py-3 px-4 text-right">{t('common.grandTotal')}</th>
                  <th className="py-3 px-4 text-right">{t('purchases.paidAmount')}</th>
                  <th className="py-3 px-4 text-right">{t('purchases.unpaidAmount')}</th>
                  <th className="py-3 px-4">{t('common.status')}</th>
                  <th className="py-3 px-4 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((pur) => (
                  <tr key={pur.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-[#2563EB]">{pur.billNo}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{formatDateDDMMYYYY(pur.date)}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{pur.supplierName}</td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatINRExact(pur.grandTotal)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(pur.paidAmount)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-red-700 font-medium">{formatINRExact(pur.dueAmount)}</td>
                    <td className="py-3 px-4"><StatusBadge status={pur.paymentStatus} /></td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {pur.dueAmount > 0 && (
                          <button type="button" onClick={() => setPaymentTarget(pur)} title={t('purchases.recordPayment')} className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50">
                            <IndianRupee size={16} />
                          </button>
                        )}
                        <button type="button" onClick={() => setViewTarget(pur)} title={t('common.view')} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50">
                          <Eye size={16} />
                        </button>
                        <button type="button" onClick={() => openEdit(pur)} title={t('common.edit')} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                          <Pencil size={16} />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(pur)} title={t('common.delete')} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50">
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
        <Pagination page={page} pageSize={PAGE_SIZE} totalItems={filtered.length} onPageChange={setPage} />
      </div>

      {/* Purchase Detail Modal */}
      <Modal
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        title={`${t('purchases.viewPurchase')} — ${viewTarget?.billNo || ''}`}
        subtitle={`${viewTarget?.supplierName || ''} • ${formatDateDDMMYYYY(viewTarget?.date)}`}
        size="lg"
      >
        {viewTarget && (
          <div className="space-y-4 text-xs">
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 text-left">{t('products.productName')}</th>
                    <th className="py-2 px-3 text-right">{t('common.quantity')}</th>
                    <th className="py-2 px-3 text-right">{t('common.rate')}</th>
                    <th className="py-2 px-3 text-right">GST</th>
                    <th className="py-2 px-3 text-right">{t('common.total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewTarget.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 px-3 font-medium">{it.name} <span className="text-slate-400">({it.sku})</span></td>
                      <td className="py-2 px-3 text-right tabular-nums">{it.quantity}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{formatINRExact(it.rate)}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{it.gstRate}% ({formatINRExact(it.taxAmount)})</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatINRExact(it.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 space-y-1 max-w-xs ml-auto">
              <div className="flex justify-between"><span>{t('common.subtotal')}</span><span className="tabular-nums">{formatINRExact(viewTarget.subtotal)}</span></div>
              <div className="flex justify-between"><span>{t('common.tax')}</span><span className="tabular-nums">{formatINRExact(viewTarget.totalTax)}</span></div>
              <div className="flex justify-between font-bold text-sm border-t border-slate-200 pt-1"><span>{t('common.grandTotal')}</span><span className="tabular-nums">{formatINRExact(viewTarget.grandTotal)}</span></div>
              <div className="flex justify-between text-emerald-700"><span>{t('purchases.paidAmount')}</span><span className="tabular-nums">{formatINRExact(viewTarget.paidAmount)}</span></div>
              <div className="flex justify-between text-red-700 font-semibold"><span>{t('purchases.unpaidAmount')}</span><span className="tabular-nums">{formatINRExact(viewTarget.dueAmount)}</span></div>
            </div>
          </div>
        )}
      </Modal>

      <PaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={t('purchases.recordPayment')}
        partyName={paymentTarget?.supplierName || ''}
        refNo={paymentTarget?.billNo || ''}
        dueAmount={paymentTarget?.dueAmount || 0}
        onSubmit={async (payload) => {
          try {
            await recordPurchasePayment(paymentTarget.id, payload)
            success(t('billing.paymentRecorded'))
          } catch (err) {
            showError(err?.message || t('common.error'))
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          try {
            await deletePurchase(deleteTarget.id)
            success(t('purchases.purchaseDeleted'))
          } catch (err) {
            showError(err?.message || t('common.error'))
          }
        }}
        message={`${t('common.confirmDeleteMsg')} (${deleteTarget?.billNo || ''})`}
      />
    </div>
  )
}
