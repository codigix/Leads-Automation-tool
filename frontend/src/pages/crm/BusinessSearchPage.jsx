import { Bookmark, Building2, ChartColumn, ChevronLeft, ChevronRight, Eraser, Globe, Mail, MapPin, Phone, Search, Send, Star, Tag } from 'lucide-react'
import { useState } from 'react'
import Alert from '../../components/common/Alert.jsx'
import PageHeader from '../../components/crm/PageHeader.jsx'
import SourceStatus from '../../components/crm/SourceStatus.jsx'
import { Badge, Card, CrmButton, Input, Table } from '../../components/crm/ui.jsx'
import Monogram from '../../components/leads/Monogram.jsx'
import { EMPTY_QUERY, LEAD_STAGES, PAGE_SIZES, WEBSITE_OPTIONS } from '../../constants/crm.js'
import { useCrm } from '../../context/CrmContext.jsx'
import { paginate, patchBusiness, refineResults } from '../../utils/crm.js'

const notBlank = { required: true, pattern: '.*\\S.*' }

function SearchForm() {
  const { store, busy, search, searchError, clearSearchError } = useCrm()
  const [clears, setClears] = useState(0)
  // Clearing empties only the form; the results below stay until the next search.
  const query = clears ? EMPTY_QUERY : { ...EMPTY_QUERY, ...store.query }
  const searching = busy === 'search'

  function handleSearch(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name) => form.get(name).trim()
    search({ category: text('category'), location: text('location'), keyword: text('keyword'), max_results: text('max_results'), only_new: form.has('only_new') })
  }

  return (
    <Card className="p-5">
      <form key={clears} name="business-search" autoComplete="off" onSubmit={handleSearch}>
        <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_8rem]">
          <Input label="Business category" icon={Building2} name="category" defaultValue={query.category} placeholder="Restaurant" title="Enter a category" autoFocus={clears > 0} {...notBlank} />
          <Input label="Location" icon={MapPin} name="location" defaultValue={query.location} placeholder="Pune" title="Enter a location" {...notBlank} />
          <Input label="Keyword (optional)" icon={Tag} name="keyword" defaultValue={query.keyword} placeholder="organic" />
          <Input label="Max results" name="max_results" type="number" min="1" max="60" defaultValue={query.max_results} required />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input name="only_new" type="checkbox" role="switch" defaultChecked={query.only_new} aria-describedby="only-new-help" className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-400 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:shadow-sm before:transition-transform checked:bg-primary checked:before:translate-x-5" />
            <span>
              <span className="block font-semibold">Only new businesses</span>
              <span id="only-new-help" className="block text-xs text-muted">No website, or a website up to 3 years old. This search is slower.</span>
            </span>
          </label>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <CrmButton disabled={Boolean(busy)} onClick={() => { setClears(clears + 1); clearSearchError() }}><span aria-hidden="true" className="-ml-1 grid size-6 place-items-center rounded-md bg-orange-50 text-primary"><Eraser size={15} /></span> Clear form</CrmButton>
            <CrmButton type="submit" variant="primary" disabled={Boolean(busy)} busyLabel={searching && 'Searching…'}><Search size={16} aria-hidden="true" /> Search Businesses</CrmButton>
          </div>
        </div>
      </form>
      {searchError && <div className="mt-4"><Alert>{searchError}</Alert></div>}
    </Card>
  )
}

const filterClass = 'h-9 cursor-pointer rounded-lg border border-line bg-white px-2.5 hover:border-primary/50'
// Fixed widths keep every row aligned; the company column takes the space that is left.
const COLUMNS = 'min-w-[960px] table-fixed [&_th:nth-child(1)]:w-11 [&_th:nth-child(3)]:w-[21%] [&_th:nth-child(4)]:w-[14%] [&_th:nth-child(5)]:w-28 [&_th:nth-child(6)]:w-70'

