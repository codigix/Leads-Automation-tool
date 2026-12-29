import { UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClass } from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import Monogram from '../../components/leads/Monogram.jsx'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails, leadPhones } from '../../services/leads.js'

export default function ReadyToContact() {
  const { leads } = useLeads()
  const ready = leads
    .toReversed()
    .filter((lead) => lead.status === 'New')
    .map((lead) => ({ lead, email: leadEmails(lead)[0], phone: leadPhones(lead)[0] }))
    .filter(({ email, phone }) => email || phone)
    .slice(0, 4)

  return (
    <Panel
      title="Ready to contact"
      description="Newest leads you have not contacted"
      action={<Link to="/leads" className={buttonClass('secondary')}>View all</Link>}
    >
      {ready.length === 0 ? (
        <EmptyState icon={UserCheck} title="Nobody waiting">Saved leads with an email or phone appear here.</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {ready.map(({ lead, email, phone }) => (
            <li key={lead.place_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Monogram name={lead.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{lead.name}</p>
                <p className="truncate text-xs text-muted">{email || phone}</p>
              </div>
              <a
                href={email ? `mailto:${email}` : `tel:${phone}`}
                aria-label={`${email ? 'Email' : 'Call'} ${lead.name}`}
                className="rounded-full bg-pink/12 px-4 py-2 text-xs font-medium text-pink-deep transition-colors hover:bg-pink-deep hover:text-white"
              >
                {email ? 'Email' : 'Call'}
              </a>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
