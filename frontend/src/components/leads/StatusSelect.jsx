import { ChevronDown } from 'lucide-react'
import { LEAD_STATUSES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'

export default function StatusSelect({ lead }) {
  const { setStatus } = useLeads()
  return (
    <span className="relative inline-flex items-center">
      <span className={`pointer-events-none absolute left-2.5 size-2 rounded-full ${LEAD_STATUSES.find((s) => s.value === lead.status)?.color}`} />
      <select
        aria-label={`Status of ${lead.name}`}
        value={lead.status}
        onChange={(event) => setStatus(lead.place_id, event.target.value)}
        className="h-8 cursor-pointer appearance-none rounded-full border border-line bg-white pr-7 pl-6 text-xs font-medium transition-colors hover:border-primary/50"
      >
        {LEAD_STATUSES.map(({ value }) => <option key={value}>{value}</option>)}
      </select>
      <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-2.5 text-muted" />
    </span>
  )
}
