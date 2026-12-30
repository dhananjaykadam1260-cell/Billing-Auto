import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer, FileText, ReceiptText } from 'lucide-react'
import Modal from '../common/Modal'
import StatusBadge from '../common/Badge'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { formatINRExact } from '../../utils/money'
import { formatDateDDMMYYYY } from '../../utils/date'
import { triggerPrint } from '../../utils/export'
import { btnPrimary, btnSecondary } from '../common/FormField'

function InvoiceA4View({ invoice, settings, customer, t }) {
  return (
    <div className="print-area bg-white text-slate-900 border border-slate-200 rounded-lg p-6 sm:p-8 print-container">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-[#172554] pb-5">
        <div>
          <h2 className="text-2xl font-bold text-[#172554]">{settings.businessName}</h2>
          <p className="text-xs text-slate-600 mt-1 max-w-md">{settings.address}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {t('common.phone')}: {settings.phone}
            {settings.email ? ` | ${settings.email}` : ''}
          </p>
          {settings.isGstRegistered && settings.gstin && (
            <p className="text-xs font-semibold text-slate-800 mt-1">
              GSTIN: {settings.gstin}
            </p>
          )}
        </div>

        <div className="text-right">
          <div className="inline-block px-3 py-1 rounded bg-[#2563EB] text-white text-xs font-semibold uppercase tracking-wide">
            {invoice.isGst ? t('billing.a4Format') : t('billing.nonGstInvoice')}
          </div>
          <p className="text-sm font-bold text-slate-900 mt-2">{invoice.invoiceNo}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {t('common.date')}: {formatDateDDMMYYYY(invoice.date)}
          </p>
          <div className="mt-1.5 no-print">
            <StatusBadge status={invoice.paymentStatus} />
          </div>
        </div>
      </div>

      {/* Bill To */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-slate-200 text-xs">
        <div>
          <p className="text-slate-500 uppercase font-semibold tracking-wide mb-1">
            {t('billing.billTo')}
          </p>
          <p className="text-sm font-bold text-slate-900">{invoice.customerName}</p>
          {customer?.phone && <p className="text-slate-600 mt-0.5">{t('common.phone')}: {customer.phone}</p>}
          {customer?.address && <p className="text-slate-600 mt-0.5">{customer.address}</p>}
          {customer?.gstin && <p className="text-slate-700 font-medium mt-0.5">GSTIN: {customer.gstin}</p>}
        </div>
        <div className="sm:text-right space-y-1">
          <p>
            <span className="text-slate-500">{t('common.paymentStatus')}:</span>{' '}
            <strong className="text-slate-900">{invoice.paymentStatus}</strong>
          </p>
          <p>
            <span className="text-slate-500">{t('common.paymentMethod')}:</span>{' '}
            <strong className="text-slate-900">{invoice.paymentMethod}</strong>
          </p>
          {invoice.isGst && (
            <p>
              <span className="text-slate-500">{t('billing.taxMode')}:</span>{' '}
              <strong className="text-slate-900">
                {invoice.taxMode === 'igst' ? 'IGST' : 'CGST + SGST'}
              </strong>
            </p>
          )}
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-y border-slate-300">
              <th className="py-2.5 px-2 text-left w-8">#</th>
              <th className="py-2.5 px-2 text-left">{t('billing.itemName')}</th>
              <th className="py-2.5 px-2 text-left">{t('billing.itemType')}</th>
              <th className="py-2.5 px-2 text-right">{t('common.quantity')}</th>
              <th className="py-2.5 px-2 text-right">{t('common.rate')}</th>
              {invoice.isGst && <th className="py-2.5 px-2 text-right">GST %</th>}
              {invoice.isGst && <th className="py-2.5 px-2 text-right">{t('common.tax')}</th>}
              <th className="py-2.5 px-2 text-right">{t('common.total')}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr key={item.id || idx} className="border-b border-slate-200">
                <td className="py-2.5 px-2 text-slate-500">{idx + 1}</td>
                <td className="py-2.5 px-2">
                  <div className="font-medium text-slate-900">{item.name}</div>
                  {item.sku && item.sku !== 'LABOUR' && (
                    <div className="text-[10px] text-slate-500">SKU: {item.sku}</div>
                  )}
                </td>
                <td className="py-2.5 px-2 text-slate-600">
                  {item.type === 'service' ? t('billing.service') : t('billing.product')}
                </td>
                <td className="py-2.5 px-2 text-right tabular-nums">{item.quantity}</td>
                <td className="py-2.5 px-2 text-right tabular-nums">{formatINRExact(item.rate)}</td>
                {invoice.isGst && (
                  <td className="py-2.5 px-2 text-right tabular-nums">{item.gstRate}%</td>
                )}
                {invoice.isGst && (
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {formatINRExact(item.taxAmount)}
                  </td>
                )}
                <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                  {formatINRExact(invoice.isGst ? item.totalWithTax : item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-5">
        <div className="text-xs text-slate-600 space-y-2">
          {invoice.notes && (
            <div>
              <p className="font-semibold text-slate-700">{t('common.notes')}:</p>
              <p>{invoice.notes}</p>
            </div>
          )}
          {settings.terms && (
            <div className="pt-2">
              <p className="font-semibold text-slate-700">Terms & Conditions:</p>
              <p className="text-[11px]">{settings.terms}</p>
            </div>
          )}
        </div>

        <div className="text-xs space-y-1.5 bg-slate-50 rounded-lg p-4 border border-slate-200">
          <div className="flex justify-between">
            <span className="text-slate-600">{t('billing.productsSubtotal')}</span>
            <span className="tabular-nums font-medium">{formatINRExact(invoice.productsSubtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{t('billing.labourSubtotal')}</span>
            <span className="tabular-nums font-medium">{formatINRExact(invoice.labourSubtotal)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1.5">
            <span className="text-slate-600">{t('common.subtotal')}</span>
            <span className="tabular-nums font-medium">{formatINRExact(invoice.subtotal)}</span>
          </div>
          {invoice.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>
                {t('common.discount')}{' '}
                {invoice.discountType === 'percent' ? `(${invoice.discountValue}%)` : ''}
              </span>
              <span className="tabular-nums">- {formatINRExact(invoice.discountAmount)}</span>
            </div>
          )}
          {invoice.isGst && (
            <>
              <div className="flex justify-between">
                <span className="text-slate-600">{t('billing.taxableAmount')}</span>
                <span className="tabular-nums">{formatINRExact(invoice.taxableAmount)}</span>
              </div>
              {invoice.taxMode === 'igst' ? (
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('billing.igstLabel')}</span>
                  <span className="tabular-nums">{formatINRExact(invoice.igstAmount)}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.cgst')}</span>
                    <span className="tabular-nums">{formatINRExact(invoice.cgstAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('billing.sgst')}</span>
                    <span className="tabular-nums">{formatINRExact(invoice.sgstAmount)}</span>
                  </div>
                </>
              )}
            </>
          )}
          <div className="flex justify-between text-base font-bold text-[#172554] border-t-2 border-slate-300 pt-2 mt-2">
            <span>{t('common.grandTotal')}</span>
            <span className="tabular-nums">{formatINRExact(invoice.grandTotal)}</span>
          </div>
          <div className="flex justify-between text-emerald-700 pt-1">
            <span>{t('common.paid')}</span>
            <span className="tabular-nums font-medium">{formatINRExact(invoice.paidAmount)}</span>
          </div>
          <div className="flex justify-between text-red-700 font-semibold">
            <span>{t('billing.balanceDue')}</span>
            <span className="tabular-nums">{formatINRExact(invoice.dueAmount)}</span>
          </div>
        </div>
      </div>

      {/* Footer Signature */}
      <div className="flex justify-between items-end mt-10 pt-4 border-t border-slate-200 text-xs">
        <p className="text-slate-500">{t('billing.thankYou')}</p>
        <div className="text-right">
          <div className="h-10" />
          <p className="font-semibold text-slate-800 border-t border-slate-400 pt-1 px-4">
            {t('billing.authorizedSignatory')}
          </p>
          <p className="text-[11px] text-slate-500">{settings.businessName}</p>
        </div>
      </div>
    </div>
  )
}

function InvoiceThermalView({ invoice, settings, customer, t }) {
  return (
    <div className="print-area mx-auto w-[302px] bg-white text-black border border-dashed border-slate-400 p-4 font-mono text-[11px] leading-snug">
      <div className="text-center border-b border-dashed border-slate-500 pb-2">
        <p className="font-bold text-sm uppercase">{settings.businessName}</p>
        <p className="text-[10px] mt-0.5">{settings.address}</p>
        <p className="text-[10px]">Ph: {settings.phone}</p>
        {settings.isGstRegistered && settings.gstin && (
          <p className="text-[10px] font-bold">GSTIN: {settings.gstin}</p>
        )}
        <p className="font-bold mt-1.5 text-[11px]">
          {invoice.isGst ? 'TAX INVOICE' : 'CASH MEMO'}
        </p>
      </div>

      <div className="py-2 border-b border-dashed border-slate-500 text-[10px] space-y-0.5">
        <div className="flex justify-between">
          <span>No: {invoice.invoiceNo}</span>
          <span>Date: {formatDateDDMMYYYY(invoice.date)}</span>
        </div>
        <p>Customer: {invoice.customerName}</p>
        {customer?.phone && <p>Mob: {customer.phone}</p>}
      </div>

      <div className="py-2 border-b border-dashed border-slate-500">
        <div className="flex justify-between font-bold border-b border-slate-400 pb-1 mb-1">
          <span className="flex-1">Item</span>
          <span className="w-8 text-right">Qty</span>
          <span className="w-16 text-right">Amt</span>
        </div>
        {invoice.items.map((item, idx) => (
          <div key={item.id || idx} className="mb-1">
            <div className="flex justify-between gap-1">
              <span className="flex-1 break-words">{item.name}</span>
              <span className="w-8 text-right tabular-nums">{item.quantity}</span>
              <span className="w-16 text-right tabular-nums">
                {formatINRExact(item.amount).replace('₹', '')}
              </span>
            </div>
            <div className="text-[9px] text-slate-600">
              @{formatINRExact(item.rate)}
              {invoice.isGst ? ` | GST ${item.gstRate}%` : ''}
            </div>
          </div>
        ))}
      </div>

      <div className="py-2 border-b border-dashed border-slate-500 space-y-0.5 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatINRExact(invoice.subtotal)}</span>
        </div>
        {invoice.discountAmount > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span className="tabular-nums">-{formatINRExact(invoice.discountAmount)}</span>
          </div>
        )}
        {invoice.isGst && invoice.taxMode === 'igst' && (
          <div className="flex justify-between">
            <span>IGST</span>
            <span className="tabular-nums">{formatINRExact(invoice.igstAmount)}</span>
          </div>
        )}
        {invoice.isGst && invoice.taxMode !== 'igst' && (
          <>
            <div className="flex justify-between">
              <span>CGST</span>
              <span className="tabular-nums">{formatINRExact(invoice.cgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>SGST</span>
              <span className="tabular-nums">{formatINRExact(invoice.sgstAmount)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between font-bold text-xs border-t border-slate-500 pt-1 mt-1">
          <span>GRAND TOTAL</span>
          <span className="tabular-nums">{formatINRExact(invoice.grandTotal)}</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span>Paid ({invoice.paymentMethod})</span>
          <span className="tabular-nums">{formatINRExact(invoice.paidAmount)}</span>
        </div>
        <div className="flex justify-between text-[10px] font-bold">
          <span>Due</span>
          <span className="tabular-nums">{formatINRExact(invoice.dueAmount)}</span>
        </div>
      </div>

      <div className="pt-2 text-center text-[10px]">
        <p className="font-semibold">{t('billing.thankYou')}</p>
        <p className="text-slate-600 mt-0.5">Powered by Billing-Auto</p>
      </div>
    </div>
  )
}

export default function InvoicePrintModal({ invoice, open, onClose, customerFallback = null }) {
  const { t } = useLanguage()
  const { settings, customers } = useAppData()
  const [format, setFormat] = useState(settings.defaultPrintFormat || 'a4')

  if (!open || !invoice) return null

  const customer =
    customers.find((c) => String(c.id) === String(invoice.customerId)) || customerFallback

  const handlePrint = (selectedFormat) => {
    setFormat(selectedFormat)
    setTimeout(() => {
      triggerPrint({ thermal: selectedFormat === 'thermal', modal: true })
    }, 60)
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`${t('billing.viewInvoice')} — ${invoice.invoiceNo}`}
        size="xl"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setFormat('a4')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  format === 'a4'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={14} /> {t('billing.a4Format')}
              </button>
              <button
                type="button"
                onClick={() => setFormat('thermal')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  format === 'thermal'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ReceiptText size={14} /> {t('billing.thermalFormat')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onClose} className={btnSecondary}>
                {t('common.close')}
              </button>
              <button
                type="button"
                onClick={() => handlePrint('thermal')}
                className={btnSecondary}
              >
                <Printer size={16} /> {t('billing.printThermal')}
              </button>
              <button
                type="button"
                onClick={() => handlePrint('a4')}
                className={btnPrimary}
              >
                <Printer size={16} /> {t('billing.printA4')}
              </button>
            </div>
          </div>
        }
      >
        <div className="bg-slate-100 rounded-xl p-4 sm:p-6 overflow-x-auto">
          {format === 'thermal' ? (
            <InvoiceThermalView
              invoice={invoice}
              settings={settings}
              customer={customer}
              t={t}
            />
          ) : (
            <InvoiceA4View
              invoice={invoice}
              settings={settings}
              customer={customer}
              t={t}
            />
          )}
        </div>

        {/* Payment history summary */}
        {Array.isArray(invoice.payments) && invoice.payments.length > 0 && (
          <div className="mt-5 border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              {t('billing.paymentHistory')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-white border-b border-slate-100 text-slate-500">
                  <tr>
                    <th className="py-2 px-4 text-left">{t('common.date')}</th>
                    <th className="py-2 px-4 text-left">{t('common.paymentMethod')}</th>
                    <th className="py-2 px-4 text-left">{t('common.notes')}</th>
                    <th className="py-2 px-4 text-right">{t('common.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.payments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-2 px-4">{formatDateDDMMYYYY(pay.date)}</td>
                      <td className="py-2 px-4">{pay.method}</td>
                      <td className="py-2 px-4 text-slate-500">{pay.note || '-'}</td>
                      <td className="py-2 px-4 text-right font-semibold tabular-nums text-emerald-700">
                        {formatINRExact(pay.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Isolated print portal rendered directly into body for clean printing */}
      {createPortal(
        <div className="print-portal">
          {format === 'thermal' ? (
            <InvoiceThermalView
              invoice={invoice}
              settings={settings}
              customer={customer}
              t={t}
            />
          ) : (
            <InvoiceA4View
              invoice={invoice}
              settings={settings}
              customer={customer}
              t={t}
            />
          )}
        </div>,
        document.body
      )}
    </>
  )
}
