import { useState, useMemo, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  Package,
  AlertTriangle,
  IndianRupee,
  History,
} from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import Pagination from '../../components/common/Pagination'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { productService } from '../../services/productService'
import { formatINR, multiplyMoney, addMoney } from '../../utils/money'
import { formatDateDDMMYYYY } from '../../utils/date'

const PAGE_SIZE = 10

const PRODUCT_CATEGORIES = [
  'Engine Oil',
  'Brakes',
  'Filters',
  'Electrical',
  'Chains & Sprockets',
  'Tyres & Tubes',
  'Body Parts',
  'Cables',
  'General Spares',
]

const MOVEMENT_TYPE_LABELS = {
  OPENING_STOCK: 'Opening Stock',
  STOCK_IN: 'Stock In',
  STOCK_OUT: 'Stock Out',
  ADJUSTMENT: 'Adjustment',
  PURCHASE: 'Purchase',
  SALE: 'Sale',
}

function emptyProduct() {
  return {
    name: '',
    sku: '',
    category: 'General Spares',
    description: '',
    purchasePrice: '',
    sellingPrice: '',
    gstRate: 18,
    currentStock: 0,
    minStock: 5,
  }
}

export default function Products() {
  const { t } = useLanguage()
  const { success, error: toastError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [products, setProducts] = useState([])
  const [stockMovements, setStockMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)

  const [tab, setTab] = useState('products') // products | movements
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [page, setPage] = useState(1)

  // Modals
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyProduct)
  const [formErrors, setFormErrors] = useState({})

  const [adjustTarget, setAdjustTarget] = useState(null)
  const [adjustForm, setAdjustForm] = useState({ type: 'in', quantity: 1, reason: '' })
  const [adjustError, setAdjustError] = useState('')

  const [deleteTarget, setDeleteTarget] = useState(null)

  const refreshData = useCallback(async () => {
    const [prodList, movementList] = await Promise.all([
      productService.getAll(),
      productService.getStockMovements(),
    ])
    setProducts(Array.isArray(prodList) ? prodList : [])
    setStockMovements(Array.isArray(movementList) ? movementList : [])
    setLoadError('')
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([productService.getAll(), productService.getStockMovements()])
      .then(([prodList, movementList]) => {
        if (cancelled) return
        setProducts(Array.isArray(prodList) ? prodList : [])
        setStockMovements(Array.isArray(movementList) ? movementList : [])
        setLoadError('')
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(err?.message || t('common.error'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t])

  useEffect(() => {
    if (searchParams.get('filter') === 'low') {
      setLowStockOnly(true)
      searchParams.delete('filter')
      setSearchParams(searchParams, { replace: true })
    }
    if (searchParams.get('new') === '1') {
      setEditing(null)
      setForm(emptyProduct())
      setFormErrors({})
      setFormOpen(true)
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const stats = useMemo(() => {
    const stockValue = products.reduce(
      (sum, p) => addMoney(sum, multiplyMoney(p.purchasePrice, p.currentStock)),
      0
    )
    const lowCount = products.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock).length
    const outCount = products.filter((p) => p.currentStock <= 0).length
    return { stockValue, lowCount, outCount }
  }, [products])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      if (q) {
        const hit =
          (p.name || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false
      if (lowStockOnly && p.currentStock > p.minStock) return false
      return true
    })
  }, [products, search, categoryFilter, lowStockOnly])

  const paginatedProducts = useMemo(
    () => filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredProducts, page]
  )

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase()
    return stockMovements.filter((m) => {
      if (!q) return true
      return (
        (m.productName || '').toLowerCase().includes(q) ||
        (m.sku || '').toLowerCase().includes(q) ||
        (m.reference || '').toLowerCase().includes(q)
      )
    })
  }, [stockMovements, search])

  const openAdd = () => {
    setEditing(null)
    setForm(emptyProduct())
    setFormErrors({})
    setFormOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category || 'General Spares',
      description: product.description || '',
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      gstRate: product.gstRate,
      currentStock: product.currentStock,
      minStock: product.minStock,
    })
    setFormErrors({})
    setFormOpen(true)
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = t('validation.required')
    if (!form.sku.trim()) errs.sku = t('validation.required')
    const skuNorm = form.sku.trim().toUpperCase()
    const duplicate = products.some((p) => p.sku === skuNorm && p.id !== editing?.id)
    if (duplicate) errs.sku = t('products.duplicateSku')
    if (Number(form.purchasePrice) < 0 || form.purchasePrice === '') errs.purchasePrice = t('validation.nonNegative')
    if (Number(form.sellingPrice) <= 0) errs.sellingPrice = t('validation.positiveNumber')

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs)
      return
    }

    const payload = {
      name: form.name.trim(),
      sku: skuNorm,
      category: form.category,
      description: form.description || '',
      purchasePrice: Number(form.purchasePrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      gstRate: Number(form.gstRate) || 0,
      currentStock: editing ? editing.currentStock : Math.max(0, Number(form.currentStock) || 0),
      minStock: Math.max(0, Number(form.minStock) || 0),
    }

    setSaving(true)
    try {
      if (editing) {
        await productService.update(editing.id, payload)
        success(t('products.productUpdated'))
      } else {
        await productService.create(payload)
        success(t('products.productSaved'))
      }
      await refreshData()
      setFormOpen(false)
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAdjust = async (e) => {
    e.preventDefault()
    const qty = Number(adjustForm.quantity)
    if (!Number.isFinite(qty) || (adjustForm.type === 'set' ? qty < 0 : qty <= 0)) {
      setAdjustError(adjustForm.type === 'set' ? t('validation.nonNegative') : t('validation.positiveNumber'))
      return
    }

    setSaving(true)
    try {
      await productService.adjustStock(adjustTarget.id, {
        type: adjustForm.type,
        quantity: Math.floor(qty),
        reason: adjustForm.reason || '',
      })
      await refreshData()
      success(t('products.stockUpdated'))
      setAdjustTarget(null)
    } catch (err) {
      setAdjustError(err?.message || t('common.error'))
      toastError(err?.message || t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return
    try {
      await productService.remove(deleteTarget.id)
      await refreshData()
      success(t('products.productDeleted'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    }
  }

  const getStockStatus = (p) => {
    if (p.currentStock <= 0) return 'Out of Stock'
    if (p.currentStock <= p.minStock) return 'Low Stock'
    return 'In Stock'
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('products.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('products.subtitle')}</p>
        </div>
        <button type="button" onClick={openAdd} className={btnPrimary}>
          <Plus size={17} /> {t('products.addProduct')}
        </button>
      </div>

      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('dashboard.totalProducts')} value={products.length} icon={Package} tone="blue" />
        <StatCard title={t('products.stockValue')} value={formatINR(stats.stockValue)} icon={IndianRupee} tone="emerald" />
        <StatCard
          title={t('products.lowStockCount')}
          value={stats.lowCount}
          icon={AlertTriangle}
          tone="amber"
          onClick={() => {
            setTab('products')
            setLowStockOnly((v) => !v)
          }}
        />
        <StatCard title={t('products.outOfStockCount')} value={stats.outCount} icon={AlertTriangle} tone="red" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Tabs + Search */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                tab === 'products' ? 'bg-white text-[#172554] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Package size={14} /> {t('products.productList')}
            </button>
            <button
              type="button"
              onClick={() => setTab('movements')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                tab === 'movements' ? 'bg-white text-[#172554] shadow-xs' : 'text-slate-600'
              }`}
            >
              <History size={14} /> {t('products.stockMovements')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[240px]">
            <div className="relative flex-1 max-w-xs">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={`${t('common.search')} ${t('products.productName')}, SKU...`}
                className={`${inputClass} pl-9`}
              />
            </div>

            {tab === 'products' && (
              <>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value)
                    setPage(1)
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
                >
                  <option value="all">{t('products.allCategories')}</option>
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lowStockOnly}
                    onChange={(e) => {
                      setLowStockOnly(e.target.checked)
                      setPage(1)
                    }}
                    className="accent-[#2563EB]"
                  />
                  {t('products.lowStockFilter')}
                </label>
              </>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">{t('common.loading')}</div>
        ) : tab === 'products' ? (
          filteredProducts.length === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3 px-4">{t('products.productName')}</th>
                      <th className="py-3 px-4">{t('products.sku')}</th>
                      <th className="py-3 px-4">{t('common.category')}</th>
                      <th className="py-3 px-4 text-right">{t('products.purchasePrice')}</th>
                      <th className="py-3 px-4 text-right">{t('products.sellingPrice')}</th>
                      <th className="py-3 px-4 text-right">GST %</th>
                      <th className="py-3 px-4 text-right">{t('products.currentStock')}</th>
                      <th className="py-3 px-4">{t('common.status')}</th>
                      <th className="py-3 px-4 text-right">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-800">{p.name}</p>
                          {p.description && <p className="text-[11px] text-slate-500 truncate max-w-[220px]">{p.description}</p>}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.sku}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{p.category || '-'}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINR(p.purchasePrice)}</td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#172554]">{formatINR(p.sellingPrice)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-xs">{p.gstRate}%</td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold">
                          {p.currentStock}{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            (min {p.minStock})
                          </span>
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={getStockStatus(p)} /></td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustTarget(p)
                                setAdjustForm({ type: 'in', quantity: 1, reason: '' })
                                setAdjustError('')
                              }}
                              title={t('products.adjustStock')}
                              className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50"
                            >
                              <ArrowUpDown size={16} />
                            </button>
                            <button type="button" onClick={() => openEdit(p)} title={t('common.edit')} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                              <Pencil size={16} />
                            </button>
                            <button type="button" onClick={() => setDeleteTarget(p)} title={t('common.delete')} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={PAGE_SIZE} totalItems={filteredProducts.length} onPageChange={setPage} />
            </>
          )
        ) : (
          <div className="overflow-x-auto">
            {filteredMovements.length === 0 ? (
              <EmptyState title={t('common.noData')} />
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">{t('common.date')}</th>
                    <th className="py-3 px-4">{t('products.productName')}</th>
                    <th className="py-3 px-4">{t('products.movementType')}</th>
                    <th className="py-3 px-4 text-right">{t('products.changeQty')}</th>
                    <th className="py-3 px-4 text-right">{t('products.afterStock')}</th>
                    <th className="py-3 px-4">{t('products.reference')}</th>
                    <th className="py-3 px-4">{t('common.notes')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50 text-xs">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">{formatDateDDMMYYYY(m.date)}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800">{m.productName}</p>
                        <p className="text-[10px] font-mono text-slate-400">{m.sku}</p>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{MOVEMENT_TYPE_LABELS[m.type] || m.type}</td>
                      <td className={`py-3 px-4 text-right font-bold tabular-nums ${m.change >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                        {m.change >= 0 ? `+${m.change}` : m.change}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">{m.afterStock}</td>
                      <td className="py-3 px-4 font-mono text-[#2563EB]">{m.reference || '-'}</td>
                      <td className="py-3 px-4 text-slate-500">{m.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('products.editProduct') : t('products.addProduct')}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondary}>
              {t('common.cancel')}
            </button>
            <button type="submit" form="product-form" disabled={saving} className={btnPrimary}>
              {t('common.save')}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={t('products.productName')} required error={formErrors.name}>
              <input type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={inputClass} />
            </FormField>
            <FormField label={t('products.sku')} required error={formErrors.sku}>
              <input type="text" value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))} className={`${inputClass} uppercase font-mono`} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={t('common.category')}>
              <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className={inputClass}>
                {PRODUCT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormField>
            <FormField label={t('products.gstPercent')}>
              <select value={form.gstRate} onChange={(e) => setForm((p) => ({ ...p, gstRate: Number(e.target.value) }))} className={inputClass}>
                {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label={t('products.purchasePrice')} required error={formErrors.purchasePrice}>
              <input type="number" min="0" step="0.01" value={form.purchasePrice} onChange={(e) => setForm((p) => ({ ...p, purchasePrice: e.target.value }))} className={inputClass} />
            </FormField>
            <FormField label={t('products.sellingPrice')} required error={formErrors.sellingPrice}>
              <input type="number" min="0" step="0.01" value={form.sellingPrice} onChange={(e) => setForm((p) => ({ ...p, sellingPrice: e.target.value }))} className={inputClass} />
            </FormField>
            {!editing && (
              <FormField label={t('products.currentStock')}>
                <input type="number" min="0" value={form.currentStock} onChange={(e) => setForm((p) => ({ ...p, currentStock: e.target.value }))} className={inputClass} />
              </FormField>
            )}
            <FormField label={t('products.minStock')}>
              <input type="number" min="0" value={form.minStock} onChange={(e) => setForm((p) => ({ ...p, minStock: e.target.value }))} className={inputClass} />
            </FormField>
          </div>

          <FormField label={t('common.description')}>
            <textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={inputClass} />
          </FormField>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`${t('products.adjustStock')} — ${adjustTarget?.name || ''}`}
        subtitle={`SKU: ${adjustTarget?.sku || ''} • ${t('products.currentStock')}: ${adjustTarget?.currentStock ?? 0}`}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAdjustTarget(null)} className={btnSecondary}>{t('common.cancel')}</button>
            <button type="submit" form="adjust-stock-form" disabled={saving} className={btnPrimary}>{t('common.save')}</button>
          </>
        }
      >
        <form id="adjust-stock-form" onSubmit={handleSaveAdjust} className="space-y-4">
          <FormField label={t('products.adjustmentType')}>
            <select value={adjustForm.type} onChange={(e) => setAdjustForm((p) => ({ ...p, type: e.target.value }))} className={inputClass}>
              <option value="in">{t('products.stockIn')}</option>
              <option value="out">{t('products.stockOut')}</option>
              <option value="set">{t('products.manualAdjustment')}</option>
            </select>
          </FormField>
          <FormField label={t('common.quantity')} required error={adjustError}>
            <input
              type="number"
              min="0"
              value={adjustForm.quantity}
              onChange={(e) => {
                setAdjustForm((p) => ({ ...p, quantity: e.target.value }))
                setAdjustError('')
              }}
              className={inputClass}
            />
          </FormField>
          <FormField label={t('products.reason')}>
            <input
              type="text"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Stock count / damaged / returned"
              className={inputClass}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProduct}
        message={`${t('common.confirmDeleteMsg')} (${deleteTarget?.name || ''})`}
      />
    </div>
  )
}
