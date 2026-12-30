import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  Clock,
  AlertTriangle,
  Plus,
  UserPlus,
  RefreshCw,
  Receipt,
  AlertCircle,
  Truck,
  CheckCircle2,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import StatCard from '../components/common/StatCard'
import StatusBadge from '../components/common/Badge'
import EmptyState from '../components/common/EmptyState'
import { btnPrimary, btnSecondary } from '../components/common/FormField'
import { useLanguage } from '../context/LanguageContext'
import { dashboardService } from '../services/dashboardService'
import { formatINR } from '../utils/money'
import { formatDateDDMMYYYY, getTodayISO } from '../utils/date'

const EN_SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]
const MR_SHORT_MONTHS = [
  'जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें',
]

const PAYMENT_STATUS_MAP = {
  PAID: 'Paid',
  PARTIAL: 'Partial',
  UNPAID: 'Unpaid',
}

function formatShortDateLabel(isoDate, language) {
  if (!isoDate) return '-'
  const parts = String(isoDate).slice(0, 10).split('-')
  if (parts.length !== 3) return isoDate
  const monthIdx = Number(parts[1]) - 1
  const day = Number(parts[2])
  const months = language === 'mr' ? MR_SHORT_MONTHS : EN_SHORT_MONTHS
  if (monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) return isoDate
  return `${day} ${months[monthIdx]}`
}

function formatCompactINR(value) {
  const num = Number(value) || 0
  if (num >= 100000) return `₹${(num / 100000).toFixed(num % 100000 === 0 ? 0 : 1)}L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k`
  return `₹${num}`
}

function StatCardSkeleton() {
  return (
    <div className="w-full bg-white border border-slate-200 rounded-xl p-5 shadow-xs animate-pulse">
      <div className="flex items-start justify-between gap-3">
        <div className="h-3.5 w-24 rounded bg-slate-200" />
        <div className="w-9 h-9 rounded-lg bg-slate-100" />
      </div>
      <div className="h-7 w-28 rounded bg-slate-200 mt-3" />
      <div className="h-3 w-32 rounded bg-slate-100 mt-2" />
    </div>
  )
}

