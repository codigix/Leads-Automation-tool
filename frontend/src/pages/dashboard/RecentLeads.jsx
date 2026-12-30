import { Star, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button, { buttonClass } from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import LeadDetails from '../../components/leads/LeadDetails.jsx'
import Monogram from '../../components/leads/Monogram.jsx'
import StatusSelect from '../../components/leads/StatusSelect.jsx'
import { leadEmails, leadPhones, leadSources } from '../../services/leads.js'

const COLUMNS = ['Company Name', 'Location', 'Email', 'Phone', 'Website', 'Source', 'Rating', 'Status', 'View Details']
const none = <span className="text-muted">None</span>
const link = 'block max-w-32 truncate underline-offset-4 hover:underline'

export default function RecentLeads({ leads }) {
  const [selectedId, setSelectedId] = useState(null)
  const selected = leads.find((lead) => lead.place_id === selectedId)

  return (
    <Panel title="Recent leads" description="The latest leads you saved" action={<Link to="/leads" className={buttonClass('secondary')}>View all</Link>}>
      {leads.length === 0 ? (
        <EmptyState icon={Users} title="No saved leads yet">Search for businesses, then select Save on the ones you want to keep.</EmptyState>
      ) : (
        <div className="overflow-x-auto" tabIndex="0" role="region" aria-label="Recent leads">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="bg-canvas/70 text-xs text-muted">
              <tr>{COLUMNS.map((label) => <th key={label} scope="col" className="px-2 py-2.5 font-medium">{label}</th>)}</tr>
            </thead>
            <tbody>
              {leads.slice(-8).reverse().map((lead) => {
                const email = leadEmails(lead)[0]
                const phone = leadPhones(lead)[0]
                return (
                  <tr key={lead.place_id} className="border-t border-line transition-colors hover:bg-canvas/60 [&>td]:px-2 [&>td]:py-3">
                    <td>
                      <span className="flex items-center gap-3"><Monogram name={lead.name} /><span title={lead.name} className="max-w-40 truncate font-semibold">{lead.name}</span></span>
                    </td>
                    <td><span className="block max-w-32 truncate" title={lead.address}>{lead.short_address || lead.address || none}</span></td>
                    <td>{email ? <a href={`mailto:${email}`} title={email} className={link}>{email}</a> : none}</td>
                    <td>{phone ? <a href={`tel:${phone}`} className={link}>{phone}</a> : none}</td>
                    <td>{lead.website ? <a href={lead.website} target="_blank" rel="noreferrer" title={lead.website} className={link}>{lead.domain_age.domain || lead.website}</a> : none}</td>
                    <td>{leadSources(lead).map((name) => <span key={name} className="block">{name}</span>)}</td>
                    <td>{lead.rating ? <span className="flex items-center gap-1.5"><Star size={14} aria-hidden="true" className="fill-olive text-olive" />{lead.rating}</span> : none}</td>
                    <td><StatusSelect lead={lead} /></td>
                    <td><Button variant="secondary" aria-label={`View details of ${lead.name}`} onClick={() => setSelectedId(lead.place_id)}>View</Button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {selected && <LeadDetails lead={selected} onClose={() => setSelectedId(null)} />}
    </Panel>
  )
}
