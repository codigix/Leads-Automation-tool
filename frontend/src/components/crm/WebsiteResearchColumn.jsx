import { Building2, CircleAlert, CircleCheck, CircleDashed, LoaderCircle, ScanSearch } from 'lucide-react'
import { useCrm } from '../../context/CrmContext.jsx'
import { countOf } from '../../utils/analysis.js'
import { liveCards } from '../../utils/crm.js'
import { Badge, Section } from './ui.jsx'
import WebsitePreview from './WebsitePreview.jsx'

const link = 'break-all text-primary hover:underline'
const STEP_ICONS = {
  done: [CircleCheck, 'text-green'],
  running: [LoaderCircle, 'animate-spin text-info'],
  failed: [CircleAlert, 'text-red'],
  waiting: [CircleDashed, 'text-slate-400'],
}

// The API answers once, at the end, so the four website steps run and finish together.
function progressSteps(b, reading, ideas) {
  const read = b.websiteRead
  const state = reading ? 'running' : !read ? 'waiting' : read.reached ? 'done' : 'failed'
  const website = (done) => [state === 'failed' ? 'waiting' : state, { running: 'In progress', waiting: 'Not started', failed: 'Not reached', done }[state]]
  return [
    ['Website connection', state, { running: 'In progress', waiting: 'Not started', failed: 'Could not be reached', done: 'Connected' }[state]],
    ['Page discovery', ...website('Home, contact and about pages')],
    ['Page crawling', ...website(`Contact details on ${countOf(read?.pages.length ?? 0, 'page')}`)],
    ['Content extraction', ...website(`${countOf(b.contacts.length, 'email')}, ${countOf(b.phones.length, 'phone')} known`)],
    ['AI analysis', 'waiting', 'Not connected yet'],
    ['Service matching', state === 'done' ? 'done' : 'waiting', `${countOf(ideas, 'idea')} from the public listing`],
  ]
}

function WebsiteCrawlerStatus({ reading, ideas }) {
  const { business: b } = useCrm()
  const read = b.websiteRead
  const steps = progressSteps(b, reading, ideas)
  return (
    <Section title="Crawled Website Pages" icon={ScanSearch} aside={<Badge tone={reading ? 'blue' : read?.reached ? 'green' : read ? 'red' : 'gray'}>{reading ? 'In progress' : read?.reached ? 'Completed' : read ? 'Failed' : 'Not started'}</Badge>}>
      <p className="-mt-1 mb-3 text-xs text-muted">{steps.filter(([, state]) => state === 'done').length} of {steps.length} stages completed</p>
      <ol aria-label="Analysis progress" className="grid gap-x-4 gap-y-3 @xs:grid-cols-2 @xl:grid-cols-3">
        {steps.map(([name, state, text]) => {
          const [Icon, look] = STEP_ICONS[state]
          return <li key={name} className="flex items-start gap-2"><Icon size={17} aria-hidden="true" className={`mt-0.5 shrink-0 ${look}`} /><span><span className="block font-semibold">{name}</span><span className="block text-xs text-muted">{text}</span></span></li>
        })}
      </ol>
      <div className="mt-4 border-t border-line pt-3">
        {reading ? <div aria-hidden="true" className="animate-pulse space-y-2"><div className="h-5 rounded bg-slate-100" /><div className="h-5 w-2/3 rounded bg-slate-100" /></div>
          : read?.pages.length ? (
            <ul className="space-y-1.5">
              {read.pages.map((url) => <li key={url} className="flex items-center justify-between gap-3"><a href={url} target="_blank" rel="noreferrer" className={link}>{url}</a><Badge tone="green">Contacts found</Badge></li>)}
            </ul>
          ) : <p className="text-muted">{!b.websiteUrl ? 'This company has no website to read.' : !read ? 'Press Start Website Analysis to read this website.' : read.reached ? 'The website was read, but no page had a public email or phone number.' : 'The website could not be reached. It may be offline or block automatic readers.'}</p>}
        {read?.reached && !reading && <p className="mt-2 text-xs text-muted">Only pages with contact details are reported. Product, service and machinery pages are not read yet.</p>}
      </div>
    </Section>
  )
}

function ExtractedCompanyInformation() {
  const { business: b } = useCrm()
  const found = Object.fromEntries(liveCards(b).filter((card) => card.label === 'Extracted fact').map(({ title, text, note }) => [title, [text, note.replace('Source: ', '')]]))
  const rows = [
    ['Company overview', ...(found['Company overview'] ?? [])],
    ['Business location', ...(found['Business location'] ?? [])],
    ['Website domain age', ...(b.domainAge == null ? [] : [`${b.domainAge} years`, 'Domain records'])],
    ['Products & services', ...(found['Products & services'] ?? [])],
    ...(b.contactPerson ? [['Contact person', [b.contactPerson.name, b.contactPerson.role].filter(Boolean).join(', '), 'Public listing']] : []),
    // The API does not return these three yet.
    ['Industries served'],
    ['Manufacturing processes'],
    ['Machinery & technology'],
  ]
  return (
    <Section title="Extracted Company Information" icon={Building2} className="grow" aside={<Badge tone="green">From public sources</Badge>}>
      <dl className="divide-y divide-line">
        {rows.map(([title, text, source]) => (
          <div key={title} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0 @md:grid-cols-[10rem_1fr_auto]">
            <dt className="text-muted @max-md:col-span-2">{title}</dt>
            <dd className="min-w-0 font-medium break-words">{text ?? <span aria-hidden="true" className="text-muted">—</span>}</dd>
            <dd className="text-xs text-muted">{!text ? <Badge>Not available</Badge> : source === 'Google Places' && b.mapsUrl ? <a href={b.mapsUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{source}</a> : source}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

export default function WebsiteResearchColumn({ reading, ideas }) {
  const { business } = useCrm()
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <WebsitePreview business={business} />
      <WebsiteCrawlerStatus reading={reading} ideas={ideas} />
      <ExtractedCompanyInformation />
    </div>
  )
}
