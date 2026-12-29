import { Bookmark, Radar, SearchX } from 'lucide-react'
import Alert from '../../components/common/Alert.jsx'
import Button from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import DiscoveryForm from '../../components/leads/DiscoveryForm.jsx'
import LeadsTable from '../../components/leads/LeadsTable.jsx'
import { SOURCES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'

function SourceCard({ name, short, color, connected, about }) {
  return (
    <li className={`relative overflow-hidden rounded-xl border p-4 transition-shadow duration-200 ${connected ? 'border-line bg-white shadow-xs hover:shadow-md' : 'border-dashed border-slate-300'}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`grid size-9 place-items-center rounded-lg text-xs font-semibold ${connected ? `${color} text-white` : 'bg-slate-200 text-slate-700'}`}>{short}</span>
        <h2 className="text-base font-medium">{name}</h2>
        <span className={`ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${connected ? 'bg-green/10 text-green' : 'bg-slate-200/70 text-slate-700'}`}>
          <span className={`size-1.5 rounded-full ${connected ? 'bg-green' : 'bg-slate-500'}`} />
          {connected ? 'In use' : 'Not connected'}
        </span>
      </div>
      <p className="mt-2.5 text-xs text-muted">{about}</p>
    </li>
  )
}

function Results() {
  const { results, searches, loading, error, save } = useLeads()
  const latest = searches[0]

  if (loading) {
    return (
      <div role="status" className="rounded-xl border border-line bg-white p-5 shadow-xs">
        <p className="font-semibold">Discovering businesses</p>
        <p className="mt-0.5 text-xs text-muted">Collecting emails, phones and domain age. This can take a minute.</p>
        <div aria-hidden="true" className="mt-5 space-y-4 motion-safe:animate-pulse">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <div className="size-9 rounded-lg bg-line" />
              <div className="h-3 w-1/4 rounded bg-line" />
              <div className="h-3 flex-1 rounded bg-canvas" />
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (!latest) {
    return !error && (
      <div className="rounded-xl border border-line bg-white shadow-xs">
        <EmptyState icon={Radar} title="Your results will appear here">Enter a category and location, then select Discover Businesses.</EmptyState>
      </div>
    )
  }

  const title = `${latest.query} in ${latest.location}`
  if (latest.ids.length === 0) {
    return (
      <div role="status" className="rounded-xl border border-line bg-white shadow-xs">
        <EmptyState icon={SearchX} title={`No businesses found for ${title}`}>Try another category or a wider location.</EmptyState>
      </div>
    )
  }
  const added = new Set(latest.addedIds)
  const unsaved = results.filter((lead) => !lead.savedAt).map((lead) => lead.place_id)
  return (
    <LeadsTable
      key={latest.at}
      title={title}
      description={`${results.length - unsaved.length} of ${results.length} saved. Unsaved results are cleared by your next search.`}
      leads={results}
      duplicateIds={new Set(latest.ids.filter((id) => !added.has(id)))}
      action={unsaved.length > 0 && <Button icon={Bookmark} onClick={() => save(unsaved)}>Save all ({unsaved.length})</Button>}
    />
  )
}

export default function LeadGenerationPage() {
  const { error } = useLeads()
  return (
    <>
      <PageHeader title="Discover businesses" description="Choose a category and location. Add a keyword to narrow the search." />
      <DiscoveryForm />
      <ul className="grid gap-4 md:grid-cols-2">
        {SOURCES.map((source) => <SourceCard key={source.name} {...source} />)}
      </ul>
      {error && <Alert>{error}</Alert>}
      <Results />
    </>
  )
}
