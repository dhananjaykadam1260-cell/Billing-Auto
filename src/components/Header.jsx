import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Languages, UserCircle, Menu, LogOut, AlertTriangle, Receipt } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { useAuth } from '../context/AuthContext'
import { useAppData } from '../context/AppDataContext'
import { useToast } from '../context/ToastContext'

export default function Header({ title, onOpenMobileMenu }) {
  const { language, toggleLanguage, t } = useLanguage()
  const { user, logout } = useAuth()
  const { settings, products, invoices } = useAppData()
  const { info } = useToast()
  const navigate = useNavigate()

  const [notifOpen, setNotifOpen] = useState(false)
  const dropdownRef = useRef(null)

  const lowStockCount = products.filter((p) => p.currentStock <= p.minStock).length
  const unpaidCount = invoices.filter((inv) => inv.dueAmount > 0).length
  const totalAlerts = (lowStockCount > 0 ? 1 : 0) + (unpaidCount > 0 ? 1 : 0)

  useEffect(() => {
    const onClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    if (notifOpen) document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [notifOpen])

  const handleLogout = () => {
    logout()
    info(t('auth.signedOut'))
    navigate('/login')
  }

  return (
    <header className="no-print sticky top-0 z-10 h-20 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-[#172554] truncate">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{settings.businessName}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        <button
          type="button"
          onClick={toggleLanguage}
          className="flex items-center gap-1.5 sm:gap-2 border border-slate-200 bg-white px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 transition"
          title="Switch language (English / मराठी)"
        >
          <Languages size={17} className="text-[#2563EB]" />
          <span>{language === 'en' ? 'मराठी' : 'English'}</span>
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative p-2 rounded-lg text-slate-600 hover:text-[#2563EB] hover:bg-blue-50 transition"
            aria-label={t('notifications')}
          >
            <Bell size={20} />
            {totalAlerts > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-slate-200 shadow-xl py-2 z-50">
              <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  {t('notifications')}
                </span>
                <span className="text-[11px] text-slate-400">{totalAlerts}</span>
              </div>

              {totalAlerts === 0 ? (
                <p className="px-4 py-4 text-xs text-slate-500 text-center">
                  {t('noNotifications')}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {lowStockCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate('/products?filter=low')
                      }}
                      className="w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-slate-50"
                    >
                      <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                      <span className="text-xs text-slate-700">
                        <strong>{lowStockCount}</strong> {t('lowStockNotification')}
                      </span>
                    </button>
                  )}

                  {unpaidCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate('/billing?status=unpaid')
                      }}
                      className="w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-slate-50"
                    >
                      <Receipt size={16} className="text-[#2563EB] shrink-0 mt-0.5" />
                      <span className="text-xs text-slate-700">
                        <strong>{unpaidCount}</strong> {t('pendingInvoicesNotification')}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pl-1 sm:pl-2 border-l border-slate-200">
          <UserCircle size={28} className="text-[#2563EB] shrink-0" />
          <div className="hidden md:block leading-tight">
            <p className="text-sm font-semibold text-slate-800">{settings.adminName || user?.name || t('admin')}</p>
            <p className="text-[11px] text-slate-500">{t('administrator')}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={t('logout')}
            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition ml-1"
            aria-label={t('logout')}
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}
