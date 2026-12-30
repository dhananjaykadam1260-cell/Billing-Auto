import { useState, useMemo } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Wallet,
  Calendar,
  Hash,
  TrendingUp,
  Download,
  RotateCcw,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import Pagination from '../../components/common/Pagination'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { EXPENSE_CATEGORIES } from '../../utils/constants'
import { addMoney, formatINR, formatINRExact, toPaise, fromPaise } from '../../utils/money'
import {
  getTodayISO,
  getCurrentMonthISO,
  formatDateDDMMYYYY,
  formatMonthYear,
  isDateInRange,
} from '../../utils/date'
import { isPositiveNumber } from '../../utils/validation'
import { exportToCSV } from '../../utils/export'

const PAGE_SIZE = 10
const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank']

const emptyForm = () => ({
  category: EXPENSE_CATEGORIES[0],
  amount: '',
  date: getTodayISO(),
  paymentMethod: 'Cash',
  description: '',
})

export default function Expenses() {
  const { language, t } = useLanguage()
  const { expenses, loading, addExpense, updateExpense, deleteExpense } = useAppData()
  const { success, error: showError } = useToast()

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)

  const currentMonth = getCurrentMonthISO()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false
        if (methodFilter !== 'all' && e.paymentMethod !== methodFilter) return false
        if ((fromDate || toDate) && !isDateInRange(e.date, fromDate, toDate)) return false
        if (q) {
          const catLabel = t(`expenses.categories.${e.category}`, e.category).toLowerCase()
          return (
            (e.description || '').toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            catLabel.includes(q) ||
            e.paymentMethod.toLowerCase().includes(q)
          )
        }
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [expenses, categoryFilter, methodFilter, fromDate, toDate, search, t])

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  const stats = useMemo(() => {
    const thisMonth = expenses
      .filter((e) => String(e.date).slice(0, 7) === currentMonth)
      .reduce((sum, e) => addMoney(sum, e.amount), 0)
    const filteredTotal = filtered.reduce((sum, e) => addMoney(sum, e.amount), 0)
    const avg = filtered.length > 0 ? fromPaise(Math.round(toPaise(filteredTotal) / filtered.length)) : 0
    return {
      thisMonth,
      filteredTotal,
      count: filtered.length,
      avg,
    }
  }, [expenses, filtered, currentMonth])

  const categorySummary = useMemo(() => {
    const map = {}
    for (const e of filtered) {
      map[e.category] = (map[e.category] || 0) + toPaise(e.amount)
    }
    return Object.entries(map)
      .map(([cat, paise]) => ({ category: cat, amount: fromPaise(paise) }))
      .sort((a, b) => b.amount - a.amount)
  }, [filtered])

  const monthlyChart = useMemo(() => {
    const months = []
    const now = new Date()
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      months.push({ key, name: formatMonthYear(key, language), totalPaise: 0 })
    }
    const byKey = Object.fromEntries(months.map((m) => [m.key, m]))
    for (const e of expenses) {
      const k = String(e.date).slice(0, 7)
      if (byKey[k]) byKey[k].totalPaise += toPaise(e.amount)
    }
    return months.map((m) => ({ name: m.name, amount: fromPaise(m.totalPaise) }))
  }, [expenses, language])

  const openAdd = () => {
    setEditing(null)
    setForm(emptyForm())
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (expense) => {
    setEditing(expense)
    setForm({
      category: expense.category,
      amount: String(expense.amount),
      date: expense.date,
      paymentMethod: expense.paymentMethod,
      description: expense.description || '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const validate = () => {
    const next = {}
    if (!form.category) next.category = t('validation.required')
    if (!isPositiveNumber(form.amount)) next.amount = t('validation.positiveNumber')
    if (!form.date) next.date = t('validation.required')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    try {
      if (editing) {
        await updateExpense(editing.id, form)
        success(t('expenses.expenseUpdated'))
      } else {
        await addExpense(form)
        success(t('expenses.expenseSaved'))
      }
      setModalOpen(false)
    } catch (err) {
      showError(err?.message || t('common.error'))
    }
  }

  const resetFilters = () => {
    setSearch('')
    setCategoryFilter('all')
    setMethodFilter('all')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const handleExport = () => {
    const headers = [
      t('common.date'),
      t('common.category'),
      t('common.description'),
      t('common.paymentMethod'),
      t('common.amount'),
    ]
    const rows = filtered.map((e) => [
      formatDateDDMMYYYY(e.date),
      t(`expenses.categories.${e.category}`, e.category),
      e.description || '-',
      t(`paymentMethods.${e.paymentMethod}`, e.paymentMethod),
      e.amount,
    ])
    exportToCSV(`expenses-${getTodayISO()}.csv`, headers, rows)
    success(t('reports.exportSuccess'))
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('expenses.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('expenses.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExport} className={btnSecondary}>
            <Download size={16} /> {t('common.exportCsv')}
          </button>
          <button type="button" onClick={openAdd} className={btnPrimary}>
            <Plus size={17} /> {t('expenses.addExpense')}
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('expenses.totalThisMonth')}
          value={formatINR(stats.thisMonth)}
          icon={Calendar}
          tone="amber"
        />
        <StatCard
          title={t('expenses.totalFiltered')}
          value={formatINR(stats.filteredTotal)}
          icon={Wallet}
          tone="red"
        />
        <StatCard
          title={t('expenses.expenseCount')}
          value={stats.count}
          icon={Hash}
          tone="blue"
        />
        <StatCard
          title={t('expenses.avgExpense')}
          value={formatINR(stats.avg)}
          icon={TrendingUp}
          tone="indigo"
        />
      </div>

      {/* Monthly Summary & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#172554] mb-4">{t('expenses.monthlySummary')}</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => formatINR(value)}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="amount" name={t('expenses.title')} fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#172554] mb-4">{t('expenses.byCategory')}</h3>
          {categorySummary.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t('common.noData')}</p>
          ) : (
            <div className="space-y-3">
              {categorySummary.map((item) => {
                const pct =
                  stats.filteredTotal > 0
                    ? Math.min(100, Math.round((item.amount / stats.filteredTotal) * 100))
                    : 0
                return (
                  <div key={item.category}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 truncate">
                        {t(`expenses.categories.${item.category}`, item.category)}
                      </span>
                      <span className="font-semibold text-[#172554] tabular-nums ml-2">
                        {formatINR(item.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={`${t('common.search')}...`}
                className={`${inputClass} pl-9`}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value)
                setPage(1)
              }}
              className={inputClass}
            >
              <option value="all">{t('common.category')}: {t('common.all')}</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`expenses.categories.${cat}`, cat)}
                </option>
              ))}
            </select>

            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value)
                setPage(1)
              }}
              className={inputClass}
            >
              <option value="all">{t('common.paymentMethod')}: {t('common.all')}</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t(`paymentMethods.${m}`, m)}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              className={inputClass}
              title={t('common.fromDate')}
            />

            <div className="flex gap-2">
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value)
                  setPage(1)
                }}
                className={inputClass}
                title={t('common.toDate')}
              />
              <button
                type="button"
                onClick={resetFilters}
                className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 shrink-0"
                title={t('common.clearFilters')}
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                <th className="py-3 px-4">{t('common.date')}</th>
                <th className="py-3 px-4">{t('common.category')}</th>
                <th className="py-3 px-4">{t('common.description')}</th>
                <th className="py-3 px-4">{t('common.paymentMethod')}</th>
                <th className="py-3 px-4 text-right">{t('common.amount')}</th>
                <th className="py-3 px-4 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Wallet}
                      title={t('common.noData')}
                      action={
                        <button type="button" onClick={openAdd} className={btnPrimary}>
                          <Plus size={16} /> {t('expenses.addExpense')}
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginated.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateDDMMYYYY(expense.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                        {t(`expenses.categories.${expense.category}`, expense.category)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {expense.description || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      {t(`paymentMethods.${expense.paymentMethod}`, expense.paymentMethod)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-semibold text-[#172554] tabular-nums">
                      {formatINRExact(expense.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(expense)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563EB] hover:bg-blue-50"
                          title={t('common.edit')}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(expense)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                          title={t('common.delete')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('expenses.editExpense') : t('expenses.addExpense')}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              {t('common.cancel')}
            </button>
            <button type="submit" form="expense-form" className={btnPrimary}>
              {t('common.save')}
            </button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label={t('common.category')} required error={errors.category}>
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className={inputClass}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`expenses.categories.${cat}`, cat)}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label={t('common.amount')} required error={errors.amount}>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
                className={inputClass}
              />
            </FormField>

            <FormField label={t('common.date')} required error={errors.date}>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label={t('common.paymentMethod')} required>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              className={inputClass}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {t(`paymentMethods.${m}`, m)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label={t('common.description')} helper={t('common.optional')}>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="e.g., Shop rent, electricity bill..."
              className={inputClass}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            try {
              await deleteExpense(deleteTarget.id)
              success(t('expenses.expenseDeleted'))
            } catch (err) {
              showError(err?.message || t('common.error'))
            }
          }
        }}
      />
    </div>
  )
}
