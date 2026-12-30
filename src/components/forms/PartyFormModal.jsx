import { useState, useEffect } from 'react'
import Modal from '../common/Modal'
import { FormField, inputClass, btnPrimary, btnSecondary } from '../common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { isValidMobile, isValidEmail, isValidGSTIN } from '../../utils/validation'

export default function PartyFormModal({
  open,
  onClose,
  title,
  nameLabel,
  initialData,
  gstRequired = false,
  customerMode = false,
  onSubmit,
}) {
  const { t } = useLanguage()
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (open) {
      setForm({
        name: initialData?.name || '',
        phone: initialData?.phone || '',
        email: initialData?.email || '',
        address: initialData?.address || '',
        gstin: initialData?.gstin || '',
      })
      setErrors({})
    }
  }, [open, initialData])

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = t('validation.required')
    if (!isValidMobile(form.phone)) next.phone = t('validation.invalidMobile')

    if (!customerMode) {
      if (form.email && !isValidEmail(form.email)) next.email = t('validation.invalidEmail')
      if (gstRequired && !form.gstin.trim()) next.gstin = t('validation.required')
      else if (form.gstin && !isValidGSTIN(form.gstin)) next.gstin = t('validation.invalidGstin')
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    const payload = customerMode
      ? { name: form.name.trim(), phone: form.phone }
      : form

    const result = await onSubmit(payload)
    if (result !== false) {
      onClose()
    }
  }

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="party-form" className={btnPrimary}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="party-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label={nameLabel || t('common.name')} required error={errors.name}>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            className={inputClass}
          />
        </FormField>

        <FormField label={t('common.phone')} required error={errors.phone}>
          <input
            type="tel"
            maxLength={10}
            value={form.phone}
            onChange={(e) => setField('phone', e.target.value.replace(/\D/g, ''))}
            placeholder="98XXXXXXXX"
            className={inputClass}
          />
        </FormField>

        {!customerMode && (
          <>
            <FormField label={t('common.email')} error={errors.email}>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder={t('common.optional')}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('common.address')}>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                className={inputClass}
              />
            </FormField>

            <FormField
              label={`${t('common.gstin')} ${gstRequired ? '' : `(${t('common.optional')})`}`}
              required={gstRequired}
              error={errors.gstin}
            >
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
                placeholder="27ABCDE1234F1Z5"
                className={`${inputClass} uppercase font-mono`}
              />
            </FormField>
          </>
        )}
      </form>
    </Modal>
  )
}
