import { AlertTriangle } from 'lucide-react'
import Modal from './Modal'
import { useLanguage } from '../../context/LanguageContext'

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  danger = true,
}) {
  const { t } = useLanguage()

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || t('common.confirmDelete')}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm?.()
              onClose?.()
            }}
            className={`px-4 py-2 text-sm font-medium rounded-lg text-white ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#2563EB] hover:bg-blue-700'
            }`}
          >
            {confirmLabel || t('common.yesDelete')}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`p-2.5 rounded-xl shrink-0 ${
            danger ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
          }`}
        >
          <AlertTriangle size={22} />
        </div>
        <p className="text-sm text-slate-600 leading-relaxed pt-1">
          {message || t('common.confirmDeleteMsg')}
        </p>
      </div>
    </Modal>
  )
}
