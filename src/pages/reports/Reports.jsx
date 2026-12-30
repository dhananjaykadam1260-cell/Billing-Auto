import { useState, useMemo } from 'react'
import {
  Download,
  Printer,
  RotateCcw,
  FileText,
  ShoppingCart,
  TrendingUp,
  Package,
  Users,
  Truck,
  CreditCard,
  Percent,
  Wallet,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'
import StatCard from '../../components/common/StatCard'
import StatusBadge from '../../components/common/Badge'
import EmptyState from '../../components/common/EmptyState'
import { inputClass, btnSecondary } from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { addMoney, subtractMoney, multiplyMoney, formatINR, formatINRExact } from '../../utils/money'
import { formatDateDDMMYYYY, getTodayISO, isDateInRange } from '../../utils/date'
import { exportToCSV, triggerPrint } from '../../utils/export'

function sumTax(record) {
  return record.totalTax || addMoney(record.cgstAmount || 0, record.sgstAmount || 0, record.igstAmount || 0)
}

export default function Reports() {
  const { t } = useLanguage()
  const { invoices, purchases, products, customers, suppliers, expenses, settings } = useAppData()
  const { success } = useToast()

  const [reportType, setReportType] = useState('sales')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const reportTabs = [
    { id: 'sales', label: t('reports.salesReport'), icon: FileText, hasDate: true },
    { id: 'purchases', label: t('reports.purchaseReport'), icon: ShoppingCart, hasDate: true },
    { id: 'pnl', label: t('reports.profitLossReport'), icon: TrendingUp, hasDate: true },
    { id: 'stock', label: t('reports.stockReport'), icon: Package, hasDate: false },
    { id: 'customerOut', label: t('reports.customerOutstanding'), icon: Users, hasDate: false },
    { id: 'supplierOut', label: t('reports.supplierOutstanding'), icon: Truck, hasDate: false },
    { id: 'payments', label: t('reports.paymentCollection'), icon: CreditCard, hasDate: true },
    { id: 'gst', label: t('reports.gstReport'), icon: Percent, hasDate: true },
    { id: 'expenses', label: t('reports.expenseReport'), icon: Wallet, hasDate: true },
  ]

  const activeTab = reportTabs.find((r) => r.id === reportType) || reportTabs[0]

  const filteredInvoices = useMemo(
    () =>
      invoices
        .filter((i) => !fromDate && !toDate ? true : isDateInRange(i.date, fromDate, toDate))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [invoices, fromDate, toDate]
  )

  const filteredPurchases = useMemo(
    () =>
      purchases
        .filter((p) => !fromDate && !toDate ? true : isDateInRange(p.date, fromDate, toDate))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [purchases, fromDate, toDate]
  )

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((e) => !fromDate && !toDate ? true : isDateInRange(e.date, fromDate, toDate))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, fromDate, toDate]
  )

  const paymentRows = useMemo(() => {
    const list = []
    for (const inv of invoices) {
      for (const pay of inv.payments || []) {
        if ((fromDate || toDate) && !isDateInRange(pay.date, fromDate, toDate)) continue
        list.push({
          id: pay.id,
          date: pay.date,
          invoiceNo: inv.invoiceNo,
          customerName: inv.customerName,
          method: pay.method,
          amount: pay.amount,
          note: pay.note || '-',
        })
      }
    }
    return list.sort((a, b) => b.date.localeCompare(a.date))
  }, [invoices, fromDate, toDate])

  const customerOutRows = useMemo(() => {
    return customers
      .map((c) => {
        const list = invoices.filter((i) => String(i.customerId) === String(c.id))
        const total = list.reduce((s, i) => addMoney(s, i.grandTotal), 0)
        const paid = list.reduce((s, i) => addMoney(s, i.paidAmount), 0)
        const due = list.reduce((s, i) => addMoney(s, i.dueAmount), 0)
        return { ...c, billCount: list.length, total, paid, due }
      })
      .filter((c) => c.due > 0)
      .sort((a, b) => b.due - a.due)
  }, [customers, invoices])

  const supplierOutRows = useMemo(() => {
    return suppliers
      .map((s) => {
        const list = purchases.filter((p) => String(p.supplierId) === String(s.id))
        const total = list.reduce((sum, p) => addMoney(sum, p.grandTotal), 0)
        const paid = list.reduce((sum, p) => addMoney(sum, p.paidAmount), 0)
        const due = list.reduce((sum, p) => addMoney(sum, p.dueAmount), 0)
        return { ...s, billCount: list.length, total, paid, due }
      })
      .filter((s) => s.due > 0)
      .sort((a, b) => b.due - a.due)
  }, [suppliers, purchases])

  const pnl = useMemo(() => {
    const grossRevenue = filteredInvoices.reduce((s, i) => addMoney(s, i.grandTotal), 0)
    const costOfPurchases = filteredPurchases.reduce((s, p) => addMoney(s, p.grandTotal), 0)
    const operatingExpenses = filteredExpenses.reduce((s, e) => addMoney(s, e.amount), 0)
    const totalOutflow = addMoney(costOfPurchases, operatingExpenses)
    const estimatedProfit = subtractMoney(grossRevenue, totalOutflow)
    return { grossRevenue, costOfPurchases, operatingExpenses, estimatedProfit }
  }, [filteredInvoices, filteredPurchases, filteredExpenses])

  const gstSummary = useMemo(() => {
    const gstInvoices = filteredInvoices.filter((i) => i.isGst)
    const gstPurchases = filteredPurchases.filter((p) => p.isGst)

    const outputGst = gstInvoices.reduce((s, i) => addMoney(s, sumTax(i)), 0)
    const outputCgst = gstInvoices.reduce((s, i) => addMoney(s, i.cgstAmount || 0), 0)
    const outputSgst = gstInvoices.reduce((s, i) => addMoney(s, i.sgstAmount || 0), 0)
    const outputIgst = gstInvoices.reduce((s, i) => addMoney(s, i.igstAmount || 0), 0)

    const inputGst = gstPurchases.reduce((s, p) => addMoney(s, sumTax(p)), 0)
    const netGstPayable = subtractMoney(outputGst, inputGst)

    return {
      gstInvoices,
      gstPurchases,
      outputGst,
      outputCgst,
      outputSgst,
      outputIgst,
      inputGst,
      netGstPayable,
    }
  }, [filteredInvoices, filteredPurchases])

  const stockStats = useMemo(() => {
    const costVal = products.reduce(
      (s, p) => addMoney(s, multiplyMoney(p.purchasePrice, p.currentStock)),
      0
    )
    const salesVal = products.reduce(
      (s, p) => addMoney(s, multiplyMoney(p.sellingPrice, p.currentStock)),
      0
    )
    const lowStock = products.filter((p) => p.currentStock <= p.minStock).length
    return { costVal, salesVal, lowStock }
  }, [products])

  const getExportData = () => {
    switch (reportType) {
      case 'sales':
        return {
          headers: [
            t('billing.invoiceNo'),
            t('common.date'),
            t('billing.customer'),
            t('billing.invoiceType'),
            t('common.tax'),
            t('common.grandTotal'),
            t('common.paid'),
            t('common.due'),
            t('common.status'),
          ],
          rows: filteredInvoices.map((i) => [
            i.invoiceNo,
            formatDateDDMMYYYY(i.date),
            i.customerName,
            i.isGst ? 'GST' : 'Non-GST',
            sumTax(i),
            i.grandTotal,
            i.paidAmount,
            i.dueAmount,
            i.paymentStatus,
          ]),
        }
      case 'purchases':
        return {
          headers: [
            t('purchases.billNo'),
            t('common.date'),
            t('purchases.supplier'),
            t('billing.invoiceType'),
            t('common.tax'),
            t('common.grandTotal'),
            t('common.paid'),
            t('common.due'),
            t('common.status'),
          ],
          rows: filteredPurchases.map((p) => [
            p.billNo,
            formatDateDDMMYYYY(p.date),
            p.supplierName,
            p.isGst ? 'GST' : 'Non-GST',
            sumTax(p),
            p.grandTotal,
            p.paidAmount,
            p.dueAmount,
            p.paymentStatus,
          ]),
        }
      case 'pnl':
        return {
          headers: [t('common.category'), t('common.amount')],
          rows: [
            [t('reports.grossRevenue'), pnl.grossRevenue],
            [t('reports.costOfPurchases'), pnl.costOfPurchases],
            [t('reports.operatingExpenses'), pnl.operatingExpenses],
            [t('reports.estimatedProfit'), pnl.estimatedProfit],
          ],
        }
      case 'stock':
        return {
          headers: [
            t('products.sku'),
            t('products.productName'),
            t('common.category'),
            t('products.currentStock'),
            t('products.minStock'),
            t('products.purchasePrice'),
            t('products.sellingPrice'),
            t('reports.stockValuation'),
          ],
          rows: products.map((p) => [
            p.sku,
            p.name,
            p.category,
            p.currentStock,
            p.minStock,
            p.purchasePrice,
            p.sellingPrice,
            multiplyMoney(p.purchasePrice, p.currentStock),
          ]),
        }
      case 'customerOut':
        return {
          headers: [
            t('customers.customerName'),
            t('common.phone'),
            t('customers.totalBilled'),
            t('customers.totalPaid'),
            t('customers.remainingBalance'),
          ],
          rows: customerOutRows.map((c) => [c.name, c.phone, c.total, c.paid, c.due]),
        }
      case 'supplierOut':
        return {
          headers: [
            t('suppliers.supplierName'),
            t('common.phone'),
            t('suppliers.totalPurchases'),
            t('suppliers.amountPaid'),
            t('suppliers.remainingBalance'),
          ],
          rows: supplierOutRows.map((s) => [s.name, s.phone, s.total, s.paid, s.due]),
        }
      case 'payments':
        return {
          headers: [
            t('common.date'),
            t('billing.invoiceNo'),
            t('billing.customer'),
            t('common.paymentMethod'),
            t('common.amount'),
            t('common.notes'),
          ],
          rows: paymentRows.map((p) => [
            formatDateDDMMYYYY(p.date),
            p.invoiceNo,
            p.customerName,
            p.method,
            p.amount,
            p.note,
          ]),
        }
      case 'gst':
        return {
          headers: ['Type', 'Ref No.', t('common.date'), 'Party', 'CGST', 'SGST', 'IGST', 'Total GST'],
          rows: [
            ...gstSummary.gstInvoices.map((i) => [
              'Output (Sale)',
              i.invoiceNo,
              formatDateDDMMYYYY(i.date),
              i.customerName,
              i.cgstAmount || 0,
              i.sgstAmount || 0,
              i.igstAmount || 0,
              sumTax(i),
            ]),
            ...gstSummary.gstPurchases.map((p) => [
              'Input (Purchase)',
              p.billNo,
              formatDateDDMMYYYY(p.date),
              p.supplierName,
              p.cgstAmount || 0,
              p.sgstAmount || 0,
              p.igstAmount || 0,
              sumTax(p),
            ]),
          ],
        }
      case 'expenses':
      default:
        return {
          headers: [
            t('common.date'),
            t('common.category'),
            t('common.description'),
            t('common.paymentMethod'),
            t('common.amount'),
          ],
          rows: filteredExpenses.map((e) => [
            formatDateDDMMYYYY(e.date),
            e.category,
            e.description || '-',
            e.paymentMethod,
            e.amount,
          ]),
        }
    }
  }

  const handleExport = () => {
    const { headers, rows } = getExportData()
    exportToCSV(`report-${reportType}-${getTodayISO()}.csv`, headers, rows)
    success(t('reports.exportSuccess'))
  }

  const renderContent = () => {
    if (reportType === 'sales') {
      const totalBilled = filteredInvoices.reduce((s, i) => addMoney(s, i.grandTotal), 0)
      const totalCollected = filteredInvoices.reduce((s, i) => addMoney(s, i.paidAmount), 0)
      const totalDue = filteredInvoices.reduce((s, i) => addMoney(s, i.dueAmount), 0)
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title={t('billing.totalInvoices')} value={filteredInvoices.length} tone="blue" />
            <StatCard title={t('billing.totalBilled')} value={formatINR(totalBilled)} tone="indigo" />
            <StatCard title={t('billing.totalCollected')} value={formatINR(totalCollected)} tone="emerald" />
            <StatCard title={t('billing.totalDue')} value={formatINR(totalDue)} tone="amber" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('billing.invoiceNo')}</th>
                    <th className="py-3 px-4">{t('common.date')}</th>
                    <th className="py-3 px-4">{t('billing.customer')}</th>
                    <th className="py-3 px-4">{t('billing.invoiceType')}</th>
                    <th className="py-3 px-4 text-right">{t('common.tax')}</th>
                    <th className="py-3 px-4 text-right">{t('common.grandTotal')}</th>
                    <th className="py-3 px-4 text-right">{t('common.paid')}</th>
                    <th className="py-3 px-4 text-right">{t('common.due')}</th>
                    <th className="py-3 px-4">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.length === 0 ? (
                    <tr><td colSpan={9}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : (
                    filteredInvoices.map((i) => (
                      <tr key={i.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-[#172554] whitespace-nowrap">{i.invoiceNo}</td>
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">{formatDateDDMMYYYY(i.date)}</td>
                        <td className="py-3 px-4">{i.customerName}</td>
                        <td className="py-3 px-4"><StatusBadge status={i.isGst ? 'GST' : 'Non-GST'} /></td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(sumTax(i))}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINRExact(i.grandTotal)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(i.paidAmount)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-amber-700">{formatINRExact(i.dueAmount)}</td>
                        <td className="py-3 px-4"><StatusBadge status={i.paymentStatus} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'purchases') {
      const total = filteredPurchases.reduce((s, p) => addMoney(s, p.grandTotal), 0)
      const paid = filteredPurchases.reduce((s, p) => addMoney(s, p.paidAmount), 0)
      const due = filteredPurchases.reduce((s, p) => addMoney(s, p.dueAmount), 0)
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title={t('purchases.purchaseHistory')} value={filteredPurchases.length} tone="blue" />
            <StatCard title={t('purchases.totalPurchases')} value={formatINR(total)} tone="indigo" />
            <StatCard title={t('purchases.paidAmount')} value={formatINR(paid)} tone="emerald" />
            <StatCard title={t('purchases.unpaidAmount')} value={formatINR(due)} tone="amber" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('purchases.billNo')}</th>
                    <th className="py-3 px-4">{t('common.date')}</th>
                    <th className="py-3 px-4">{t('purchases.supplier')}</th>
                    <th className="py-3 px-4">{t('billing.invoiceType')}</th>
                    <th className="py-3 px-4 text-right">{t('common.tax')}</th>
                    <th className="py-3 px-4 text-right">{t('common.grandTotal')}</th>
                    <th className="py-3 px-4 text-right">{t('common.paid')}</th>
                    <th className="py-3 px-4 text-right">{t('common.due')}</th>
                    <th className="py-3 px-4">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPurchases.length === 0 ? (
                    <tr><td colSpan={9}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : (
                    filteredPurchases.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-[#172554] whitespace-nowrap">{p.billNo}</td>
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">{formatDateDDMMYYYY(p.date)}</td>
                        <td className="py-3 px-4">{p.supplierName}</td>
                        <td className="py-3 px-4"><StatusBadge status={p.isGst ? 'GST' : 'Non-GST'} /></td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(sumTax(p))}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINRExact(p.grandTotal)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(p.paidAmount)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-amber-700">{formatINRExact(p.dueAmount)}</td>
                        <td className="py-3 px-4"><StatusBadge status={p.paymentStatus} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'pnl') {
      const chart = [
        { name: t('reports.grossRevenue'), amount: pnl.grossRevenue, color: '#2563EB' },
        { name: t('reports.costOfPurchases'), amount: pnl.costOfPurchases, color: '#F59E0B' },
        { name: t('reports.operatingExpenses'), amount: pnl.operatingExpenses, color: '#EF4444' },
        {
          name: t('reports.estimatedProfit'),
          amount: pnl.estimatedProfit,
          color: pnl.estimatedProfit >= 0 ? '#10B981' : '#DC2626',
        },
      ]
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title={t('reports.grossRevenue')} value={formatINR(pnl.grossRevenue)} tone="blue" />
            <StatCard title={t('reports.costOfPurchases')} value={formatINR(pnl.costOfPurchases)} tone="amber" />
            <StatCard title={t('reports.operatingExpenses')} value={formatINR(pnl.operatingExpenses)} tone="red" />
            <StatCard
              title={t('reports.estimatedProfit')}
              value={formatINR(pnl.estimatedProfit)}
              tone={pnl.estimatedProfit >= 0 ? 'emerald' : 'red'}
            />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs print-container">
            <h3 className="text-sm font-bold text-[#172554] mb-4">{t('reports.profitLossReport')}</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                    {chart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-5 border-t border-slate-200 pt-4 space-y-2 text-sm max-w-md">
              <div className="flex justify-between">
                <span className="text-slate-600">{t('reports.grossRevenue')}</span>
                <span className="font-semibold tabular-nums">{formatINRExact(pnl.grossRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">- {t('reports.costOfPurchases')}</span>
                <span className="font-semibold tabular-nums text-amber-700">{formatINRExact(pnl.costOfPurchases)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">- {t('reports.operatingExpenses')}</span>
                <span className="font-semibold tabular-nums text-red-600">{formatINRExact(pnl.operatingExpenses)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#172554]">
                <span>{t('reports.estimatedProfit')}</span>
                <span className={`tabular-nums ${pnl.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                  {formatINRExact(pnl.estimatedProfit)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'stock') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title={t('dashboard.totalProducts')} value={products.length} tone="blue" />
            <StatCard title={t('reports.stockValuation')} value={formatINR(stockStats.costVal)} tone="indigo" />
            <StatCard title={t('reports.potentialSalesValue')} value={formatINR(stockStats.salesVal)} tone="emerald" />
            <StatCard title={t('products.lowStockCount')} value={stockStats.lowStock} tone="amber" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('products.sku')}</th>
                    <th className="py-3 px-4">{t('products.productName')}</th>
                    <th className="py-3 px-4">{t('common.category')}</th>
                    <th className="py-3 px-4 text-right">{t('products.currentStock')}</th>
                    <th className="py-3 px-4 text-right">{t('products.purchasePrice')}</th>
                    <th className="py-3 px-4 text-right">{t('products.sellingPrice')}</th>
                    <th className="py-3 px-4 text-right">{t('reports.stockValuation')}</th>
                    <th className="py-3 px-4">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr><td colSpan={8}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : products.map((p) => {
                    const status =
                      p.currentStock === 0
                        ? 'Out of Stock'
                        : p.currentStock <= p.minStock
                        ? 'Low Stock'
                        : 'In Stock'
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.sku}</td>
                        <td className="py-3 px-4 font-medium text-[#172554]">{p.name}</td>
                        <td className="py-3 px-4 text-slate-600">{p.category}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{p.currentStock}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(p.purchasePrice)}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(p.sellingPrice)}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">
                          {formatINRExact(multiplyMoney(p.purchasePrice, p.currentStock))}
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={status} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'customerOut') {
      const totalDue = customerOutRows.reduce((s, c) => addMoney(s, c.due), 0)
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <StatCard title={t('customers.withBalance')} value={customerOutRows.length} tone="amber" />
            <StatCard title={t('dashboard.customerOutstanding')} value={formatINR(totalDue)} tone="red" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('customers.customerName')}</th>
                    <th className="py-3 px-4">{t('common.phone')}</th>
                    <th className="py-3 px-4 text-right">{t('customers.totalBilled')}</th>
                    <th className="py-3 px-4 text-right">{t('customers.totalPaid')}</th>
                    <th className="py-3 px-4 text-right">{t('customers.remainingBalance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerOutRows.length === 0 ? (
                    <tr><td colSpan={5}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : (
                    customerOutRows.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-[#172554]">{c.name}</td>
                        <td className="py-3 px-4 tabular-nums text-slate-600">{c.phone}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(c.total)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(c.paid)}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold text-red-600">{formatINRExact(c.due)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'supplierOut') {
      const totalDue = supplierOutRows.reduce((s, x) => addMoney(s, x.due), 0)
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <StatCard title={t('suppliers.title')} value={supplierOutRows.length} tone="amber" />
            <StatCard title={t('dashboard.supplierOutstanding')} value={formatINR(totalDue)} tone="red" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('suppliers.supplierName')}</th>
                    <th className="py-3 px-4">{t('common.phone')}</th>
                    <th className="py-3 px-4 text-right">{t('suppliers.totalPurchases')}</th>
                    <th className="py-3 px-4 text-right">{t('suppliers.amountPaid')}</th>
                    <th className="py-3 px-4 text-right">{t('suppliers.remainingBalance')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {supplierOutRows.length === 0 ? (
                    <tr><td colSpan={5}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : (
                    supplierOutRows.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-[#172554]">{s.name}</td>
                        <td className="py-3 px-4 tabular-nums text-slate-600">{s.phone}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatINRExact(s.total)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatINRExact(s.paid)}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold text-red-600">{formatINRExact(s.due)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'payments') {
      const total = paymentRows.reduce((s, p) => addMoney(s, p.amount), 0)
      const byMethod = paymentRows.reduce((acc, p) => {
        acc[p.method] = addMoney(acc[p.method] || 0, p.amount)
        return acc
      }, {})
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title={t('billing.totalCollected')} value={formatINR(total)} tone="emerald" />
            <StatCard title={t('paymentMethods.Cash')} value={formatINR(byMethod.Cash || 0)} tone="blue" />
            <StatCard title={t('paymentMethods.UPI')} value={formatINR(byMethod.UPI || 0)} tone="indigo" />
            <StatCard
              title={`${t('paymentMethods.Bank')} / ${t('paymentMethods.Card')}`}
              value={formatINR(addMoney(byMethod.Bank || 0, byMethod.Card || 0))}
              tone="slate"
            />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                    <th className="py-3 px-4">{t('common.date')}</th>
                    <th className="py-3 px-4">{t('billing.invoiceNo')}</th>
                    <th className="py-3 px-4">{t('billing.customer')}</th>
                    <th className="py-3 px-4">{t('common.paymentMethod')}</th>
                    <th className="py-3 px-4">{t('common.notes')}</th>
                    <th className="py-3 px-4 text-right">{t('common.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentRows.length === 0 ? (
                    <tr><td colSpan={6}><EmptyState title={t('common.noData')} /></td></tr>
                  ) : (
                    paymentRows.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">{formatDateDDMMYYYY(p.date)}</td>
                        <td className="py-3 px-4 font-semibold text-[#172554] whitespace-nowrap">{p.invoiceNo}</td>
                        <td className="py-3 px-4">{p.customerName}</td>
                        <td className="py-3 px-4">{t(`paymentMethods.${p.method}`, p.method)}</td>
                        <td className="py-3 px-4 text-slate-600">{p.note}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-emerald-700">{formatINRExact(p.amount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (reportType === 'gst') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard title={t('reports.outputGst')} value={formatINR(gstSummary.outputGst)} tone="blue" />
            <StatCard title={t('reports.inputGst')} value={formatINR(gstSummary.inputGst)} tone="emerald" />
            <StatCard
              title={t('reports.netGstPayable')}
              value={formatINR(gstSummary.netGstPayable)}
              tone={gstSummary.netGstPayable >= 0 ? 'amber' : 'emerald'}
            />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h4 className="text-sm font-bold text-[#172554]">{t('reports.outputGst')}</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left font-semibold text-slate-600 uppercase">
                      <th className="py-2.5 px-3">{t('billing.invoiceNo')}</th>
                      <th className="py-2.5 px-3">{t('common.date')}</th>
                      <th className="py-2.5 px-3 text-right">CGST</th>
                      <th className="py-2.5 px-3 text-right">SGST</th>
                      <th className="py-2.5 px-3 text-right">IGST</th>
                      <th className="py-2.5 px-3 text-right">{t('common.total')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstSummary.gstInvoices.length === 0 ? (
                      <tr><td colSpan={6}><EmptyState title={t('common.noData')} /></td></tr>
                    ) : (
                      gstSummary.gstInvoices.map((i) => (
                        <tr key={i.id}>
                          <td className="py-2.5 px-3 font-medium text-[#172554]">{i.invoiceNo}</td>
                          <td className="py-2.5 px-3 tabular-nums">{formatDateDDMMYYYY(i.date)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(i.cgstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(i.sgstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(i.igstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{formatINRExact(sumTax(i))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h4 className="text-sm font-bold text-[#172554]">{t('reports.inputGst')}</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left font-semibold text-slate-600 uppercase">
                      <th className="py-2.5 px-3">{t('purchases.billNo')}</th>
                      <th className="py-2.5 px-3">{t('common.date')}</th>
                      <th className="py-2.5 px-3 text-right">CGST</th>
                      <th className="py-2.5 px-3 text-right">SGST</th>
                      <th className="py-2.5 px-3 text-right">IGST</th>
                      <th className="py-2.5 px-3 text-right">{t('common.total')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstSummary.gstPurchases.length === 0 ? (
                      <tr><td colSpan={6}><EmptyState title={t('common.noData')} /></td></tr>
                    ) : (
                      gstSummary.gstPurchases.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-3 font-medium text-[#172554]">{p.billNo}</td>
                          <td className="py-2.5 px-3 tabular-nums">{formatDateDDMMYYYY(p.date)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(p.cgstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(p.sgstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatINRExact(p.igstAmount || 0)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{formatINRExact(sumTax(p))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )
    }

    // Expense report
    const totalExp = filteredExpenses.reduce((s, e) => addMoney(s, e.amount), 0)
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <StatCard title={t('expenses.expenseCount')} value={filteredExpenses.length} tone="blue" />
          <StatCard title={t('dashboard.totalExpenses')} value={formatINR(totalExp)} tone="red" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden print-container">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                  <th className="py-3 px-4">{t('common.date')}</th>
                  <th className="py-3 px-4">{t('common.category')}</th>
                  <th className="py-3 px-4">{t('common.description')}</th>
                  <th className="py-3 px-4">{t('common.paymentMethod')}</th>
                  <th className="py-3 px-4 text-right">{t('common.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.length === 0 ? (
                  <tr><td colSpan={5}><EmptyState title={t('common.noData')} /></td></tr>
                ) : (
                  filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-600">{formatDateDDMMYYYY(e.date)}</td>
                      <td className="py-3 px-4">{t(`expenses.categories.${e.category}`, e.category)}</td>
                      <td className="py-3 px-4 text-slate-700">{e.description || '-'}</td>
                      <td className="py-3 px-4">{t(`paymentMethods.${e.paymentMethod}`, e.paymentMethod)}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatINRExact(e.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#172554]">{t('reports.title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('reports.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExport} className={btnSecondary}>
            <Download size={16} /> {t('common.exportCsv')}
          </button>
          <button type="button" onClick={() => triggerPrint()} className={btnSecondary}>
            <Printer size={16} /> {t('common.print')}
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="print-only border-b border-slate-300 pb-3 mb-4">
        <h1 className="text-xl font-bold text-slate-900">{settings.businessName}</h1>
        <p className="text-xs text-slate-600">{settings.address}</p>
        <p className="text-sm font-semibold mt-2">{activeTab.label}</p>
        {activeTab.hasDate && (fromDate || toDate) && (
          <p className="text-xs text-slate-600">
            {fromDate ? formatDateDDMMYYYY(fromDate) : '...'} → {toDate ? formatDateDDMMYYYY(toDate) : '...'}
          </p>
        )}
      </div>

      {/* Report Selector Chips */}
      <div className="no-print flex flex-wrap gap-2">
        {reportTabs.map((item) => {
          const Icon = item.icon
          const active = reportType === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setReportType(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border transition ${
                active
                  ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
              }`}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Date Filter Bar */}
      {activeTab.hasDate && (
        <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t('common.fromDate')}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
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
              onChange={(e) => setToDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setFromDate('')
              setToDate('')
            }}
            className={btnSecondary}
          >
            <RotateCcw size={15} /> {t('common.clearFilters')}
          </button>
        </div>
      )}

      {renderContent()}
    </div>
  )
}
