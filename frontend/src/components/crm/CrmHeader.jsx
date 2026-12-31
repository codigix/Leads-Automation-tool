import { Bell, LogOut, Search } from 'lucide-react'
import { useState } from 'react'
import { useCrm } from '../../context/CrmContext.jsx'
import { countPages, knownContacts } from '../../utils/crm.js'
import { Badge } from './ui.jsx'

const resultClass = 'block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-canvas'

function GlobalSearch() {
  const { store, openPage } = useCrm()
  const [text, setText] = useState('')
  const query = text.trim().toLowerCase()
  const has = (...values) => values.some((value) => value.toLowerCase().includes(query))
  const results = query
    ? [
        ...store.businesses.filter((b) => has(b.name, b.id, b.website)).map((b) => ({ id: b.id, key: b.id, title: b.name, detail: b.live ? `Business · ${b.address}` : `Sample business · ${b.id}`, page: 'business-analysis' })),
        ...store.businesses.flatMap((b) => knownContacts(b).filter((c) => has(c.email)).map((c) => ({ id: b.id, key: c.email, title: c.email, detail: `Contact · ${b.name}`, page: 'email-discovery' }))),
        ...store.sent.filter((m) => has(m.campaign, m.subject)).map((m) => ({ id: m.businessId, key: m.id, title: m.subject, detail: `${m.campaign} campaign · ${m.company}`, page: 'email-tracking' })),
      ].slice(0, 8)
    : []

  function open({ id, page }) {
    setText('')
    openPage(page, id)
  }

  return (
    <form
      role="search"
      className="relative w-full max-w-md max-sm:order-last max-sm:max-w-none"
      onSubmit={(event) => {
        event.preventDefault()
        if (results[0]) open(results[0])
      }}
      onKeyDown={(event) => event.key === 'Escape' && setText('')}
    >
      <Search size={16} aria-hidden="true" className="absolute top-3 left-4 text-muted" />
      <input type="search" value={text} onChange={(event) => setText(event.target.value)} aria-label="Search businesses, contacts and campaigns" placeholder="Search businesses, contacts, campaigns…" className="h-10 w-full rounded-full border border-line bg-canvas pr-4 pl-10 placeholder:text-muted" />
      {query && (
        <div className="absolute inset-x-0 top-12 z-30 rounded-xl border border-line bg-white p-1.5 shadow-lg">
          {results.map((result) => (
            <button key={result.key} type="button" onClick={() => open(result)} className={resultClass}>
              <span className="block truncate font-semibold">{result.title}</span>
              <span className="block text-xs text-muted">{result.detail}</span>
            </button>
          ))}
          <p role="status" className={results.length ? 'sr-only' : 'px-3 py-2 text-muted'}>{results.length ? `${results.length} results` : 'Nothing matches'}</p>
        </div>
      )}
    </form>
  )
}

export default function CrmHeader() {
  const { store, business, openPage, logout } = useCrm()
  const alerts = store.businesses.filter((b) => countPages(b, 'Failed') > 0)

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-t-4 border-b border-t-accent border-b-line bg-white px-4 py-2.5 max-lg:static">
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-2.5">
        {business && !business.live
          ? <Badge title="This company is fictional. It shows the steps that are not connected yet.">Sample data</Badge>
          : <Badge tone="green" title="Businesses come from your search API">Live data</Badge>}
        <button type="button" popoverTarget="crm-alerts" aria-label={`Notifications, ${alerts.length} new`} className="relative grid size-10 cursor-pointer place-items-center rounded-full border border-line transition hover:bg-canvas active:scale-95">
          <Bell size={17} aria-hidden="true" />
          {alerts.length > 0 && <span className="absolute -top-1 -right-1 grid size-4.5 place-items-center rounded-full bg-primary text-[11px] font-bold text-white">{alerts.length}</span>}
        </button>
        <div id="crm-alerts" popover="auto" className="fixed inset-auto top-16 right-4 m-0 w-72 rounded-xl border border-line bg-white p-1.5 text-ink shadow-lg">
          {alerts.length === 0 && <p className="px-3 py-2 text-muted">No new notifications</p>}
          {alerts.map((b) => (
            <button key={b.id} type="button" popoverTarget="crm-alerts" popoverTargetAction="hide" onClick={() => openPage('business-analysis', b.id)} className={resultClass}>
              <span className="block font-semibold">{b.name}</span>
              <span className="block text-xs text-muted">{countPages(b, 'Failed')} page failed to crawl{!b.live && ' · Sample company'}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line p-0.5 sm:pr-4">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-navy text-xs font-bold text-white">AD</span>
          <span className="leading-tight max-sm:sr-only"><span className="block font-semibold">Admin</span><span className="text-xs text-muted">Sales team</span></span>
        </div>
        <button type="button" aria-label="Log out" title="Log out" onClick={logout} className="grid size-10 cursor-pointer place-items-center rounded-full border border-orange-200 bg-orange-50 text-primary transition hover:bg-orange-100 active:scale-95">
          <LogOut size={17} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
