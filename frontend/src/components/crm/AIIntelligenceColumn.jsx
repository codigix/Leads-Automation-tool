import { Building2, ChevronDown, CircleAlert, Mail, Send, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useCrm } from '../../context/CrmContext.jsx'
import { countOf, serviceEmail, unmatchedServices } from '../../utils/analysis.js'
import { editDraft, startDraft } from '../../utils/crm.js'
import { Badge, CrmButton, Section } from './ui.jsx'

function AIBusinessInsights({ matches }) {
  const { business: b } = useCrm()
  const read = b.websiteRead
  return (
    <section aria-label="AI Business Insights" className="rounded-xl border border-violet-200 bg-violet-50 p-4.5 shadow-xs">
      <div className="mb-3 flex min-h-6 flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm"><Sparkles size={16} aria-hidden="true" className="shrink-0 text-violet-700" /> AI Business Insights</h2><Badge className="bg-white">AI not connected yet</Badge></div>
      <dl className="space-y-3">
        <div>
          <dt className="flex flex-wrap items-center gap-2 font-semibold">Verified website information {read?.reached && <Badge tone="green">From the website</Badge>}</dt>
          <dd className="text-muted">
            {!b.websiteUrl ? 'This company has no listed website.' : !read ? 'The website has not been read yet.' : !read.reached ? 'The website could not be reached.' : read.pages.length ? `Public contact details on ${countOf(read.pages.length, 'page')}:` : 'The website was read, but it shows no public contact details.'}
            {read?.pages.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer" className="block break-all text-primary hover:underline">{url}</a>)}
          </dd>
        </div>
        <div>
          <dt className="flex flex-wrap items-center gap-2 font-semibold">Possible software requirements {matches.length > 0 && <Badge tone="orange">Not confirmed</Badge>}</dt>
          <dd className="text-muted">{matches.length ? `${matches.map((match) => match.name).join(', ')}. Based on words in the public listing, not on AI.` : 'The public listing gives no evidence for any.'}</dd>
        </div>
      </dl>
    </section>
  )
}

function CompanyOverview() {
  const { business: b } = useCrm()
  const place = [b.trade && `is listed on Google as “${b.trade}”`, b.location && `is based in ${b.location}`].filter(Boolean).join(' and ')
  return (
    <Section title="Company Overview" icon={Building2}>
      <p>{b.description || (place ? `${b.name} ${place}.` : 'Google gives no category or location for this company.')}</p>
    </Section>
  )
}

const BusinessChallenges = () => (
  <Section title="Potential Business Challenges" icon={CircleAlert} aside={<Badge>No evidence yet</Badge>}>
    <p className="text-muted">None are listed, because no source mentions one. Finding them needs the AI service.</p>
  </Section>
)

const LEVEL_TONES = { High: 'green', Medium: 'orange', Low: 'gray' }

function CodigixServiceMatching({ matches, chosen, onToggle }) {
  const [open, setOpen] = useState(matches[0]?.name)
  return (
    <Section title="How Codigix Can Help This Business" icon={Sparkles} aside={<Badge tone="orange">Potential opportunities</Badge>}>
      <p className="mb-3 text-xs text-muted">Matched by words in the public listing. The company has not stated these needs. Tick the services to use in the email.</p>
      {matches.length ? (
        <ul className="space-y-2.5">
          {matches.map(({ name, level, reason, evidence, offer }) => (
            <li key={name} className={`rounded-lg border p-3 ${chosen.includes(name) ? 'border-violet-300 bg-violet-50/60' : 'border-line'}`}>
              <div className="flex items-start justify-between gap-2">
                <label className="flex cursor-pointer items-start gap-2 font-semibold"><input type="checkbox" checked={chosen.includes(name)} onChange={() => onToggle(name)} className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary" />{name}</label>
                <Badge tone={LEVEL_TONES[level]}>{level} match</Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-end justify-between gap-2 pl-6">
                <p className="text-muted">{reason}</p>
                <button type="button" aria-expanded={open === name} aria-label={`${open === name ? 'Hide' : 'View'} details of ${name}`} onClick={() => setOpen(open === name ? '' : name)} className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline">{open === name ? 'Hide' : 'View'} Details <ChevronDown size={13} aria-hidden="true" className={open === name ? 'rotate-180' : ''} /></button>
              </div>
              {open === name && (
                <div className="mt-2 space-y-2 border-t border-line pt-2 pl-6">
                  <div><p className="text-xs font-semibold">Evidence</p><ul className="text-muted">{evidence.map((text) => <li key={text} className="break-words">{text}</li>)}</ul></div>
                  <div><p className="text-xs font-semibold">Opportunity</p><p className="text-muted">{offer}</p></div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-muted">The public listing has no evidence for any service, so none is suggested.</p>}
      <p className="mt-3 text-xs text-muted"><span className="font-semibold">No evidence for:</span> {unmatchedServices(matches).join(', ')}.</p>
    </Section>
  )
}

function RecommendedOpportunities({ services, hasMatches }) {
  const { business: b, setStore, openPage, notify, busy } = useCrm()

  function generateEmail() {
    if (b.draft.body.trim() && !window.confirm('Replace the email draft you already have for this company?')) return
    setStore((s) => editDraft(startDraft(s, b.id), b.id, { purpose: 'Introduction', ...serviceEmail(b, services, b.draft.tone) }))
    notify('Email written from a template and your chosen services')
    openPage('email-studio')
  }

  return (
    <Section title="Recommended Opportunities" icon={Send} className="grow">
      {services.length ? <ul className="mb-4 space-y-2.5">{services.map(({ name, offer }) => <li key={name} className="border-l-2 border-violet-400 pl-3"><p className="font-semibold">{name}</p><p className="text-muted">{offer}</p></li>)}</ul> : <p className="mb-4 text-muted">{hasMatches ? 'Tick at least one service above.' : 'Nothing to recommend yet. You can still write an email in Email Studio.'}</p>}
      <div className="mt-auto">
        <CrmButton variant="primary" className="w-full" disabled={!services.length || Boolean(busy)} onClick={generateEmail}><Mail size={16} aria-hidden="true" /> Generate Personalized Email</CrmButton>
        <p className="mt-2 text-center text-xs text-muted">Opens in Email Studio, where you can edit it before review.</p>
      </div>
    </Section>
  )
}

export default function AIIntelligenceColumn({ matches }) {
  const [chosen, setChosen] = useState(() => matches.slice(0, 2).map((match) => match.name))
  const toggle = (name) => setChosen(chosen.includes(name) ? chosen.filter((item) => item !== name) : [...chosen, name])
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <AIBusinessInsights matches={matches} />
      <CompanyOverview />
      <BusinessChallenges />
      <CodigixServiceMatching matches={matches} chosen={chosen} onToggle={toggle} />
      <RecommendedOpportunities services={matches.filter((match) => chosen.includes(match.name))} hasMatches={matches.length > 0} />
    </div>
  )
}
