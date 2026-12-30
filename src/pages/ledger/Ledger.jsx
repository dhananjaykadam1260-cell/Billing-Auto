import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Users,
  Truck,
  Banknote,
  Landmark,
  Printer,
  Download,
  RotateCcw,
  BookOpen,
} from 'lucide-react'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import Pagination from '../../components/common/Pagination'
import { inputClass, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { ledgerService } from '../../services/ledgerService'
import { formatINR, formatINRExact } from '../../utils/money'
import { formatDateDDMMYYYY, getTodayISO } from '../../utils/date'
import { exportToCSV, triggerPrint } from '../../utils/export'

const PAGE_SIZE = 15

export default function Ledger() {
  const { t } = useLanguage()
  const { customers, suppliers, settings } = useAppData()
  const { success, error: showError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const validTabs = ['customer', 'supplier', 'cash', 'bank']
  const paramTab = searchParams.get('tab')
  const tab = validTabs.includes(paramTab) ? paramTab : 'customer'
  const [partyId, setPartyId] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [ledgerData, setLedgerData] = useState({
    openingBalance: 0,
    totalDebit: 0,
    totalCredit: 0,
    closingBalance: 0,
    rows: [],
  })

  const handleTabChange = (nextTab) => {
    setPartyId('all')
    setPage(1)
    setSearchParams({ tab: nextTab }, { replace: true })
  }

  const resetFilters = () => {
    setPartyId('all')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')

    const fetchLedger = () => {
      if (tab === 'customer') {
        return ledgerService.getCustomerLedger({ customerId: partyId, fromDate, toDate })
      }
      if (tab === 'supplier') {
        return ledgerService.getSupplierLedger({ supplierId: partyId, fromDate, toDate })
      }
      if (tab === 'cash') {
        return ledgerService.getCashLedger({ fromDate, toDate })
      }
      return ledgerService.getBankLedger({ fromDate, toDate })
    }

    fetchLedger()
      .then((res) => {
        if (cancelled) return
        setLedgerData({
          openingBalance: Number(res?.openingBalance) || 0,
          totalDebit: Number(res?.totalDebit) || 0,
          totalCredit: Number(res?.totalCredit) || 0,
          closingBalance: Number(res?.closingBalance) || 0,
          rows: Array.isArray(res?.rows) ? res.rows : [],
        })
      })
      .catch((err) => {
        if (cancelled) return
        const msg = err?.message || t('common.error')
        setLoadError(msg)
        setLedgerData({
          openingBalance: 0,
          totalDebit: 0,
          totalCredit: 0,
          closingBalance: 0,
          rows: [],
        })
        showError(msg)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [tab, partyId, fromDate, toDate, t, showError])

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return ledgerData.rows.slice(start, start + PAGE_SIZE)
  }, [ledgerData.rows, page])

  const tabs = [
    { id: 'customer', label: t('ledger.customerLedger'), icon: Users },
    { id: 'supplier', label: t('ledger.supplierLedger'), icon: Truck },
    { id: 'cash', label: t('ledger.cashLedger'), icon: Banknote },
    { id: 'bank', label: t('ledger.bankLedger'), icon: Landmark },
  ]

  const activePartyName = useMemo(() => {
    if (tab === 'customer') {
      if (partyId === 'all') return t('ledger.allParties')
      return customers.find((c) => String(c.id) === String(partyId))?.name || t('ledger.allParties')
    }
    if (tab === 'supplier') {
      if (partyId === 'all') return t('ledger.allParties')
      return suppliers.find((s) => String(s.id) === String(partyId))?.name || t('ledger.allParties')
    }
    return tab === 'cash' ? t('ledger.cashLedger') : t('ledger.bankLedger')
  }, [tab, partyId, customers, suppliers, t])

  const activeTabLabel = tabs.find((item) => item.id === tab)?.label || t('ledger.title')

  const handleExport = () => {
    const headers = [
      t('common.date'),
      t('ledger.refNo'),
      t('ledger.particulars'),
      t('common.debit'),
      t('common.credit'),
      t('common.runningBalance'),
    ]
    const rows = [
      [
        fromDate ? formatDateDDMMYYYY(fromDate) : '-',
        '-',
        t('common.openingBalance'),
        0,
        0,
        ledgerData.openingBalance,
      ],
      ...ledgerData.rows.map((r) => [
        formatDateDDMMYYYY(r.date),
        r.refNo || '-',
        r.description,
        r.debit,
        r.credit,
        r.balance,
      ]),
      [
        toDate ? formatDateDDMMYYYY(toDate) : getTodayISO(),
        '-',
        t('common.closingBalance'),
        ledgerData.totalDebit,
        ledgerData.totalCredit,
        ledgerData.closingBalance,
      ],
    ]
    exportToCSV(`ledger-${tab}-${getTodayISO()}.csv`, headers, rows)
    success(t('reports.exportSuccess'))
  }

  const handlePrint = () => {
    triggerPrint()
  }

  const balanceLabel = (() => {
    if (tab === 'customer' && ledgerData.closingBalance > 0) return t('ledger.receivable')
    if (tab === 'supplier' && ledgerData.closingBalance > 0) return t('ledger.payable')
    return undefined
  })()

  return (
    <div className="space-y-5">
      {/* Screen Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('ledger.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('ledger.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExport} className={btnSecondary}>
            <Download size={16} /> {t('common.exportCsv')}
          </button>
          <button type="button" onClick={handlePrint} className={btnSecondary}>
            <Printer size={16} /> {t('ledger.printLedger')}
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="print-only border-b border-slate-300 pb-3 mb-4">
        <h1 className="text-xl font-bold text-slate-900">{settings.businessName}</h1>
        <p className="text-xs text-slate-600">{settings.address}</p>
        <p className="text-sm font-semibold mt-2">
          {t('ledger.ledgerStatement')} — {activeTabLabel} ({activePartyName})
        </p>
        {(fromDate || toDate) && (
          <p className="text-xs text-slate-600">
            {fromDate ? formatDateDDMMYYYY(fromDate) : '...'} → {toDate ? formatDateDDMMYYYY(toDate) : '...'}
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 w-fit">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
                active
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('common.openingBalance')}
          value={formatINR(ledgerData.openingBalance)}
          tone="slate"
        />
        <StatCard
          title={t('ledger.totalDebit')}
          value={formatINR(ledgerData.totalDebit)}
          tone="blue"
        />
        <StatCard
          title={t('ledger.totalCredit')}
          value={formatINR(ledgerData.totalCredit)}
          tone="emerald"
        />
        <StatCard
          title={t('common.closingBalance')}
          value={formatINR(ledgerData.closingBalance)}
          subtitle={balanceLabel}
          tone={tab === 'supplier' ? 'amber' : 'indigo'}
        />
      </div>

      {/* Filters */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          {(tab === 'customer' || tab === 'supplier') && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {tab === 'customer' ? t('ledger.selectCustomer') : t('ledger.selectSupplier')}
              </label>
              <select
                value={partyId}
                onChange={(e) => {
                  setPartyId(e.target.value)
                  setPage(1)
                }}
                className={inputClass}
              >
                <option value="all">{t('ledger.allParties')}</option>
                {(tab === 'customer' ? customers : suppliers).map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('common.fromDate')}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('common.toDate')}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              className={inputClass}
            />
          </div>

          <div>
            <button type="button" onClick={resetFilters} className={`${btnSecondary} w-full sm:w-auto`}>
              <RotateCcw size={15} /> {t('common.clearFilters')}
            </button>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="no-print rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
                <th className="py-3 px-4">{t('common.date')}</th>
                <th className="py-3 px-4">{t('ledger.refNo')}</th>
                <th className="py-3 px-4">{t('ledger.particulars')}</th>
                <th className="py-3 px-4 text-right">{t('common.debit')}</th>
                <th className="py-3 px-4 text-right">{t('common.credit')}</th>
                <th className="py-3 px-4 text-right">{t('common.runningBalance')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Opening Balance Row */}
              <tr className="bg-blue-50/40 font-medium text-slate-700">
                <td className="py-2.5 px-4 whitespace-nowrap text-xs">
                  {fromDate ? formatDateDDMMYYYY(fromDate) : '-'}
                </td>
                <td className="py-2.5 px-4 text-xs">-</td>
                <td className="py-2.5 px-4">{t('common.openingBalance')}</td>
                <td className="py-2.5 px-4 text-right tabular-nums">-</td>
                <td className="py-2.5 px-4 text-right tabular-nums">-</td>
                <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                  {formatINRExact(ledgerData.openingBalance)}
                </td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState icon={BookOpen} title={t('common.noData')} />
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600 tabular-nums">
                      {formatDateDDMMYYYY(row.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-[#172554]">
                      {row.refNo || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{row.description}</td>
                    <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap text-blue-700 font-medium">
                      {row.debit > 0 ? formatINRExact(row.debit) : '-'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap text-emerald-700 font-medium">
                      {row.credit > 0 ? formatINRExact(row.credit) : '-'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap font-semibold text-slate-800">
                      {formatINRExact(row.balance)}
                    </td>
                  </tr>
                ))
              )}

              {/* Closing Balance Row */}
              <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-[#172554]">
                <td className="py-3 px-4" colSpan={3}>
                  {t('common.closingBalance')}
                </td>
                <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                  {formatINRExact(ledgerData.totalDebit)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                  {formatINRExact(ledgerData.totalCredit)}
                </td>
                <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                  {formatINRExact(ledgerData.closingBalance)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="no-print">
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={ledgerData.rows.length}
            onPageChange={setPage}
          />
        </div>
      </div>
    </div>
  )
}
