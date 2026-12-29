import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { NAVIGATION } from '../../constants/navigation.js'
import { useLeads } from '../../context/LeadsContext.jsx'
import Alert from '../common/Alert.jsx'
import Drawer from '../common/Drawer.jsx'
import Header from './Header.jsx'
import Sidebar from './Sidebar.jsx'

export default function MainLayout() {
  const { pathname } = useLocation()
  const { saveFailed } = useLeads()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="flex h-dvh">
      <aside className={`hidden shrink-0 transition-[width] duration-300 lg:block ${sidebarOpen ? 'w-64' : 'w-17'}`}>
        <Sidebar compact={!sidebarOpen} />
      </aside>
      {menuOpen && (
        <Drawer label="Menu" side="left" className="w-72 bg-canvas text-ink" onClose={() => setMenuOpen(false)}>
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </Drawer>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-line bg-white lg:my-2 lg:mr-2 lg:rounded-2xl lg:border">
        <Header
          title={NAVIGATION.find((item) => item.path === pathname)?.label}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenMenu={() => setMenuOpen(true)}
        />
        {/* The key starts each page scrolled to the top. */}
        <main key={pathname} className="relative flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1600px] space-y-5">
            {saveFailed && <Alert>Your latest changes could not be saved in this browser. Its storage may be full.</Alert>}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