export default function Dashboard() {
  const { language, t } = useLanguage()
  const navigate = useNavigate()
  const requestIdRef = useRef(0)

  const [summary, setSummary] = useState(null)
  const [chartRows, setChartRows] = useState([])
  const [recentSales, setRecentSales] = useState([])
  const [lowStockItems, setLowStockItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const today = getTodayISO()

  const fetchDashboardData = useCallback(async () => {
    const [summaryRes, chartRes, recentSalesRes, lowStockRes] = await Promise.all([
      dashboardService.getSummary(),
      dashboardService.getSalesPurchases(7),
      dashboardService.getRecentSales(),
      dashboardService.getLowStock(),
    ])
    return {
      summary: summaryRes,
      chartRows: Array.isArray(chartRes) ? chartRes : [],
      recentSales: Array.isArray(recentSalesRes) ? recentSalesRes : [],
      lowStockItems: Array.isArray(lowStockRes) ? lowStockRes : [],
    }
  }, [])

  const applyDashboardError = useCallback((err) => {
    setError(err?.message || t('dashboard.loadError'))
  }, [t])

  const loadDashboard = useCallback(async ({ isManualRefresh = false } = {}) => {
    const reqId = ++requestIdRef.current
    if (isManualRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setError('')

    try {
      const data = await fetchDashboardData()
      if (reqId !== requestIdRef.current) return
      setSummary(data.summary)
      setChartRows(data.chartRows)
      setRecentSales(data.recentSales)
      setLowStockItems(data.lowStockItems)
    } catch (err) {
      if (reqId !== requestIdRef.current) return
      applyDashboardError(err)
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [fetchDashboardData, applyDashboardError])

  useEffect(() => {
    const reqId = ++requestIdRef.current
    let cancelled = false

    fetchDashboardData()
      .then((data) => {
        if (cancelled || reqId !== requestIdRef.current) return
        setSummary(data.summary)
        setChartRows(data.chartRows)
        setRecentSales(data.recentSales)
        setLowStockItems(data.lowStockItems)
        setError('')
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return
        applyDashboardError(err)
      })
      .finally(() => {
        if (cancelled || reqId !== requestIdRef.current) return
        setLoading(false)
        setRefreshing(false)
      })

    return () => {
      cancelled = true
      requestIdRef.current += 1
    }
  }, [fetchDashboardData, applyDashboardError])

  const chartData = useMemo(
    () =>
      chartRows.map((row) => ({
        date: row.date,
        label: formatShortDateLabel(row.date, language),
        sales: Number(row.sales) || 0,
        purchases: Number(row.purchases) || 0,
      })),
    [chartRows, language]
  )

  const hasChartActivity = useMemo(
    () => chartData.some((row) => row.sales > 0 || row.purchases > 0),
    [chartData]
  )

  const lowStockCount = summary?.lowStockProducts ?? 0

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">
            {t('dashboard.overview')}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {t('dashboard.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/billing?new=1')}
            className={btnPrimary}
          >
            <Plus size={16} />
            {t('dashboard.newSale')}
          </button>

          <button
            type="button"
            onClick={() => navigate('/customers?new=1')}
            className={btnSecondary}
          >
            <UserPlus size={16} />
            {t('dashboard.addCustomer')}
          </button>

          <button
            type="button"
            onClick={() => navigate('/purchases?new=1')}
            className={btnSecondary}
          >
            <ShoppingBag size={16} />
            {t('dashboard.newPurchase')}
          </button>

          <button
            type="button"
            onClick={() => navigate('/products?new=1')}
            className={btnSecondary}
          >
            <Package size={16} />
            {t('dashboard.addProduct')}
          </button>

          <button
            type="button"
            onClick={() => loadDashboard({ isManualRefresh: true })}
            disabled={loading || refreshing}
            className={btnSecondary}
            title={t('dashboard.refresh')}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">{t('dashboard.refresh')}</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t('dashboard.loadError')}</p>
              <p className="text-xs text-red-700 mt-0.5">{error}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadDashboard({ isManualRefresh: Boolean(summary) })}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition shrink-0"
          >
            <RefreshCw size={13} />
            {t('dashboard.retry')}
          </button>
        </div>
      )}

      {/* 7 Live KPI Cards */}
      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        </div>
      ) : summary ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title={t('dashboard.todaySales')}
              value={formatINR(summary.todaySales)}
              subtitle={`${t('dashboard.todayLabel')} • ${formatDateDDMMYYYY(today)}`}
              icon={IndianRupee}
              tone="blue"
              onClick={() => navigate('/billing')}
            />

            <StatCard
              title={t('dashboard.todayPurchases')}
              value={formatINR(summary.todayPurchases)}
              subtitle={`${t('dashboard.todayLabel')} • ${formatDateDDMMYYYY(today)}`}
              icon={ShoppingBag}
              tone="indigo"
              onClick={() => navigate('/purchases')}
            />

            <StatCard
              title={t('dashboard.totalCustomers')}
              value={summary.totalCustomers}
              subtitle={t('dashboard.registeredCustomers')}
              icon={Users}
              tone="emerald"
              onClick={() => navigate('/customers')}
            />

            <StatCard
              title={t('dashboard.totalProducts')}
              value={summary.totalProducts}
              subtitle={t('dashboard.inventoryProducts')}
              icon={Package}
              tone="slate"
              onClick={() => navigate('/products')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title={t('dashboard.customerOutstanding')}
              value={formatINR(summary.customerOutstanding)}
              subtitle={t('dashboard.unpaidCustomerBalance')}
              icon={Clock}
              tone="amber"
              onClick={() => navigate('/billing?status=unpaid')}
            />

            <StatCard
              title={t('dashboard.supplierOutstanding')}
              value={formatINR(summary.supplierOutstanding)}
              subtitle={t('dashboard.unpaidSupplierBalance')}
              icon={Truck}
              tone="blue"
              onClick={() => navigate('/purchases')}
            />

            <StatCard
              title={t('dashboard.lowStockProducts')}
              value={lowStockCount}
              subtitle={
                summary.totalProducts === 0
                  ? t('dashboard.noProductsYet')
                  : lowStockCount > 0
                    ? t('common.lowStock')
                    : t('dashboard.allStockHealthy')
              }
              icon={AlertTriangle}
              tone={lowStockCount > 0 ? 'red' : 'emerald'}
              onClick={() => navigate('/products?filter=low')}
            />
          </div>
        </div>
      ) : null}

      {/* Sales & Purchases Chart (Last 7 Days) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-[#172554]">
              {t('dashboard.salesVsPurchases')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('dashboard.last7DaysTrend')}
            </p>
          </div>

          {!loading && !error && !hasChartActivity && chartData.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs text-slate-600">
              {t('dashboard.noChartData')}
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-[300px] w-full rounded-lg bg-slate-100 animate-pulse" />
        ) : chartData.length === 0 ? (
          <EmptyState
            title={t('dashboard.noChartData')}
            description={t('dashboard.last7DaysTrend')}
          />
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatCompactINR}
                  allowDecimals={false}
                  width={56}
                />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date
                      ? formatDateDDMMYYYY(payload[0].payload.date)
                      : ''
                  }
                  formatter={(value) => formatINR(value)}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar
                  dataKey="sales"
                  name={t('dashboard.salesSeries')}
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="purchases"
                  name={t('dashboard.purchasesSeries')}
                  fill="#172554"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Sales & Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Recent Sales */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex justify-between items-center gap-2 mb-4">
            <h3 className="font-bold text-[#172554]">
              {t('dashboard.recentInvoices')}
            </h3>
            <button
              type="button"
              onClick={() => navigate('/billing')}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
            >
              {t('dashboard.viewAll')}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : recentSales.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={t('dashboard.noSalesYet')}
              action={
                <button
                  type="button"
                  onClick={() => navigate('/billing?new=1')}
                  className={btnPrimary}
                >
                  <Plus size={15} />
                  {t('dashboard.newSale')}
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">{t('billing.invoiceNo')}</th>
                    <th className="py-2.5 pr-3">{t('billing.customer')}</th>
                    <th className="py-2.5 pr-3">{t('common.date')}</th>
                    <th className="py-2.5 pr-3 text-right">{t('common.amount')}</th>
                    <th className="py-2.5 text-right">{t('common.paymentStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.map((sale) => (
                    <tr
                      key={sale.id}
                      onClick={() => navigate('/billing')}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3 font-semibold text-[#2563EB] whitespace-nowrap">
                        {sale.invoiceNo}
                      </td>
                      <td className="py-3 pr-3 text-slate-800">
                        {sale.customerName}
                      </td>
                      <td className="py-3 pr-3 text-slate-500 whitespace-nowrap">
                        {formatDateDDMMYYYY(sale.invoiceDate)}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold tabular-nums text-[#172554] whitespace-nowrap">
                        {formatINR(sale.totalAmount)}
                      </td>
                      <td className="py-3 text-right">
                        <StatusBadge
                          status={PAYMENT_STATUS_MAP[sale.paymentStatus] || sale.paymentStatus}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex justify-between items-center gap-2 mb-4">
            <h3 className="font-bold text-[#172554] flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500 shrink-0" />
              <span>{t('dashboard.lowStockAlerts')}</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate('/products?filter=low')}
              className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
            >
              {t('dashboard.viewAll')}
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : lowStockItems.length === 0 ? (
            summary?.totalProducts === 0 ? (
              <EmptyState
                icon={Package}
                title={t('dashboard.noProductsYet')}
                action={
                  <button
                    type="button"
                    onClick={() => navigate('/products?new=1')}
                    className={btnSecondary}
                  >
                    <Package size={15} />
                    {t('dashboard.addProduct')}
                  </button>
                }
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
                  <CheckCircle2 size={22} />
                </div>
                <p className="text-sm font-medium text-emerald-700">
                  {t('dashboard.allStockHealthy')}
                </p>
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => navigate('/products?filter=low')}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-amber-200 bg-amber-50/60 hover:bg-amber-50 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      SKU: {item.sku} • {t('dashboard.min')}: {item.minStock}
                    </p>
                  </div>

                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 tabular-nums ${
                      item.currentStock <= 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.currentStock} {t('dashboard.left')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
