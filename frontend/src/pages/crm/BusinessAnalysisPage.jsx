import { useState } from 'react'
import CompanyCard from '../../components/crm/CompanyCard.jsx'
import LiveAnalysis from '../../components/crm/LiveAnalysis.jsx'
import PageHeader from '../../components/crm/PageHeader.jsx'
import { Badge, Card, CrmButton, Table } from '../../components/crm/ui.jsx'
import { useCrm } from '../../context/CrmContext.jsx'
import { analysisCards, countPages, extractedFacts, patchBusiness, pauseCrawl, retryFailed, startCrawl, withHistory } from '../../utils/crm.js'

const VISIBLE_PAGES = 8

function CrawlerSection({ analyze }) {
  const { business: b, update, busy } = useCrm()
  const [showAll, setShowAll] = useState(false)
  const crawling = b.crawl === 'Crawling'
  const crawled = countPages(b, 'Completed')
  const failed = countPages(b, 'Failed')
  const percent = Math.round((crawled / b.pages.length) * 100)
  const discovered = b.crawl === 'Not started' ? 0 : b.pages.length
  const facts = extractedFacts(b)

  return (
    <>
      <Card className="p-4.5">
        <h2 className="mb-3 text-base">Website Crawler</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><p className="text-xs text-muted">Website URL</p><p className="font-heading font-semibold break-all">https://{b.website}</p></div>
          <div className="flex flex-wrap gap-2.5">
            <CrmButton variant="primary" busyLabel={crawling && 'Crawling…'} onClick={() => update(b.id, startCrawl)}>{b.crawl === 'Paused' ? 'Resume crawl' : 'Start crawl'}</CrmButton>
            <CrmButton disabled={!crawling} onClick={() => update(b.id, pauseCrawl)}>Pause</CrmButton>
            <CrmButton disabled={!failed} onClick={() => update(b.id, retryFailed)}>Retry failed ({failed})</CrmButton>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-x-9 gap-y-3">
          <div><p className="text-xs text-muted">Crawl status</p><Badge>{b.crawl}</Badge></div>
          <div><p className="text-xs text-muted">Pages discovered</p><p className="font-heading text-lg font-semibold">{discovered}</p></div>
          <div><p className="text-xs text-muted">Pages crawled</p><p className="font-heading text-lg font-semibold">{crawled}</p></div>
          <div className="min-w-48 flex-1">
            <p className="mb-1 flex justify-between text-xs text-muted"><span>Progress</span><span>{percent}%</span></p>
            <div role="progressbar" aria-label="Crawl progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-info transition-[width] duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      </Card>
      <div className="grid items-start gap-3 lg:grid-cols-[1.63fr_1fr]">
        <Card className="p-4.5">
          <h2 className="mb-3 text-sm">Extracted Information</h2>
          {facts.length ? (
            <Table label="Extracted information" className="min-w-[480px]" headers={['Section', 'Extracted fact', 'Source']}>
              {facts.map(([section, fact, source]) => (
                <tr key={section}><td className="font-semibold">{section}</td><td>{fact}</td><td><Badge tone="blue" title={source === '—' ? undefined : `https://${b.website}${source}`}>{source}</Badge></td></tr>
              ))}
            </Table>
          ) : <p className="py-6 text-center text-muted">Nothing extracted yet. Start the crawl to read this website.</p>}
        </Card>
        <Card className="p-4.5">
          <h2 className="mb-2 text-sm">Crawled Pages</h2>
          {discovered > 0 && (
            <ul>
              {(showAll ? b.pages : b.pages.slice(0, VISIBLE_PAGES)).map(({ path, status }) => (
                <li key={path} className="flex items-center justify-between gap-3 py-1"><span className="break-all">{path}</span><Badge>{status}</Badge></li>
              ))}
            </ul>
          )}
          {discovered > VISIBLE_PAGES && <button type="button" onClick={() => setShowAll(!showAll)} className="my-1 cursor-pointer text-xs font-semibold text-primary hover:underline">{showAll ? 'Show fewer pages' : `Show all ${b.pages.length} pages`}</button>}
          {discovered === 0 && <p className="py-3 text-muted">No pages found yet.</p>}
          <CrmButton variant="primary" className="mt-1 w-full" disabled={!crawled || Boolean(busy)} onClick={analyze}>{b.analyzed ? 'Regenerate Analysis' : 'Run AI Analysis'}</CrmButton>
        </Card>
      </div>
    </>
  )
}