function ResultRow({ business: b, selected, onToggle }) {
  const { openPage, sendToEmail, update, notify } = useCrm()
  const [contact, ...otherContacts] = b.contacts
  return (
    <tr className={`transition-colors ${selected ? 'bg-orange-50/60' : 'hover:bg-canvas'}`}>
      <td><input type="checkbox" aria-label={`Select ${b.name}`} checked={selected} onChange={onToggle} className="block size-4 cursor-pointer accent-primary" /></td>
      <td>
        <div className="flex items-center gap-3">
          <Monogram name={b.name} />
          <div className="min-w-0">
            <p title={b.name} className="line-clamp-2 font-semibold">{b.name}</p>
            <p className="flex items-center gap-1 text-xs text-muted">
              <span className="truncate">{[b.trade, b.location].filter(Boolean).join(' · ') || 'No category'}</span>
              {b.rating && <span className="flex shrink-0 items-center gap-1">· <Star size={11} aria-hidden="true" className="fill-accent text-accent" /><span className="sr-only">Rating</span>{b.rating}</span>}
            </p>
          </div>
        </div>
      </td>
      <td>
        <div className="space-y-1">
          <p className="flex items-center gap-1.5">
            <Mail size={14} aria-hidden="true" className="shrink-0 text-muted" />
            {contact ? <span title={`${contact.email} (${contact.verification})`} className="truncate">{contact.email}</span> : <span className="text-muted">No email found</span>}
            {otherContacts.length > 0 && <span title={otherContacts.map((c) => c.email).join(', ')} className="shrink-0 text-xs text-muted">+{otherContacts.length}</span>}
          </p>
          <p className="flex items-center gap-1.5">
            <Phone size={14} aria-hidden="true" className="shrink-0 text-muted" />
            {b.phones[0] ? <span className="truncate">{b.phones[0].number}</span> : <span className="text-muted">No phone found</span>}
          </p>
        </div>
      </td>
      <td>
        {b.websiteUrl ? (
          <>
            <a href={b.websiteUrl} target="_blank" rel="noreferrer" title={b.website} className="flex items-center gap-1.5 hover:text-primary hover:underline"><Globe size={14} aria-hidden="true" className="shrink-0 text-muted" /><span className="truncate">{b.website}</span></a>
            {b.domainAge != null && <p className="pl-5 text-xs text-muted">{b.domainAge} years old</p>}
          </>
        ) : <span className="text-muted">No website</span>}
      </td>
      <td>
        <Badge>{b.status}</Badge>
        {contact && <p className="mt-1 text-xs whitespace-nowrap text-muted">Email {contact.verification.toLowerCase()}</p>}
      </td>
      <td>
        <div className="flex gap-1.5">
          <CrmButton size="sm" aria-label={`Analyze ${b.name}`} onClick={() => openPage('business-analysis', b.id)}><ChartColumn size={14} aria-hidden="true" className="text-primary" /> Analyze</CrmButton>
          <CrmButton size="sm" variant="navy" aria-label={`Send to Email: ${b.name}`} onClick={() => sendToEmail(b.id)}><Send size={13} aria-hidden="true" /> Send to Email</CrmButton>
          <CrmButton size="sm" aria-label={b.inLeads ? `Saved: ${b.name}` : `Save ${b.name}`} title={b.inLeads ? 'Remove from saved' : 'Save in this browser'} onClick={() => { update(b.id, { inLeads: !b.inLeads }); notify(b.inLeads ? `${b.name} removed from saved` : `${b.name} saved in this browser`) }}>
            <Bookmark size={14} aria-hidden="true" className={`text-primary ${b.inLeads ? 'fill-primary' : ''}`} />
          </CrmButton>
        </div>
      </td>
    </tr>
  )
}

