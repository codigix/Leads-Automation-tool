import { Bookmark, Radar, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import Alert from '../../components/common/Alert.jsx'
import Button from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import DiscoveryForm from '../../components/leads/DiscoveryForm.jsx'
import LeadsTable from '../../components/leads/LeadsTable.jsx'
import { SOURCES } from '../../constants/leads.js'
import { useLeads } from '../../context/LeadsContext.jsx'

function SourceCard({ name, short, color, about, problem }) {
  return (
    <li className="rounded-xl border border-line bg-white p-4 shadow-xs transition-shadow duration-200 hover:shadow-md">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`grid size-9 place-items-center rounded-lg text-xs font-semibold text-white ${color}`}>{short}</span>
        <h2 className="text-base font-medium">{name}</h2>
        <span className={`ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${problem ? 'bg-red/10 text-red' : 'bg-green/10 text-green'}`}>
          <span className="size-1.5 rounded-full bg-current" />
          {problem ? 'Lookup failed' : 'In use'}
        </span>
      </div>
      <p className="mt-2.5 text-xs text-muted">{problem || about}</p>
    </li>
  )
}

function justdialProblem(results) {
  const lookedUp = results.filter((lead) => lead.justdial)
  const failed = lookedUp.filter((lead) => lead.justdial.error)
  return failed.length > 0 && `Failed for ${failed.length} of ${lookedUp.length} businesses in the latest search: ${failed[0].justdial.error}`
}

function Results({ latest, results }) {
  const { loading, error, save } = useLeads()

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
      description={`${results.length - unsaved.length} of ${results.length} saved. Unsaved results disappear when you leave this page.`}
      leads={results}
      duplicateIds={new Set(latest.ids.filter((id) => !added.has(id)))}
      action={unsaved.length > 0 && <Button icon={Bookmark} onClick={() => save(unsaved)}>Save all ({unsaved.length})</Button>}
    />
  )
}

export default function LeadGenerationPage() {
  const { error, results: stored, searches, unseenAt, markSeen } = useLeads()
  const newest = searches[0]
  // A search from an earlier visit stays hidden, unless it finished while the user was on another page.
  const [oldAt] = useState(newest?.at === unseenAt ? null : newest?.at)
  const latest = newest?.at === oldAt ? undefined : newest
  const results = latest ? stored : []

  useEffect(() => {
    if (unseenAt) markSeen()
  }, [unseenAt, markSeen])

  return (
    <>
      <PageHeader title="Discover businesses" description="Choose a category and location. Add a keyword to narrow the search." />
      <DiscoveryForm />
      <ul className="grid gap-4 md:grid-cols-2">
        {SOURCES.map((source) => <SourceCard key={source.name} {...source} problem={source.name === 'Justdial' && justdialProblem(results)} />)}
      </ul>
      {error && <Alert>{error}</Alert>}
      <Results latest={latest} results={results} />
    </>
  )
}
