import { CircleCheck, ExternalLink, History, Mail, Phone } from 'lucide-react'
import { useState } from 'react'
import { useCrm } from '../../context/CrmContext.jsx'
import { countOf, sourceUrls } from '../../utils/analysis.js'
import { Badge, Section } from './ui.jsx'

const RECENT = 3
const link = 'break-all text-primary hover:underline'

function ExtractedContactInformation() {
  const { business: b } = useCrm()
  return (
    <Section title="Extracted Contact Information" icon={Phone}>
      {b.contacts.length + b.phones.length ? (
        <ul className="divide-y divide-line">
          {b.contacts.map(({ email, source, sourceUrl, verification }) => (
            <li key={email} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0"><Mail size={14} aria-hidden="true" className="text-muted" /><span className="min-w-0 font-medium break-all">{email}</span><Badge>{verification}</Badge><span className="ml-auto text-xs text-muted">{sourceUrl ? <a href={sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{source}</a> : source}</span></li>
          ))}
          {b.phones.map(({ number, source }) => <li key={number} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0"><Phone size={14} aria-hidden="true" className="text-muted" /><span className="font-medium">{number}</span><span className="ml-auto text-xs text-muted">{source}</span></li>)}
        </ul>
      ) : <p className="text-muted">No public email or phone number found yet.</p>}
    </Section>
  )
}

function CompleteCrawlHistory() {
  const { business: b } = useCrm()
  const [showAll, setShowAll] = useState(false)
  const log = b.crawlLog ?? []
  return (
    <Section title="Complete Crawl History" icon={History} className="grow">
      {log.length ? (
        <ul className="divide-y divide-line">
          {(showAll ? log : log.slice(0, RECENT)).map(({ at, result, emails, phones }) => <li key={at} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0"><Badge tone={result === 'Completed' ? 'green' : 'red'}>{result}</Badge><span>{new Date(at).toLocaleString()}</span>{result === 'Completed' && <span className="ml-auto text-xs text-muted">{countOf(emails, 'new email')}, {countOf(phones, 'new phone')}</span>}</li>)}
        </ul>
      ) : <p className="text-muted">{b.websiteRead ? 'This website was read before history was recorded.' : 'This website has not been read yet.'}</p>}
      {log.length > RECENT && <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 cursor-pointer self-start text-xs font-semibold text-primary hover:underline">{showAll ? 'Show fewer' : `Show all ${log.length} runs`}</button>}
    </Section>
  )
}

function SourceURLs() {
  const { business: b } = useCrm()
  const urls = sourceUrls(b)
  return (
    <Section title="Source URLs" icon={ExternalLink}>
      {urls.length ? <ul className="space-y-1.5">{urls.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer" className={link}>{url}</a></li>)}</ul> : <p className="text-muted">No source addresses.</p>}
    </Section>
  )
}

function AnalysisSummary({ matches }) {
  const { business: b } = useCrm()
  const [best] = matches
  return (
    <Section title="Analysis Summary" icon={CircleCheck} className="grow">
      <ul className="list-disc space-y-1.5 pl-5">
        <li>{b.websiteRead?.reached ? 'The website was read for contact details.' : b.websiteRead ? 'The website could not be reached.' : b.websiteUrl ? 'The website has not been read yet.' : 'The company has no listed website.'}</li>
        <li>{countOf(b.contacts.length, 'email')} and {countOf(b.phones.length, 'phone number')} known.</li>
        <li>{best ? `${countOf(matches.length, 'possible service')}. Strongest: ${best.name} (${best.level.toLowerCase()} match).` : 'No service has supporting evidence.'}</li>
      </ul>
    </Section>
  )
}

export default function CompanyAdditionalInformation({ matches }) {
  return (
    <section aria-labelledby="additional-information">
      <h2 id="additional-information" className="mb-3 text-base">Company Additional Information</h2>
      {/* The same columns as the research and intelligence columns above. The last card in each fills the rest. */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[55fr_45fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <ExtractedContactInformation />
          <CompleteCrawlHistory />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SourceURLs />
          <AnalysisSummary matches={matches} />
        </div>
      </div>
    </section>
  )
}