function Results() {
  const { store, setStore, notify, busy, readWebsites } = useCrm()
  const [picked, setPicked] = useState([])
  const [refine, setRefine] = useState({ text: '', status: '', website: '' })
  const [pageNumber, setPageNumber] = useState(1)
  const [size, setSize] = useState(PAGE_SIZES[1])

  const [savedOnly, setSavedOnly] = useState(false)

  // Saved businesses come from every search, not only the latest one.
  const saved = store.businesses.filter((b) => b.inLeads)
  const matches = savedOnly ? saved : store.resultIds.map((id) => store.businesses.find((b) => b.id === id)).filter(Boolean)
  const results = refineResults(matches, refine)
  const { rows, page, pages, from, to } = paginate(results, pageNumber, size)
  // A business hidden by a filter takes no part in a bulk action.
  const selected = results.filter((b) => picked.includes(b.id)).map((b) => b.id)
  const searchedFor = [`${store.query.category ?? ''} ${store.query.keyword ?? ''}`.trim(), store.query.location].filter(Boolean).join(' in ')
  const allOnPage = rows.length > 0 && rows.every((b) => picked.includes(b.id))
  const patchSelected = (patch) => (s) => selected.reduce((next, id) => patchBusiness(next, id, patch), s)

  const setFilter = (key) => (event) => {
    setRefine({ ...refine, [key]: event.target.value })
    setPageNumber(1)
  }

  function togglePage() {
    const ids = rows.map((b) => b.id)
    setPicked(allOnPage ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])
  }

  return (
    <Card className="overflow-hidden">
      <section aria-label="Business results">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 className="text-base">{savedOnly ? 'Saved Businesses' : 'Business Results'}</h2>
            <p className="text-xs text-muted">{matches.length} {matches.length === 1 ? 'business' : 'businesses'}{savedOnly ? ' saved in this browser' : <>{searchedFor && ` for “${searchedFor}”`}{store.query.only_new && ', new only'}</>}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={savedOnly} onClick={() => { setSavedOnly(!savedOnly); setPageNumber(1) }} className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-semibold hover:border-primary/50 ${savedOnly ? 'border-primary bg-orange-50 text-primary' : 'border-line bg-white'}`}>
              <Bookmark size={15} aria-hidden="true" className={`text-primary ${savedOnly ? 'fill-primary' : ''}`} /> Saved ({saved.length})
            </button>
            <span className="relative max-sm:w-full">
              <Search size={15} aria-hidden="true" className="absolute top-2.5 left-3 text-muted" />
              <input type="search" aria-label="Search in results" value={refine.text} onChange={setFilter('text')} placeholder="Filter results" className="h-9 w-full rounded-lg border border-line pr-3 pl-9 placeholder:text-muted hover:border-primary/50 sm:w-52" />
            </span>
            <select aria-label="Website availability" value={refine.website} onChange={setFilter('website')} className={filterClass}>
              <option value="">Any website</option>
              {WEBSITE_OPTIONS.map((option) => <option key={option}>{option}</option>)}
            </select>
            <select aria-label="Lead status" value={refine.status} onChange={setFilter('status')} className={filterClass}>
              <option value="">All statuses</option>
              {LEAD_STAGES.map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-orange-50/60 px-4 py-2.5">
            <span role="status" className="mr-auto font-semibold">{selected.length} selected</span>
            <CrmButton size="sm" onClick={() => setPicked([])}>Clear</CrmButton>
            <CrmButton size="sm" disabled={Boolean(busy)} busyLabel={busy === 'bulk-discover' && 'Discovering…'} onClick={() => readWebsites('bulk-discover', results.filter((b) => selected.includes(b.id)))}>Discover emails</CrmButton>
            <CrmButton size="sm" variant="primary" onClick={() => { setStore(patchSelected({ inLeads: true })); setPicked([]); notify(`${selected.length} saved in this browser`) }}>Save selected</CrmButton>
          </div>
        )}
        <Table label="Business results table" className={COLUMNS} headers={[<input type="checkbox" aria-label="Select all on this page" checked={allOnPage} disabled={!rows.length} onChange={togglePage} className="block size-4 cursor-pointer accent-primary" />, 'Company', 'Contact', 'Website', 'Status', 'Actions']}>
          {rows.map((b) => <ResultRow key={b.id} business={b} selected={selected.includes(b.id)} onToggle={() => setPicked(picked.includes(b.id) ? picked.filter((id) => id !== b.id) : [...picked, b.id])} />)}
        </Table>
        {!rows.length && <p className="px-4 py-8 text-center text-muted">{matches.length ? 'No result matches the filters above the table.' : savedOnly ? 'No saved businesses yet. Press Save on a business to keep it here.' : 'The search found no businesses. Try another category or location.'}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3.5 py-3">
          <label className="flex items-center gap-2 text-xs text-muted">Rows per page
            <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPageNumber(1) }} className="h-8 cursor-pointer rounded-lg border border-line bg-white px-2 text-ink">
              {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <nav aria-label="Result pages" className="flex items-center gap-2">
            <span role="status" className="mr-2 text-xs text-muted">{from}–{to} of {results.length}</span>
            <CrmButton size="sm" disabled={page === 1} onClick={() => setPageNumber(page - 1)}><ChevronLeft size={14} aria-hidden="true" /> Previous</CrmButton>
            <span className="text-xs font-semibold">Page {page} of {pages}</span>
            <CrmButton size="sm" disabled={page === pages} onClick={() => setPageNumber(page + 1)}>Next <ChevronRight size={14} aria-hidden="true" /></CrmButton>
          </nav>
        </div>
      </section>
    </Card>
  )
}

export default function BusinessSearchPage() {
  const { store } = useCrm()
  return (
    <>
      <PageHeader title="Business Search" description="Find businesses, then analyze them or send them to email."><SourceStatus /></PageHeader>
      <SearchForm />
      {store.resultIds
        // A new search starts with a clean table: no selection, page 1.
        ? <Results key={JSON.stringify([store.query, store.resultIds])} />
        : <Card className="px-5 py-12 text-center"><h2 className="text-base">Business Results</h2><p className="mt-1 text-muted">Enter a category and location, then press Search Businesses to see real companies here.</p></Card>}
    </>
  )
}
