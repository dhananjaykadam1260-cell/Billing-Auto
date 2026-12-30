import { useState, useEffect } from 'react'
import Modal from '../common/Modal'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { formatINRExact } from '../../utils/money'
import { getTodayISO } from '../../utils/date'

export default function PaymentModal({
  open,
  onClose,
  title,
  partyName,
  refNo,
  dueAmount,
  onSubmit,
}) {
  const { t } = useLanguage()
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('Cash')
  const [date, setDate] = useState(getTodayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setAmount(dueAmount ? String(dueAmount) : '')
      setMethod('Cash')
      setDate(getTodayISO())
      setNote('')
      setError('')
    }
  }, [open, dueAmount])

  const handleSubmit = (e) => {
    e.preventDefault()
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) {
      setError(t('validation.positiveNumber'))
      return
    }
    if (num > Number(dueAmount) + 0.001) {
      setError(`Amount cannot exceed ${formatINRExact(dueAmount)}`)
      return
    }
    onSubmit({ amount: num, method, date, note })
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || t('common.recordPayment')}
      subtitle={`${partyName} • ${refNo}`}
      size="sm"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="payment-modal-form" className={btnPrimary}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="payment-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center justify-between text-sm">
          <span className="text-blue-800">{t('billing.balanceDue')}</span>
          <strong className="text-[#172554] tabular-nums">{formatINRExact(dueAmount)}</strong>
        </div>

        <FormField label={t('common.amount')} required error={error}>
          <input
            type="number"
            step="0.01"
            min="0"
            max={dueAmount}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError('')
            }}
            className={inputClass}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('common.paymentMethod')} required>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className={inputClass}
            >
              <option value="Cash">{t('paymentMethods.Cash')}</option>
              <option value="UPI">{t('paymentMethods.UPI')}</option>
              <option value="Card">{t('paymentMethods.Card')}</option>
              <option value="Bank">{t('paymentMethods.Bank')}</option>
            </select>
          </FormField>

          <FormField label={t('common.date')} required>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
            />
          </FormField>
        </div>

        <FormField label={t('common.notes')}>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('common.optional')}
            className={inputClass}
          />
        </FormField>
      </form>
    </Modal>
  )
}
