import { History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClass } from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails } from '../../services/leads.js'

const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function RecentSearches() {
  const { leads, searches } = useLeads()
  const withEmail = new Map(leads.map((lead) => [lead.place_id, leadEmails(lead).length > 0]))

  return (
    <Panel
      title="Discovery activity"
      description="Your latest searches"
      action={<Link to="/leads" className={buttonClass('secondary')}>View all</Link>}
    >
      {searches.length === 0 ? (
        <EmptyState icon={History} title="No searches yet">Run your first search and it will appear here.</EmptyState>
      ) : (
        <div className="overflow-x-auto" tabIndex="0" role="region" aria-label="Discovery activity">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="border-b-2 border-line text-muted">
              <tr>
                {['Search', 'Found', 'New', 'Email rate'].map((label) => <th key={label} scope="col" className="py-2.5 pr-6 font-normal last:pr-0">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {searches.slice(0, 4).map((search) => {
                const saved = search.ids.filter((id) => withEmail.has(id))
                const rate = saved.length ? Math.round((saved.filter((id) => withEmail.get(id)).length / saved.length) * 100) : null
                return (
                  <tr key={search.at} className="border-b border-line transition-colors last:border-b-0 hover:bg-canvas">
                    <td className="py-3 pr-6">
                      <span className="block max-w-60 truncate font-medium">{search.query} in {search.location}</span>
                      <span className="text-xs text-muted">{time.format(new Date(search.at))}</span>
                    </td>
                    <td className="py-3 pr-6 tabular-nums">{search.ids.length}</td>
                    <td className="py-3 pr-6 tabular-nums">{search.addedIds.length}</td>
                    <td className="py-3">
                      {rate === null ? <span className="text-muted">None saved</span> : (
                        <span className="flex items-center gap-3 tabular-nums">
                          <span className="w-10">{rate}%</span>
                          <span aria-hidden="true" className="h-1.5 w-20 rounded-full bg-pink/20">
                            <span className="block h-full rounded-full bg-pink" style={{ width: `${rate}%` }} />
                          </span>
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
