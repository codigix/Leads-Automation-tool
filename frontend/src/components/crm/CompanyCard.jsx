import { Building2 } from 'lucide-react'
import { JUSTDIAL_LABELS } from '../../constants/crm.js'
import { useCrm } from '../../context/CrmContext.jsx'
import { Badge, Card } from './ui.jsx'

export default function CompanyCard({ children }) {
  const { business: b } = useCrm()
  const details = [
    ['Company website', b.websiteUrl ? <a href={b.websiteUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{b.website}</a> : b.website || 'No website'],
    ['Industry', b.industry || 'Not listed'],
    ['Location', b.address || 'Not listed'],
    ['Existing business email', b.contacts[0]?.email ?? 'Not found'],
    ...(b.live ? [
      ['Phone', b.phones.map((phone) => phone.number).join(', ') || 'Not found'],
      ['Contact person', b.contactPerson ? [b.contactPerson.name, b.contactPerson.role].filter(Boolean).join(', ') : 'Not listed'],
      ['Google rating', b.rating ? `${b.rating} (${b.reviewCount ?? 0} reviews)` : 'No rating'],
      ['Justdial', JUSTDIAL_LABELS[b.justdial] ?? 'Search again to check'],
      ['Website domain age', b.domainAge == null ? 'Unknown' : `${b.domainAge} years`],
    ] : []),
  ]
  return (
    <Card className="p-4.5">
      <section aria-label="Selected company">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-navy text-white"><Building2 size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-base">{b.name}</h2>
            <div className="mt-1 flex flex-wrap gap-1.5"><Badge tone="blue" className="max-w-full truncate">{b.id}</Badge><Badge>{b.status}</Badge></div>
          </div>
          {children && <div className="ml-auto flex flex-wrap gap-2.5">{children}</div>}
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}
        </dl>
      </section>
    </Card>
  )
}
