import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Receipt,
  ShoppingCart,
  Package,
  Users,
  Truck,
  BookOpen,
  Wallet,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Wrench,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

const menuItems = [
  { path: '/', key: 'dashboard', icon: LayoutDashboard, end: true },
  { path: '/billing', key: 'billing', icon: Receipt },
  { path: '/purchases', key: 'purchases', icon: ShoppingCart },
  { path: '/products', key: 'products', icon: Package },
  { path: '/customers', key: 'customers', icon: Users },
  { path: '/suppliers', key: 'suppliers', icon: Truck },
  { path: '/ledger', key: 'ledger', icon: BookOpen },
  { path: '/expenses', key: 'expenses', icon: Wallet },
  { path: '/reports', key: 'reports', icon: BarChart3 },
  { path: '/settings', key: 'settings', icon: Settings },
]

export default function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { t } = useLanguage()

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-screen bg-[#172554] text-white flex flex-col transition-all duration-200 shrink-0
          ${collapsed ? 'lg:w-20' : 'lg:w-64'}
          w-64
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="h-20 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
          <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0">
              <Wrench size={18} className="text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight truncate">{t('appName')}</h1>
              <p className="text-[11px] text-blue-200 truncate">{t('appTagline')}</p>
            </div>
          </div>

          {collapsed && (
            <div className="hidden lg:flex w-full justify-center">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                title="Expand sidebar"
                className="p-2 hover:bg-white/10 rounded-lg text-blue-100"
              >
                <PanelLeftOpen size={20} />
              </button>
            </div>
          )}

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Collapse sidebar"
              className="hidden lg:flex p-2 hover:bg-white/10 rounded-lg text-blue-100"
            >
              <PanelLeftClose size={20} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 hover:bg-white/10 rounded-lg text-blue-100"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className={`text-[11px] font-semibold tracking-wider text-blue-300/90 px-3 py-2 ${collapsed ? 'lg:hidden' : ''}`}>
            {t('mainMenu')}
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon
            const label = t(`nav.${item.key}`)
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    collapsed ? 'lg:justify-center lg:px-2' : ''
                  } ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-blue-100 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon size={19} className="shrink-0" />
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className={`p-4 border-t border-white/10 shrink-0 ${collapsed ? 'lg:hidden' : ''}`}>
          <div className="text-xs text-blue-200/90 space-y-1">
            <p className="font-semibold text-white">{t('appName')}</p>
            <p>{t('version')}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-white/10 text-[10px] text-blue-100">
              {t('liveApiMode')}
            </span>
          </div>
        </div>
      </aside>
    </>
  )
}
