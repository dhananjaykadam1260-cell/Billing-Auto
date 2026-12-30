
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Wrench,
  Lock,
  User,
  Languages,
  ShieldCheck,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react'

import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import {
  FormField,
  inputClass,
  btnPrimary,
} from '../../components/common/FormField'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { login } = useAuth()
  const { language, toggleLanguage, t } = useLanguage()
  const { success } = useToast()

  const navigate = useNavigate()
  const location = useLocation()

  const from = location.state?.from?.pathname || '/'

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!username.trim() || !password) {
      setError(t('auth.requiredFields'))
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await login(username, password)
      success(t('auth.welcomeBack'))
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Unable to connect to server. Please try again.'
          : t('auth.invalidCredentials')
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col lg:flex-row">

      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-[#172554] text-white p-12 flex-col justify-between relative overflow-hidden">

        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#2563EB]/20" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-[#2563EB]/15" />

        <div className="relative z-10">

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#2563EB] flex items-center justify-center shadow-lg">
              <Wrench size={22} className="text-white" />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {t('appName')}
              </h1>
              <p className="text-xs text-blue-200">
                {t('appTagline')}
              </p>
            </div>
          </div>

          <h2 className="text-3xl font-bold mt-14 leading-snug">
            Shri Sadguru Auto Garage
          </h2>

          <p className="text-blue-200 text-sm mt-3 max-w-md leading-relaxed">
            {t('auth.loginSubtitle')}
          </p>

          <ul className="mt-10 space-y-4 text-sm text-blue-100">
            <li className="flex items-start gap-3">
              <CheckCircle2 size={18} className="text-blue-400 shrink-0 mt-0.5" />
              <span>{t('auth.feature1')}</span>
            </li>

            <li className="flex items-start gap-3">
              <CheckCircle2 size={18} className="text-blue-400 shrink-0 mt-0.5" />
              <span>{t('auth.feature2')}</span>
            </li>

            <li className="flex items-start gap-3">
              <CheckCircle2 size={18} className="text-blue-400 shrink-0 mt-0.5" />
              <span>{t('auth.feature3')}</span>
            </li>
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-blue-300 border-t border-white/10 pt-5">
          <ShieldCheck size={16} />
          <span>Secure Administrator Access • Billing-Auto</span>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 relative">

        {/* Language Switch */}
        <div className="w-full max-w-md flex justify-end mb-4">
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-2 border border-slate-200 bg-white px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-blue-50 transition"
          >
            <Languages size={16} className="text-[#2563EB]" />
            <span>{language === 'en' ? 'मराठी' : 'English'}</span>
          </button>
        </div>

        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-7 sm:p-8">

          {/* Mobile Brand */}
          <div className="flex items-center gap-2.5 lg:hidden mb-6">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center">
              <Wrench size={18} className="text-white" />
            </div>

            <div>
              <h1 className="text-lg font-bold text-[#172554]">
                {t('appName')}
              </h1>
              <p className="text-[11px] text-slate-500">
                {t('appTagline')}
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[#172554]">
            {t('auth.loginTitle')}
          </h2>

          <p className="text-xs text-slate-500 mt-1">
            {t('auth.loginSubtitle')}
          </p>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5">
                {error}
              </div>
            )}

            {/* Username */}
            <FormField label={t('auth.username')} required>
              <div className="relative">
                <User
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setError('')
                  }}
                  placeholder="admin"
                  className={`${inputClass} pl-9`}
                  disabled={submitting}
                />
              </div>
            </FormField>

            {/* Password */}
            <FormField label={t('auth.password')} required>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                  placeholder="••••••••"
                  className={`${inputClass} pl-9 pr-10`}
                  disabled={submitting}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </FormField>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className={`${btnPrimary} w-full py-2.5`}
            >
              {submitting
                ? t('auth.signingIn')
                : t('auth.signIn')}
            </button>

          </form>

          {/* Security Notice */}
          <div className="mt-6 flex items-start gap-3 rounded-xl bg-blue-50 border border-blue-100 p-4">
            <ShieldCheck
              size={20}
              className="text-[#2563EB] shrink-0 mt-0.5"
            />

            <div>
              <p className="text-xs font-semibold text-[#172554]">
                Secure Admin Login
              </p>

              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                This application is restricted to authorized administrators.
                Your login is verified securely by the server.
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
