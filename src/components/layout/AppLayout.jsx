import { useState, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../Sidebar'
import Header from '../Header'
import { useLanguage } from '../../context/LanguageContext'
import { useAppData } from '../../context/AppDataContext'

const routeTitleKeys = {
  '/': 'dashboard',
  '/billing': 'billing',
  '/purchases': 'purchases',
  '/products': 'products',
  '/customers': 'customers',
  '/suppliers': 'suppliers',
  '/ledger': 'ledger',
  '/expenses': 'expenses',
  '/reports': 'reports',
  '/settings': 'settings',
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { t } = useLanguage()
  const { refreshAll } = useAppData()
  const hasMountedRef = useRef(false)

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    refreshAll()
  }, [location.pathname, refreshAll])

  const titleKey = routeTitleKeys[location.pathname] || 'dashboard'
  const title = t(`nav.${titleKey}`)

  return (
    <div className="min-h-screen flex bg-[#F4F7FB]">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header title={title} onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 p-4 sm:p-5 md:p-7 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
