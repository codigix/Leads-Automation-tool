import { useEffect, useState } from 'react'
import { SOURCES } from '../../constants/leads.js'
import { useCrm } from '../../context/CrmContext.jsx'
import { isApiOnline } from '../../services/leads.js'
import { sourceStates, sourceSummary } from '../../utils/crm.js'

const STATES = {
  checking: ['Checking…', 'bg-slate-300'],
  ready: ['Ready', 'bg-green'],
  offline: ['Offline', 'bg-red'],
  searching: ['Searching…', 'animate-pulse bg-info'],
  connected: ['Connected', 'bg-green'],
  partial: ['Partly failed', 'bg-accent'],
  failed: ['Lookup failed', 'bg-red'],
}
const LOOKS = { 'Google Places': 'bg-navy', Justdial: 'bg-sky-700' }
const KEYS = { 'Google Places': 'google', Justdial: 'justdial' }

function SourceIcon({ name }) {
  const { short } = SOURCES.find((source) => source.name === name)
  return <span role="img" aria-label={name} title={name} className={`grid size-6 shrink-0 place-items-center rounded-md text-[10px] font-bold text-white ${LOOKS[name]}`}>{short}</span>
}

// Whether each data source is running, and any problem in the latest search. Hovering shows the details.
export default function SourceStatus() {
  const { store, busy } = useCrm()
  const searching = busy === 'search'
  const [online, setOnline] = useState()

  // Checked when the page opens, after each search, and when the user returns to this tab.
  useEffect(() => {
    let current = true
    async function check() {
      const [api, justdial] = await Promise.all([isApiOnline(), isApiOnline('/justdial-status')])
      if (current) setOnline({ api, justdial })
    }
    check()
    window.addEventListener('focus', check)
    return () => {
      current = false
      window.removeEventListener('focus', check)
    }
  }, [searching])

  const summary = sourceSummary(store.resultIds?.map((id) => store.businesses.find((b) => b.id === id)).filter(Boolean))
  const states = sourceStates(summary, online)
  return (
    <ul aria-label="Data sources" className="flex flex-wrap gap-2">
      {SOURCES.map(({ name, about }) => {
        const { text } = summary[KEYS[name]]
        const [label, dot] = STATES[searching ? 'searching' : states[KEYS[name]]]
        return (
          <li key={name} title={text || about} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pr-3 pl-1.5 text-xs shadow-xs">
            <SourceIcon name={name} />
            <span aria-hidden="true" className="font-semibold">{name}</span>
            <span className="flex items-center gap-1.5 text-muted"><span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />{label}</span>
            {text && <span className="sr-only">{text}</span>}
          </li>
        )
      })}
    </ul>
  )
}
