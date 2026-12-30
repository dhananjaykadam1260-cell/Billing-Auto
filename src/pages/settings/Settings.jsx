import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Building2,
  FileCheck2,
  Printer,
  Languages,
  ShieldCheck,
  Database,
  Server,
  Save,
  KeyRound,
  RefreshCw,
  Link2,
  Unlink,
  Users,
} from 'lucide-react'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import {
  FormField,
  inputClass,
  btnPrimary,
  btnSecondary,
  btnDanger,
} from '../../components/common/FormField'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import { googleContactsService } from '../../services/googleContactsService'
import { isValidEmail, isValidGSTIN, isValidMobile } from '../../utils/validation'

export default function Settings() {
  const { language, setLanguage, t } = useLanguage()
  const { settings, updateSettings } = useAppData()
  const { success, error: toastError } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [form, setForm] = useState(() => settings)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [googleStatus, setGoogleStatus] = useState({
    configured: false,
    connected: false,
    googleEmail: null,
    connectedAt: null,
    lastError: null,
  })
  const [googleLoading, setGoogleLoading] = useState(true)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [disconnectOpen, setDisconnectOpen] = useState(false)

  const loadGoogleStatus = useCallback(async () => {
    setGoogleLoading(true)
    try {
      const res = await googleContactsService.getStatus()
      if (res) setGoogleStatus(res)
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setGoogleLoading(false)
    }
  }, [toastError, t])

  useEffect(() => {
    loadGoogleStatus()
  }, [loadGoogleStatus])

  useEffect(() => {
    const result = searchParams.get('google')
    if (!result) return
    const message = searchParams.get('message')
    if (result === 'connected') {
      success(t('google.connectedSuccess'))
      loadGoogleStatus()
    } else if (result === 'error') {
      toastError(message || t('google.connectFailed'))
      loadGoogleStatus()
    }
    searchParams.delete('google')
    searchParams.delete('message')
    setSearchParams(searchParams, { replace: true })
  }, [searchParams, setSearchParams, success, toastError, t, loadGoogleStatus])

  const handleConnectGoogle = async () => {
    setGoogleBusy(true)
    try {
      const res = await googleContactsService.getConnectUrl()
      if (res?.authUrl) {
        window.location.href = res.authUrl
      } else {
        toastError(t('google.connectFailed'))
      }
    } catch (err) {
      toastError(err?.message || t('google.connectFailed'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const handleDisconnectGoogle = async () => {
    setGoogleBusy(true)
    try {
      await googleContactsService.disconnect()
      await loadGoogleStatus()
      success(t('google.disconnectedSuccess'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setGoogleBusy(false)
    }
  }

  const handleSyncPending = async () => {
    setGoogleBusy(true)
    try {
      const res = await googleContactsService.syncPending()
      success(res?.message || t('google.syncComplete'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setGoogleBusy(false)
    }
  }

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [pwError, setPwError] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.businessName?.trim()) next.businessName = t('validation.required')
    if (form.phone && !isValidMobile(form.phone)) next.phone = t('validation.invalidMobile')
    if (form.email && !isValidEmail(form.email)) next.email = t('validation.invalidEmail')
    if (form.isGstRegistered && form.gstin && !isValidGSTIN(form.gstin)) {
      next.gstin = t('validation.invalidGstin')
    }
    if ((Number(form.nextInvoiceSequence) || 0) < 1) {
      next.nextInvoiceSequence = t('validation.positiveNumber')
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      await updateSettings({
        ...form,
        gstin: (form.gstin || '').trim().toUpperCase(),
        nextInvoiceSequence: Math.max(1, Number(form.nextInvoiceSequence) || 1),
      })
      success(t('settings.settingsSaved'))
    } catch (err) {
      toastError(err?.message || t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordChange = (e) => {
    e.preventDefault()
    setPwError(t('settings.passwordNotAvailable'))
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-lg font-bold text-[#172554]">{t('settings.title')}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{t('settings.subtitle')}</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Business Info */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 size={18} className="text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#172554]">{t('settings.businessInfo')}</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label={t('settings.businessName')} required error={errors.businessName}>
              <input
                type="text"
                value={form.businessName || ''}
                onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.ownerName')}>
              <input
                type="text"
                value={form.ownerName || ''}
                onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.phone')} error={errors.phone}>
              <input
                type="tel"
                value={form.phone || ''}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.email')} error={errors.email}>
              <input
                type="email"
                value={form.email || ''}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.address')} className="md:col-span-2">
              <textarea
                rows={2}
                value={form.address || ''}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.state')}>
              <input
                type="text"
                value={form.state || ''}
                onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                className={inputClass}
              />
            </FormField>
          </div>
        </section>

        {/* GST Details */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileCheck2 size={18} className="text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#172554]">{t('settings.gstSection')}</h3>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.isGstRegistered)}
              onChange={(e) => setForm((f) => ({ ...f, isGstRegistered: e.target.checked }))}
              className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
            />
            {t('settings.gstRegistered')}
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label={t('settings.gstin')} error={errors.gstin}>
              <input
                type="text"
                value={form.gstin || ''}
                onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
                disabled={!form.isGstRegistered}
                className={`${inputClass} uppercase disabled:bg-slate-50`}
              />
            </FormField>

            <FormField label={t('settings.defaultTaxMode')}>
              <select
                value={form.defaultTaxMode || 'cgst_sgst'}
                onChange={(e) => setForm((f) => ({ ...f, defaultTaxMode: e.target.value }))}
                className={inputClass}
              >
                <option value="cgst_sgst">{t('billing.cgstSgst')}</option>
                <option value="igst">{t('billing.igst')}</option>
              </select>
            </FormField>
          </div>
        </section>

        {/* Invoice & Print */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Printer size={18} className="text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#172554]">{t('settings.invoiceSettings')}</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField label={t('settings.invoicePrefix')}>
              <input
                type="text"
                value={form.invoicePrefix || ''}
                onChange={(e) => setForm((f) => ({ ...f, invoicePrefix: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.nextInvoiceNo')} error={errors.nextInvoiceSequence}>
              <input
                type="number"
                min="1"
                value={form.nextInvoiceSequence || 1}
                onChange={(e) => setForm((f) => ({ ...f, nextInvoiceSequence: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.defaultPrintFormat')}>
              <select
                value={form.defaultPrintFormat || 'a4'}
                onChange={(e) => setForm((f) => ({ ...f, defaultPrintFormat: e.target.value }))}
                className={inputClass}
              >
                <option value="a4">{t('settings.a4Paper')}</option>
                <option value="thermal">{t('settings.thermal80mm')}</option>
              </select>
            </FormField>

            <FormField label={t('settings.currencyLabel')}>
              <input type="text" value="INR (₹)" disabled className={`${inputClass} bg-slate-50`} />
            </FormField>

            <FormField label={t('settings.dateFormatLabel')}>
              <input type="text" value="DD-MM-YYYY" disabled className={`${inputClass} bg-slate-50`} />
            </FormField>

            <FormField label={t('settings.adminProfile')}>
              <input
                type="text"
                value={form.adminName || ''}
                onChange={(e) => setForm((f) => ({ ...f, adminName: e.target.value }))}
                className={inputClass}
              />
            </FormField>

            <FormField label={t('settings.termsAndNotes')} className="md:col-span-3">
              <textarea
                rows={2}
                value={form.terms || ''}
                onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value }))}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className={btnPrimary}>
              <Save size={16} /> {t('settings.saveSettings')}
            </button>
          </div>
        </section>
      </form>

      {/* Language Settings */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Languages size={18} className="text-[#2563EB]" />
          <h3 className="text-sm font-bold text-[#172554]">{t('settings.languageSettings')}</h3>
        </div>
        <p className="text-xs text-slate-500">{t('settings.languageHelp')}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={language === 'en' ? btnPrimary : btnSecondary}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage('mr')}
            className={language === 'mr' ? btnPrimary : btnSecondary}
          >
            मराठी (Marathi)
          </button>
        </div>
      </section>

      {/* Change Password */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound size={18} className="text-[#2563EB]" />
          <h3 className="text-sm font-bold text-[#172554]">{t('settings.changePassword')}</h3>
        </div>
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-800 flex items-start gap-2">
          <ShieldCheck size={16} className="shrink-0 mt-0.5" />
          <span>{t('settings.passwordNotAvailable')}</span>
        </div>

        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <FormField label={t('settings.currentPassword')}>
            <input
              type="password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className={inputClass}
              disabled
            />
          </FormField>
          <FormField label={t('settings.newPassword')}>
            <input
              type="password"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              className={inputClass}
              disabled
            />
          </FormField>
          <FormField label={t('settings.confirmPassword')}>
            <input
              type="password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className={inputClass}
              disabled
            />
          </FormField>
          {pwError && <p className="text-xs text-red-600 md:col-span-3">{pwError}</p>}
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" disabled className={`${btnPrimary} opacity-60 cursor-not-allowed`}>
              {t('settings.updatePassword')}
            </button>
          </div>
        </form>
      </section>

      {/* Google Contacts Sync */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#172554]">{t('google.sectionTitle')}</h3>
          </div>
          {!googleLoading && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                googleStatus.connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : googleStatus.configured
                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {googleStatus.connected
                ? t('google.connected')
                : googleStatus.configured
                ? t('google.notConnected')
                : t('google.notConfigured')}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-600">{t('google.sectionDesc')}</p>

        {googleLoading ? (
          <p className="text-xs text-slate-400">{t('common.loading')}</p>
        ) : (
          <div className="space-y-3">
            {googleStatus.connected && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{t('google.connectedAs')}: {googleStatus.googleEmail || 'Gmail'}</p>
                  {googleStatus.connectedAt && (
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      {new Date(googleStatus.connectedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            )}

            {!googleStatus.configured && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                {t('google.missingEnvNote')}
              </div>
            )}

            {googleStatus.lastError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {googleStatus.lastError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {googleStatus.connected ? (
                <>
                  <button
                    type="button"
                    onClick={handleSyncPending}
                    disabled={googleBusy}
                    className={btnPrimary}
                  >
                    <RefreshCw size={15} className={googleBusy ? 'animate-spin' : ''} />
                    {t('google.syncPending')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisconnectOpen(true)}
                    disabled={googleBusy}
                    className={btnDanger}
                  >
                    <Unlink size={15} />
                    {t('google.disconnect')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGoogle}
                  disabled={googleBusy || !googleStatus.configured}
                  className={btnPrimary}
                >
                  <Link2 size={15} />
                  {t('google.connect')}
                </button>
              )}
              <button
                type="button"
                onClick={loadGoogleStatus}
                disabled={googleBusy}
                className={btnSecondary}
              >
                <RefreshCw size={15} />
                {t('dashboard.refresh')}
              </button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={disconnectOpen}
        onClose={() => setDisconnectOpen(false)}
        title={t('google.disconnect')}
        message={t('google.disconnectConfirm')}
        confirmLabel={t('google.disconnect')}
        onConfirm={handleDisconnectGoogle}
      />

      {/* Storage Status */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Database size={18} className="text-[#2563EB]" />
          <h3 className="text-sm font-bold text-[#172554]">{t('settings.storageStatus')}</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-emerald-900 flex items-center gap-1.5">
                <Server size={15} className="text-emerald-700" />
                {t('settings.cloudStorageTitle')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800">
                {t('settings.connected')}
              </span>
            </div>
            <p className="text-xs text-emerald-800/80 mt-1.5">{t('settings.cloudStorageDesc')}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">
                {t('settings.localStorageTitle')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200 text-slate-700">
                {t('settings.preferencesOnly')}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5">{t('settings.localStorageDesc')}</p>
          </div>
        </div>
      </section>
    </div>
  )
}
