import { Target } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NAVIGATION } from '../../constants/navigation.js'
import { useLeads } from '../../context/LeadsContext.jsx'

const row = 'flex h-10 items-center gap-3 rounded-lg px-3 whitespace-nowrap text-muted'

export default function Sidebar({ compact = false, onNavigate }) {
  const { leads } = useLeads()
  return (
    <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto px-3">
      <div className="flex h-16 shrink-0 items-center gap-3 px-1.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-white">
          <Target size={18} aria-hidden="true" />
        </span>
        {!compact && <span className="text-base font-medium whitespace-nowrap">Leads Automation</span>}
      </div>
      <nav aria-label="Main" className="mt-2">
        <ul className="space-y-1">
          {NAVIGATION.map(({ label, icon: Icon, path }) => (
            <li key={path}>
              <NavLink
                to={path}
                end
                onClick={onNavigate}
                title={compact ? label : undefined}
                aria-label={compact ? label : undefined}
                className={`${row} transition-colors duration-200 hover:bg-primary/8 hover:text-ink aria-[current=page]:bg-primary/12 aria-[current=page]:font-medium aria-[current=page]:text-primary`}
              >
                <Icon size={18} aria-hidden="true" className="shrink-0" />
                {!compact && label}
                {!compact && path === '/leads' && leads.length > 0 && <span className="ml-auto rounded-full border border-line bg-white px-2 py-0.5 text-xs text-muted">{leads.length}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