function AnalysisSection({ analyze }) {
  const { business: b, update, busy, notify, openPage } = useCrm()
  const [showSources, setShowSources] = useState(false)
  const facts = extractedFacts(b).filter(([, , source]) => source !== '—')

  function saveInsights() {
    update(b.id, (current) => ({ insightsSaved: true, history: withHistory(current, 'AI insights saved') }))
    notify('Insights saved to this business in your browser')
  }

  return (
    <section aria-label="Analysis">
      <div className="grid items-start gap-3 lg:grid-cols-[1.55fr_1fr]">
        <div>
          <h2 className="mb-2 text-base">AI Website Analysis</h2>
          <div className="mb-3 flex flex-wrap gap-2"><Badge tone="blue">Extracted fact · has a source</Badge><Badge tone="orange">AI suggestion · please check</Badge></div>
          {b.analyzed ? (
            <ol className="grid gap-3 sm:grid-cols-2">
              {analysisCards(b).map(({ title, text, note, isFact }, i) => (
                <li key={title} className={`rounded-xl border p-4 shadow-xs ${isFact ? 'border-line bg-white' : 'border-dashed border-orange-400 bg-orange-50/40'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-1.5"><h2 className="text-sm">{title}</h2><Badge tone={isFact ? 'blue' : 'orange'}>{isFact ? 'Extracted fact' : 'AI suggestion'}</Badge></div>
                  <p className="mt-2">{text}</p>
                  <p className="mt-2 text-xs text-muted">{note}</p>
                </li>
              ))}
            </ol>
          ) : <Card className="px-5 py-10 text-center text-muted">{facts.length ? 'This website has not been analyzed yet. Press Run AI Analysis.' : 'Crawl the website first, so the analysis has sources.'}</Card>}
        </div>
        <aside aria-label="AI Insights" className="space-y-3.5 rounded-xl bg-navy p-4.5 text-white">
          <h2 className="text-sm">✦ AI Insights</h2>
          <div><p className="font-semibold">{b.name}</p><p className="text-slate-300">{b.industry} · {b.location}{b.analyzed && <><br />{b.summary}</>}</p></div>
          {b.analyzed && (
            <div className="rounded-lg border border-accent/60 p-3">
              <p className="text-xs font-semibold text-orange-300 uppercase">Potential opportunity (suggestion)</p>
              <p className="font-heading font-semibold">Manufacturing ERP digitization</p>
              <p className="text-slate-300">Basis: product and service pages. The website does not state a need for ERP.</p>
            </div>
          )}
          <div className="grid gap-3">
            <CrmButton variant="primary" disabled={!facts.length || Boolean(busy)} busyLabel={busy === 'analyze' && 'Analyzing…'} onClick={analyze}>{b.analyzed ? 'Regenerate Analysis' : 'Run AI Analysis'}</CrmButton>
            <CrmButton disabled={!facts.length} aria-expanded={showSources} onClick={() => setShowSources(!showSources)}>{showSources ? 'Hide Sources' : 'View Sources'}</CrmButton>
            {showSources && facts.length > 0 && <ul className="rounded-lg bg-white/10 p-3 text-xs">{facts.map(([section, , source]) => <li key={section} className="py-0.5 break-all">{section}: https://{b.website}{source}</li>)}</ul>}
            <CrmButton disabled={!b.analyzed} onClick={saveInsights}>{b.insightsSaved ? 'Insights saved ✓' : 'Save insights'}</CrmButton>
            <CrmButton onClick={() => openPage('email-discovery')}>Next: Email Discovery →</CrmButton>
          </div>
        </aside>
      </div>
    </section>
  )
}

export default function BusinessAnalysisPage() {
  const { business: b, run, sendToEmail } = useCrm()

  const analyze = () =>
    run('analyze', (s) => patchBusiness(s, b.id, (current) => ({ analyzed: true, status: current.status === 'New' ? 'Analyzed' : current.status })), 'Sample analysis ready. No AI service is connected yet.')

  return (
    <>
      <PageHeader page="business-analysis" description="What is known about this company, and where it comes from." />
      {b.live ? <LiveAnalysis key={b.id} /> : (
        <>
          <CompanyCard><CrmButton variant="primary" onClick={() => sendToEmail(b.id)}>Send to Email</CrmButton></CompanyCard>
          <CrawlerSection key={b.id} analyze={analyze} />
          <AnalysisSection analyze={analyze} />
        </>
      )}
    </>
  )
}
