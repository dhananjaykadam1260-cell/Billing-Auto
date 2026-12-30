import { useState, useMemo, useEffect, useCallback } from 'react'
import { Plus, Search, Eye, Pencil, Trash2, Users, IndianRupee, Clock, RefreshCw } from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import PartyFormModal from '../../components/forms/PartyFormModal'
import { inputClass, btnPrimary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { customerService } from '../../services/customerService'
import { googleContactsService } from '../../services/googleContactsService'
import { addMoney, formatINR, formatINRExact } from '../../utils/money'
import { formatDateDDMMYYYY } from '../../utils/date'

const PAYMENT_STATUS_MAP = {
  PAID: 'Paid',
  PARTIAL: 'Partial',
  UNPAID: 'Unpaid',
}

export default function Customers() {
  const { t } = useLanguage()
  const { success, error: toastError } = useToast()

  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [search, setSearch] = useState('')
  const [balanceFilter, setBalanceFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [activeDetails, setActiveDetails] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [syncingId, setSyncingId] = useState(null)

  const refreshCustomers = useCallback(async () => {
    const list = await customerService.getAll()
    setCustomers(Array.isArray(list) ? list : [])
    setLoadError('')
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([customerService.getAll(), googleContactsService.getStatus()])
      .then(([listRes, googleRes]) => {
        if (cancelled) return
        if (listRes.status === 'fulfilled') {
          setCustomers(Array.isArray(listRes.value) ? listRes.value : [])
          setLoadError('')
        } else {
          setLoadError(listRes.reason?.message || t('common.error'))
        }
        if (googleRes.status === 'fulfilled' && googleRes.value) {
          setGoogleConnected(Boolean(googleRes.value.connected))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t])

  const handleRetrySync = async (customer) => {
    setSyncingId(customer.id)
    try {
      const updated = await googleContactsService.syncCustomer(customer.id)
      setCustomers((prev) => prev.map((c) => (c.id === customer.id ? updated : c)))
      if (activeDetails && activeDetails.id === customer.id) {
        setActiveDetails((prev) => (prev ? { ...prev, ...updated } : prev))
      }
      if (updated?.googleSyncStatus === 'SYNCED') {
        success(t('google.syncSuccess'))
      } else {
        toastError(updated?.googleSyncError || t('google.syncFailed'))
      }
    } catch (err) {
      toastError(err?.message || t('google.syncFailed'))
    } finally {
      setSyncingId(null)
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return customers.filter((c) => {
      if (q) {
        const hit =
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q)
        if (!hit) return false
      }
      if (balanceFilter === 'due' && Number(c.balance) <= 0) return false
      if (balanceFilter === 'settled' && Number(c.balance) > 0) return false
      return true
    })
  }, [customers, search, balanceFilter])

  const stats = useMemo(
    () => ({
      totalBilled: customers.reduce((s, c) => addMoney(s, c.totalBilled), 0),
      totalDue: customers.reduce((s, c) => addMoney(s, c.balance), 0),
      withDue: customers.filter((c) => Number(c.balance) > 0).length,
    }),
    [customers]
  )

  const handleViewCustomer = async (customer) => {
    setActiveDetails({ ...customer, invoices: [] })
    setDetailsLoading(true)
    try {
      const details = await customerService.getById(customer.id)
      setActiveDetails(details)
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleSaveCustomer = async (payload) => {
    try {
      if (editing) {
        await customerService.update(editing.id, payload)
        success(t('customers.customerUpdated'))
      } else {
        await customerService.create(payload)
        success(t('customers.customerSaved'))
      }
      await refreshCustomers()
      return true
    } catch (err) {
      toastError(err?.message || t('common.error'))
      return false
    }
  }

  const handleDeleteCustomer = async () => {
    if (!deleteTarget) return
    try {
      await customerService.remove(deleteTarget.id)
      await refreshCustomers()
      success(t('customers.customerDeleted'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('customers.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('customers.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          className={btnPrimary}
        >
          <Plus size={17} /> {t('customers.addCustomer')}
        </button>
      </div>

      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('dashboard.totalCustomers')} value={customers.length} icon={Users} tone="blue" />
        <StatCard title={t('customers.totalBilled')} value={formatINR(stats.totalBilled)} icon={IndianRupee} tone="indigo" />
        <StatCard title={t('customers.remainingBalance')} value={formatINR(stats.totalDue)} icon={Clock} tone="amber" />
        <StatCard title={t('customers.withBalance')} value={stats.withDue} icon={Users} tone="red" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${t('common.search')} ${t('customers.customerName')}, ${t('common.phone')}...`}
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">{t('common.all')}</option>
            <option value="due">{t('customers.withBalance')}</option>
            <option value="settled">{t('customers.settled')}</option>
          </select>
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
                  <th className="py-3 px-4">{t('customers.customerName')}</th>
                  <th className="py-3 px-4">{t('common.phone')}</th>
                  <th className="py-3 px-4">{t('common.gstin')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.totalBilled')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.totalPaid')}</th>
                  <th className="py-3 px-4 text-right">{t('customers.remainingBalance')}</th>
                  <th className="py-3 px-4">{t('google.syncColumn')}</th>
                  <th className="py-3 px-4 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{c.name}</p>
                      {c.address && <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{c.address}</p>}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">{c.phone}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{c.gstin || '-'}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium">{formatINRExact(c.totalBilled)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(c.totalPaid)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-amber-700">
                      {formatINRExact(c.balance)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5" title={c.googleSyncError || ''}>
                        <StatusBadge status={c.googleSyncStatus || 'NOT_CONNECTED'} />
                        {googleConnected && c.googleSyncStatus !== 'SYNCED' && (
                          <button
                            type="button"
                            onClick={() => handleRetrySync(c)}
                            disabled={syncingId === c.id}
                            title={t('google.retrySync')}
                            className="p-1 rounded-lg text-[#2563EB] hover:bg-blue-50 disabled:opacity-50"
                          >
                            <RefreshCw size={14} className={syncingId === c.id ? 'animate-spin' : ''} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => handleViewCustomer(c)} title={t('common.view')} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50">
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(c)
                            setFormOpen(true)
                          }}
                          title={t('common.edit')}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil size={16} />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(c)} title={t('common.delete')} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50">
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

      {/* Customer Details Modal */}
      <Modal
        open={Boolean(activeDetails)}
        onClose={() => setActiveDetails(null)}
        title={activeDetails?.name || ''}
        subtitle={`${activeDetails?.phone || ''}${activeDetails?.address ? ` â€¢ ${activeDetails.address}` : ''}`}
        size="lg"
      >
        {activeDetails && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-[11px] text-slate-500">{t('customers.totalBilled')}</p>
                <p className="text-lg font-bold text-[#172554] tabular-nums">{formatINRExact(activeDetails.totalBilled)}</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <p className="text-[11px] text-emerald-700">{t('customers.totalPaid')}</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums">{formatINRExact(activeDetails.totalPaid)}</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-[11px] text-amber-700">{t('customers.remainingBalance')}</p>
                <p className="text-lg font-bold text-amber-700 tabular-nums">{formatINRExact(activeDetails.balance)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-600">{t('google.syncColumn')}:</span>
                  <StatusBadge status={activeDetails.googleSyncStatus || 'NOT_CONNECTED'} />
                </div>
                {activeDetails.googleLastSyncedAt && (
                  <p className="text-[11px] text-slate-500">
                    {t('google.lastSynced')}: {new Date(activeDetails.googleLastSyncedAt).toLocaleString()}
                  </p>
                )}
                {activeDetails.googleSyncError && (
                  <p className="text-[11px] text-red-600">{activeDetails.googleSyncError}</p>
                )}
              </div>
              {googleConnected && (
                <button
                  type="button"
                  onClick={() => handleRetrySync(activeDetails)}
                  disabled={syncingId === activeDetails.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-blue-50 disabled:opacity-50"
                >
                  <RefreshCw size={13} className={syncingId === activeDetails.id ? 'animate-spin' : ''} />
                  {t('google.retrySync')}
                </button>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-600 mb-2">{t('customers.transactionHistory')}</h4>
              {detailsLoading ? (
                <p className="text-xs text-slate-400 py-3">{t('common.loading')}</p>
              ) : !activeDetails.invoices || activeDetails.invoices.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">{t('common.noData')}</p>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-left">{t('billing.invoiceNo')}</th>
                        <th className="py-2 px-3 text-left">{t('common.date')}</th>
                        <th className="py-2 px-3 text-right">{t('common.grandTotal')}</th>
                        <th className="py-2 px-3 text-right">{t('common.due')}</th>
                        <th className="py-2 px-3">{t('common.status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeDetails.invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2 px-3 font-semibold text-[#2563EB]">{inv.invoiceNo}</td>
                          <td className="py-2 px-3">{formatDateDDMMYYYY(inv.date)}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{formatINRExact(inv.grandTotal)}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-red-700">{formatINRExact(inv.dueAmount)}</td>
                          <td className="py-2 px-3">
                            <StatusBadge status={PAYMENT_STATUS_MAP[inv.paymentStatus] || inv.paymentStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-600 mb-2">{t('customers.paymentHistory')}</h4>
              <p className="text-xs text-slate-400 py-3">
                Payment history and payment recording require the Sales &amp; Payments backend module.
              </p>
            </div>
          </div>
        )}
      </Modal>

      <PartyFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('customers.editCustomer') : t('customers.addCustomer')}
        nameLabel={t('customers.customerName')}
        customerMode={true}
        initialData={editing}
        onSubmit={handleSaveCustomer}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCustomer}
        message={`${t('common.confirmDeleteMsg')} ${Number(deleteTarget?.balance) > 0 ? t('customers.cannotDeleteWithBalance') : ''}`}
      />
    </div>
  )
}

