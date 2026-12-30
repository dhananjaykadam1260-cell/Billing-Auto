import { useState, useMemo, useEffect, useCallback } from 'react'
import { Plus, Search, Eye, Pencil, Trash2, Truck, IndianRupee, Clock } from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import PartyFormModal from '../../components/forms/PartyFormModal'
import { inputClass, btnPrimary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { supplierService } from '../../services/supplierService'
import { addMoney, formatINR, formatINRExact } from '../../utils/money'
import { formatDateDDMMYYYY } from '../../utils/date'

const PAYMENT_STATUS_MAP = {
  PAID: 'Paid',
  PARTIAL: 'Partial',
  UNPAID: 'Unpaid',
}

export default function Suppliers() {
  const { t } = useLanguage()
  const { success, error: toastError } = useToast()

  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [activeDetails, setActiveDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const refreshSuppliers = useCallback(async () => {
    const list = await supplierService.getAll()
    setSuppliers(Array.isArray(list) ? list : [])
    setLoadError('')
  }, [])

  useEffect(() => {
    let cancelled = false
    supplierService
      .getAll()
      .then((list) => {
        if (cancelled) return
        setSuppliers(Array.isArray(list) ? list : [])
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return suppliers
    return suppliers.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.gstin || '').toLowerCase().includes(q)
    )
  }, [suppliers, search])

  const stats = useMemo(
    () => ({
      total: suppliers.reduce((s, x) => addMoney(s, x.totalPurchases), 0),
      paid: suppliers.reduce((s, x) => addMoney(s, x.amountPaid), 0),
      due: suppliers.reduce((s, x) => addMoney(s, x.balance), 0),
    }),
    [suppliers]
  )

  const handleViewSupplier = async (supplier) => {
    setActiveDetails({ ...supplier, purchases: [] })
    setDetailsLoading(true)
    try {
      const details = await supplierService.getById(supplier.id)
      setActiveDetails(details)
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleSaveSupplier = async (payload) => {
    try {
      if (editing) {
        await supplierService.update(editing.id, payload)
        success(t('suppliers.supplierUpdated'))
      } else {
        await supplierService.create(payload)
        success(t('suppliers.supplierSaved'))
      }
      await refreshSuppliers()
      return true
    } catch (err) {
      toastError(err?.message || t('common.error'))
      return false
    }
  }

  const handleDeleteSupplier = async () => {
    if (!deleteTarget) return
    try {
      await supplierService.remove(deleteTarget.id)
      await refreshSuppliers()
      success(t('suppliers.supplierDeleted'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('suppliers.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('suppliers.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          className={btnPrimary}
        >
          <Plus size={17} /> {t('suppliers.addSupplier')}
        </button>
      </div>

      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('suppliers.title')} value={suppliers.length} icon={Truck} tone="blue" />
        <StatCard title={t('suppliers.totalPurchases')} value={formatINR(stats.total)} icon={IndianRupee} tone="indigo" />
        <StatCard title={t('suppliers.amountPaid')} value={formatINR(stats.paid)} icon={IndianRupee} tone="emerald" />
        <StatCard title={t('suppliers.remainingBalance')} value={formatINR(stats.due)} icon={Clock} tone="amber" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <div className="relative max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${t('common.search')} ${t('suppliers.supplierName')}, ${t('common.phone')}, GSTIN...`}
              className={`${inputClass} pl-9`}
            />
          </div>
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
                  <th className="py-3 px-4">{t('suppliers.supplierName')}</th>
                  <th className="py-3 px-4">{t('common.phone')}</th>
                  <th className="py-3 px-4">{t('common.gstin')}</th>
                  <th className="py-3 px-4 text-right">{t('suppliers.totalPurchases')}</th>
                  <th className="py-3 px-4 text-right">{t('suppliers.amountPaid')}</th>
                  <th className="py-3 px-4 text-right">{t('suppliers.remainingBalance')}</th>
                  <th className="py-3 px-4 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{s.name}</p>
                      {s.address && <p className="text-[11px] text-slate-500">{s.address}</p>}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">{s.phone}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{s.gstin || '-'}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium">{formatINRExact(s.totalPurchases)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(s.amountPaid)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#2563EB]">{formatINRExact(s.balance)}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => handleViewSupplier(s)} title={t('common.view')} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50">
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(s)
                            setFormOpen(true)
                          }}
                          title={t('common.edit')}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil size={16} />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(s)} title={t('common.delete')} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50">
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
      </div>

      {/* Supplier Details Modal */}
      <Modal
        open={Boolean(activeDetails)}
        onClose={() => setActiveDetails(null)}
        title={activeDetails?.name || ''}
        subtitle={`${activeDetails?.phone || ''}${activeDetails?.gstin ? ` • GSTIN: ${activeDetails.gstin}` : ''}`}
        size="lg"
      >
        {activeDetails && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-[11px] text-slate-500">{t('suppliers.totalPurchases')}</p>
                <p className="text-lg font-bold text-[#172554] tabular-nums">{formatINRExact(activeDetails.totalPurchases)}</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="text-[11px] text-emerald-700">{t('suppliers.amountPaid')}</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums">{formatINRExact(activeDetails.amountPaid)}</p>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-[11px] text-[#2563EB]">{t('suppliers.remainingBalance')}</p>
                <p className="text-lg font-bold text-[#2563EB] tabular-nums">{formatINRExact(activeDetails.balance)}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-600 mb-2">{t('suppliers.purchaseHistory')}</h4>
              {detailsLoading ? (
                <p className="text-xs text-slate-400 py-2">{t('common.loading')}</p>
              ) : !activeDetails.purchases || activeDetails.purchases.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">{t('common.noData')}</p>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-left">{t('purchases.billNo')}</th>
                        <th className="py-2 px-3 text-left">{t('common.date')}</th>
                        <th className="py-2 px-3 text-right">{t('common.grandTotal')}</th>
                        <th className="py-2 px-3 text-right">{t('common.due')}</th>
                        <th className="py-2 px-3">{t('common.status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeDetails.purchases.map((pur) => (
                        <tr key={pur.id}>
                          <td className="py-2 px-3 font-semibold text-[#2563EB]">{pur.billNo}</td>
                          <td className="py-2 px-3">{formatDateDDMMYYYY(pur.date)}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{formatINRExact(pur.grandTotal)}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-red-700">{formatINRExact(pur.dueAmount)}</td>
                          <td className="py-2 px-3">
                            <StatusBadge status={PAYMENT_STATUS_MAP[pur.paymentStatus] || pur.paymentStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-600 mb-2">{t('suppliers.paymentHistory')}</h4>
              <p className="text-xs text-slate-400 py-2">
                Payment history and payment recording require the Purchases &amp; Payments backend module.
              </p>
            </div>
          </div>
        )}
      </Modal>

      <PartyFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('suppliers.editSupplier') : t('suppliers.addSupplier')}
        nameLabel={t('suppliers.supplierName')}
        initialData={editing}
        onSubmit={handleSaveSupplier}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteSupplier}
        message={`${t('common.confirmDeleteMsg')} (${deleteTarget?.name || ''})`}
      />
    </div>
  )
}
