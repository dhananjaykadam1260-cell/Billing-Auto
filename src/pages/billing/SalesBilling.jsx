import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Printer,
  IndianRupee,
} from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import Pagination from '../../components/common/Pagination'
import EmptyState from '../../components/common/EmptyState'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import InvoicePrintModal from '../../components/billing/InvoicePrintModal'
import UnifiedCustomerInvoiceForm from '../../components/billing/UnifiedCustomerInvoiceForm'
import PaymentModal from '../../components/forms/PaymentModal'
import { inputClass, btnPrimary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { formatINR, formatINRExact, addMoney } from '../../utils/money'
import { formatDateDDMMYYYY, isDateInRange } from '../../utils/date'

const PAGE_SIZE = 8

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

  // List filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [gstFilter, setGstFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  // Modals
  const [previewInvoice, setPreviewInvoice] = useState(null)
  const [previewCustomerFallback, setPreviewCustomerFallback] = useState(null)
  const [paymentTarget, setPaymentTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingInvoice(null)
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
  }, [searchParams, setSearchParams])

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
    setMode('form')
  }

  const openEditForm = (inv) => {
    setEditingInvoice(inv)
    setMode('form')
  }

  // ---------- UNIFIED CUSTOMER & INVOICE FORM ----------
  if (mode === 'form') {
    return (
      <UnifiedCustomerInvoiceForm
        key={editingInvoice ? `edit-${editingInvoice.id}` : 'new-invoice'}
        editingInvoice={editingInvoice}
        customers={customers}
        products={products}
        settings={settings}
        nextInvoiceNoPreview={nextInvoiceNoPreview}
        onCancel={() => {
          setMode('list')
          setEditingInvoice(null)
        }}
        onSaveCustomer={addCustomer}
        onCreateInvoice={createInvoice}
        onUpdateInvoice={updateInvoice}
        onSaved={(savedInvoice, shouldPrint, customer) => {
          setMode('list')
          setEditingInvoice(null)
          if (shouldPrint && savedInvoice) {
            setPreviewCustomerFallback(customer || null)
            setPreviewInvoice(savedInvoice)
          }
        }}
      />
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
                          onClick={() => {
                            setPreviewCustomerFallback(null)
                            setPreviewInvoice(inv)
                          }}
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
        key={`${previewInvoice?.id ?? 'none'}-${settings.defaultPrintFormat || 'a4'}`}
        invoice={previewInvoice}
        customerFallback={previewCustomerFallback}
        open={Boolean(previewInvoice)}
        onClose={() => {
          setPreviewInvoice(null)
          setPreviewCustomerFallback(null)
        }}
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
