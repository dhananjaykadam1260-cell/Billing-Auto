import { Inbox } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  const { t } = useLanguage()

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-12 h-12 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
        <Icon size={24} />
      </div>
      <h4 className="text-sm font-semibold text-slate-800">{title || t('common.noData')}</h4>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
