import { Building2, ScanSearch, Send, Star } from 'lucide-react'
import { useCrm } from '../../context/CrmContext.jsx'
import { countOf, matchServices } from '../../utils/analysis.js'
import AIIntelligenceColumn from './AIIntelligenceColumn.jsx'
import CompanyAdditionalInformation from './CompanyAdditionalInformation.jsx'
import { Badge, Card, CrmButton } from './ui.jsx'
import WebsiteResearchColumn from './WebsiteResearchColumn.jsx'

const HISTORY_LIMIT = 10
const link = 'break-all text-primary hover:underline'

function CompanyProfileCard({ busy, onAnalyze }) {
  const { business: b, sendToEmail } = useCrm()
  const reading = busy === 'read'
  const details = [
    ['Website', b.websiteUrl ? <a href={b.websiteUrl} target="_blank" rel="noreferrer" className={link}>{b.website}</a> : 'Not listed'],
    ['Industry', b.industry || 'Not listed'],
    ['Location', b.address || 'Not listed'],
    ['Google rating', b.rating ? <span className="flex items-center gap-1"><Star size={14} aria-hidden="true" className="fill-accent text-accent" />{b.rating} <span className="font-normal text-muted">({countOf(b.reviewCount ?? 0, 'review')})</span></span> : 'No rating'],
  ]
  return (
    <Card className="p-4.5">
      <section aria-label="Selected company">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-navy text-white"><Building2 size={20} aria-hidden="true" /></span>
          <div className="min-w-0"><h2 className="text-lg">{b.name}</h2><Badge>{b.status}</Badge></div>
          <div className="ml-auto flex flex-wrap gap-2.5">
            <CrmButton disabled={!b.websiteUrl || Boolean(busy)} busyLabel={reading && 'Analyzing website…'} title={b.websiteUrl ? undefined : 'This company has no website'} onClick={onAnalyze}><ScanSearch size={16} aria-hidden="true" className="text-primary" /> {b.websiteRead ? 'Run Website Analysis Again' : 'Start Website Analysis'}</CrmButton>
            <CrmButton variant="primary" onClick={() => sendToEmail(b.id)}><Send size={15} aria-hidden="true" /> Send to Email</CrmButton>
          </div>
        </div>
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_2fr_1fr]">
          {details.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}
        </dl>
      </section>
    </Card>
  )
}

export default function LiveAnalysis() {
  const { business: b, busy, readWebsites, update } = useCrm()
  const matches = matchServices(b)

  async function analyze() {
    await readWebsites('read', [b])
    // When the request itself fails, the earlier result is left as it was.
    update(b.id, (now) => {
      const answered = now.websiteRead !== b.websiteRead
      const entry = { at: new Date().toISOString(), result: !answered ? 'Request failed' : now.websiteRead.reached ? 'Completed' : 'Not reached', emails: now.contacts.length - b.contacts.length, phones: now.phones.length - b.phones.length }
      return { crawlLog: [entry, ...(now.crawlLog ?? [])].slice(0, HISTORY_LIMIT) }
    })
  }

  return (
    <>
      <CompanyProfileCard busy={busy} onAnalyze={analyze} />
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[55fr_45fr]">
        <WebsiteResearchColumn reading={busy === 'read'} ideas={matches.length} />
        <AIIntelligenceColumn matches={matches} />
      </div>
      <CompanyAdditionalInformation matches={matches} />
    </>
  )
}
