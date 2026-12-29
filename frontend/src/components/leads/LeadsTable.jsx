import { Bookmark, ChevronRight, Globe, Mail, Phone, Search, SearchX, Star } from 'lucide-react'
import { useState } from 'react'
import { DOMAIN_STATUSES, LEAD_STATUSES, SOURCES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails, leadPhones } from '../../services/leads.js'
import { filterLeads } from '../../utils/leadStore.js'
import Button from '../common/Button.jsx'
import EmptyState from '../common/EmptyState.jsx'
import { controlClass, FilterSelect } from '../common/Field.jsx'
import LeadDetails from './LeadDetails.jsx'
import Monogram from './Monogram.jsx'
import StatusSelect from './StatusSelect.jsx'

const PAGE_SIZE = 50
const COLUMNS = ['Company', 'Contact', 'Website', 'Source', 'Rating', 'Status']
const cell = 'px-4 py-3'

function ContactLine({ icon: Icon, values, none }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Icon size={14} aria-hidden="true" className="shrink-0 text-muted" />
      {values[0] ? <span className="max-w-52 truncate">{values[0]}</span> : <span className="text-muted">{none}</span>}
      {values.length > 1 && <span className="rounded bg-canvas px-1 text-xs text-muted">+{values.length - 1}</span>}
    </span>
  )
}

// `duplicateIds` marks businesses that were already saved before the search being shown.
export default function LeadsTable({ title, description, leads, duplicateIds, action, initialText = '' }) {
  const { save } = useLeads()
  const [filters, setFilters] = useState({ text: initialText, status: '', domainStatus: '' })
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [selectedId, setSelectedId] = useState(null)
  const visible = filterLeads(leads, filters)
  const selected = leads.find((lead) => lead.place_id === selectedId)
  const setFilter = (name) => (event) => setFilters({ ...filters, [name]: event.target.value })

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
        <div className="mr-auto min-w-48">
          <h2 className="text-base font-medium">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
        <div className="relative w-full sm:w-56">
          <Search size={16} aria-hidden="true" className="absolute top-3 left-3 text-muted" />
          <input type="search" aria-label="Filter leads" placeholder="Filter leads" className={`${controlClass} pl-9`} value={filters.text} onChange={setFilter('text')} />
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-36">
          <FilterSelect label="Lead status" allLabel="All statuses" options={LEAD_STATUSES.map((s) => s.value)} value={filters.status} onChange={setFilter('status')} />
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-44">
          <FilterSelect label="Domain age" allLabel="All domain ages" options={DOMAIN_STATUSES} value={filters.domainStatus} onChange={setFilter('domainStatus')} />
        </div>
        {action}
      </div>

      {visible.length === 0 ? (
        <div className="border-t border-line">
          <EmptyState icon={SearchX} title="No matching leads">Change the filters to see more.</EmptyState>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-line" tabIndex="0" role="region" aria-label={title}>
          <table className="w-full text-left">
            <thead className="bg-canvas/70 text-xs text-muted">
              <tr>
                {COLUMNS.map((label) => <th key={label} scope="col" className="px-4 py-2.5 font-medium sm:first:pl-5">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, limit).map((lead) => (
                <tr key={lead.place_id} className="group border-t border-line transition-colors hover:bg-canvas/60">
                  <td className={`min-w-64 sm:pl-5 ${cell}`}>
                    <div className="flex items-center gap-3">
                      <Monogram name={lead.name} />
                      <div className="min-w-0">
                        <button type="button" onClick={() => setSelectedId(lead.place_id)} className="flex cursor-pointer items-center gap-1 text-left font-semibold">
                          {lead.name}
                          <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                        <span className="line-clamp-1 max-w-72 text-xs text-muted">{lead.short_address || lead.address}</span>
                        {duplicateIds?.has(lead.place_id) && (
                          <span className="mt-1 inline-block rounded bg-pink/15 px-1.5 py-0.5 text-xs font-medium text-pink-deep">Duplicate, already saved</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={cell}>
                    <div className="space-y-1">
                      <ContactLine icon={Mail} values={leadEmails(lead)} none="No email found" />
                      <ContactLine icon={Phone} values={leadPhones(lead)} none="No phone found" />
                    </div>
                  </td>
                  <td className={cell}>
                    {lead.website && (
                      <a href={lead.website} target="_blank" rel="noreferrer" title={lead.website} className="flex items-center gap-1.5 whitespace-nowrap underline-offset-4 hover:underline">
                        <Globe size={14} aria-hidden="true" className="shrink-0 text-muted" />
                        <span className="max-w-44 truncate">{lead.domain_age.domain || 'Website'}</span>
                      </a>
                    )}
                    <span className="text-xs whitespace-nowrap text-muted">{lead.domain_age.status}</span>
                  </td>
                  <td className={cell}>
                    <span className="flex flex-col items-start gap-1.5">
                      {SOURCES.filter((source) => source.provided(lead)).map(({ name }) => (
                        <span key={name} className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium whitespace-nowrap text-primary">{name}</span>
                      ))}
                    </span>
                  </td>
                  <td className={`whitespace-nowrap ${cell}`}>
                    {lead.rating ? (
                      <span className="flex items-center gap-1.5">
                        <Star size={14} aria-hidden="true" className="fill-olive text-olive" />
                        {lead.rating} <span className="text-xs text-muted">({lead.user_rating_count})</span>
                      </span>
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </td>
                  <td className={cell}>
                    {lead.savedAt ? <StatusSelect lead={lead} /> : (
                      <Button variant="secondary" icon={Bookmark} aria-label={`Save ${lead.name}`} onClick={() => save([lead.place_id])}>Save</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-5 py-2 text-xs text-muted">
        <span role="status">Showing {Math.min(limit, visible.length)} of {visible.length}</span>
        {visible.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more</Button>}
      </div>
      {selected && <LeadDetails lead={selected} onClose={() => setSelectedId(null)} />}
    </section>
  )
}
