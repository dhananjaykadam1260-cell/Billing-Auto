import { useLanguage } from '../../context/LanguageContext'

export function StatusBadge({ status }) {
  const { t } = useLanguage()

  const config = {
    Paid: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: t('common.paid') },
    Partial: { cls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('common.partial') },
    Unpaid: { cls: 'bg-red-50 text-red-700 border-red-200', label: t('common.unpaid') },
    Pending: { cls: 'bg-red-50 text-red-700 border-red-200', label: t('common.pending') },
    'In Stock': { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: t('common.inStock') },
    'Low Stock': { cls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('common.lowStock') },
    'Out of Stock': { cls: 'bg-red-50 text-red-700 border-red-200', label: t('common.outOfStock') },
    GST: { cls: 'bg-blue-50 text-blue-700 border-blue-200', label: 'GST' },
    'Non-GST': { cls: 'bg-slate-100 text-slate-600 border-slate-200', label: 'Non-GST' },
    SYNCED: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: t('google.statusSynced') },
    PENDING: { cls: 'bg-amber-50 text-amber-700 border-amber-200', label: t('google.statusPending') },
    FAILED: { cls: 'bg-red-50 text-red-700 border-red-200', label: t('google.statusFailed') },
    NOT_CONNECTED: { cls: 'bg-slate-100 text-slate-600 border-slate-200', label: t('google.statusNotConnected') },
  }

  const entry = config[status] || {
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    label: status,
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${entry.cls}`}
    >
      {entry.label}
    </span>
  )
}

export default StatusBadge
