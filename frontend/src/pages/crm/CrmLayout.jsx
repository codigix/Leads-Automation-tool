import { LogOut, SearchCheck, Target } from 'lucide-react'
import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Alert from '../../components/common/Alert.jsx'
import CrmHeader from '../../components/crm/CrmHeader.jsx'
import { Card } from '../../components/crm/ui.jsx'
import { SEARCH_PATH } from '../../constants/crm.js'
import { CrmProvider, useCrm } from '../../context/CrmContext.jsx'

function CrmSidebar() {
  const { logout } = useCrm()
  const { pathname } = useLocation()
  const menu = [
    { path: SEARCH_PATH, icon: SearchCheck, label: 'Find and research', detail: 'Search and analysis', current: pathname === SEARCH_PATH ? 'page' : 'true' },
  ]
  return (
    <aside className="shrink-0 bg-navy text-white lg:w-60">
      <div className="flex flex-col lg:sticky lg:top-0 lg:h-dvh">
        <Link to={SEARCH_PATH} className="flex h-17 shrink-0 items-center gap-3 border-b border-white/10 px-5 font-heading text-lg font-bold -outline-offset-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-navy"><Target size={20} aria-hidden="true" /></span>
          Codigix CRM
        </Link>
        <nav aria-label="CRM" className="py-3 lg:flex-1 lg:overflow-y-auto lg:py-5">
          <p aria-hidden="true" className="px-5 pb-2 text-[11px] font-semibold tracking-widest text-slate-400 uppercase max-lg:hidden">Menu</p>
          <ul className="flex lg:flex-col lg:gap-1">
            {menu.map(({ path, icon: Icon, label, detail, current }) => (
              <li key={label} className="flex-1">
                <Link to={path} aria-current={current} className="group flex h-full items-center gap-3 border-l-4 border-transparent py-2.5 pr-3 pl-4 text-slate-300 -outline-offset-2 transition-colors hover:bg-white/5 hover:text-white aria-[current]:border-accent aria-[current]:bg-white/10 aria-[current]:text-white">
                  <Icon size={21} aria-hidden="true" className="shrink-0 group-aria-[current]:text-accent" />
                  <span className="leading-snug"><span className="block font-semibold">{label}</span><span className="text-xs text-slate-400">{detail}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {/* On small screens the header's logout icon is enough. */}
        <div className="border-t border-white/10 py-3 max-lg:hidden">
          <button type="button" onClick={logout} className="flex w-full cursor-pointer items-center gap-3 border-l-4 border-transparent py-2.5 pr-3 pl-4 text-left font-semibold text-slate-300 -outline-offset-2 transition-colors hover:bg-white/5 hover:text-white active:bg-white/10">
            <LogOut size={21} aria-hidden="true" className="shrink-0" /> Logout
          </button>
        </div>
      </div>
    </aside>
  )
}

function CrmShell() {
  const { business, businessId, setStore, saveFailed, toast } = useCrm()
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // The last business the user looked at is kept when a new search clears old results.
  const openId = business?.id
  useEffect(() => {
    if (openId) setStore((s) => ({ ...s, selectedId: openId }))
  }, [openId, setStore])

  return (
    <div className="crm min-h-dvh bg-canvas text-ink lg:flex">
      <CrmSidebar />
      <div className="min-w-0 flex-1">
        <CrmHeader />
        <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-5">
          {saveFailed && <Alert>Your latest changes could not be saved in this browser. Its storage may be full.</Alert>}
          {businessId && !business
            ? <Card className="px-5 py-12 text-center"><h1 className="text-lg">Business not found</h1><p className="mt-1 mb-4 text-muted">No business has the ID {businessId}.</p><Link to={SEARCH_PATH} className="font-semibold text-primary underline">Back to Business Search</Link></Card>
            : <Outlet />}
        </main>
      </div>
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex justify-center">
        {toast && <p className="rounded-xl bg-navy px-4 py-3 font-medium text-white shadow-lg ring-1 ring-white/20">{toast}</p>}
      </div>
    </div>
  )
}

export default function CrmLayout() {
  return <CrmProvider><CrmShell /></CrmProvider>
}
