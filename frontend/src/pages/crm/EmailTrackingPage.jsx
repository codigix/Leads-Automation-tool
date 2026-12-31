import { useState } from 'react'
import PageHeader from '../../components/crm/PageHeader.jsx'
import { Badge, Card, Select, Table } from '../../components/crm/ui.jsx'
import { DELIVERY_STATUSES } from '../../constants/crm.js'
import { useCrm } from '../../context/CrmContext.jsx'
import { filterSent } from '../../utils/crm.js'

const shortDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

const PERIODS = { '': 'All dates', 7: 'Last 7 days', 30: 'Last 30 days' }
const REPLY = { Replied: 'Replied', Bounced: '—' }

export default function EmailTrackingPage() {
  const { store, business: b } = useCrm()
  const [filters, setFilters] = useState({ days: '30', campaign: '', company: '', status: '' })
  const set = (key) => (event) => setFilters({ ...filters, [key]: event.target.value })
  // Sample emails are never listed next to a real company.
  const sent = b.live ? store.sent.filter((mail) => store.businesses.find((other) => other.id === mail.businessId)?.live) : store.sent
  const unique = (key) => [...new Set(sent.map((mail) => mail[key]))]
  const rows = filterSent(sent, filters)
  const own = store.sent.filter((mail) => mail.businessId === b.id).toReversed()
  const history = [...b.history, ...(own.length ? own.map((mail) => `“${mail.subject}” sent to ${mail.to} on ${shortDate(mail.at)} · ${mail.delivery}`) : ['Not sent yet'])]

  return (
    <>
      <PageHeader page="email-tracking" description="Emails to every business, and the history of this one." />
      <Card className="grid grid-cols-2 gap-2.5 p-4.5 md:flex">
        <Select label="Date" value={PERIODS[filters.days]} options={Object.values(PERIODS)} onChange={(event) => setFilters({ ...filters, days: Object.keys(PERIODS).find((days) => PERIODS[days] === event.target.value) })} />
        <Select label="Campaign" value={filters.campaign} allLabel="All campaigns" options={unique('campaign')} onChange={set('campaign')} />
        <Select label="Company" value={filters.company} allLabel="All companies" options={unique('company')} onChange={set('company')} />
        <Select label="Status" value={filters.status} allLabel="All statuses" options={DELIVERY_STATUSES} onChange={set('status')} />
      </Card>
      <Card className="overflow-hidden">
        <Table label="Sent emails" className="min-w-[960px]" headers={['Company', 'Recipient', 'Subject', 'Sent date', 'Delivery', 'Open', 'Reply', 'Follow-up']}>
          {rows.map((mail) => (
            <tr key={mail.id}>
              <td className="font-semibold">{mail.company}</td>
              <td>{mail.to}</td>
              <td>{mail.subject}</td>
              <td className="whitespace-nowrap">{shortDate(mail.at)}</td>
              <td><Badge>{mail.delivery}</Badge></td>
              <td className="text-xs whitespace-nowrap text-muted" title="Opens are tracked only with the recipient's consent">Tracking off</td>
              <td>{REPLY[mail.delivery] ?? 'Awaiting'}</td>
              <td className="whitespace-nowrap">{mail.followUp ? shortDate(mail.followUp) : '—'}</td>
            </tr>
          ))}
        </Table>
        {!rows.length && <p className="px-4 py-8 text-center text-muted">{sent.length ? 'No emails match these filters.' : 'No emails have been sent to real companies.'}</p>}
      </Card>
      <Card className="p-4.5">
        <h2 className="mb-2 text-sm">Email history · {b.name}</h2>
        <ul className="space-y-2">{history.map((entry, i) => <li key={i} className="flex gap-3"><span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-info" /><span className="min-w-0 break-words">{entry}</span></li>)}</ul>
      </Card>
    </>
  )
}
