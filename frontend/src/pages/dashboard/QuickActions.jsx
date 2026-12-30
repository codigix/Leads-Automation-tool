import { Download, Radar, Upload, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/common/Alert.jsx'
import Panel from '../../components/common/Panel.jsx'
import { useLeads } from '../../context/LeadsContext.jsx'
import { csvToLeads, leadsToCsv } from '../../utils/leadCsv.js'

const tile = 'flex cursor-pointer flex-col items-start gap-3 rounded-xl border border-line p-4 text-left font-medium transition-colors hover:border-primary/50 hover:bg-primary/8 hover:text-primary disabled:pointer-events-none disabled:opacity-50'

function download(leads) {
  // The leading mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', leadsToCsv(leads)], { type: 'text/csv' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: `leads-${new Date().toLocaleDateString('en-CA')}.csv` })
  link.click()
  URL.revokeObjectURL(url)
}

export default function QuickActions() {
  const { leads, importLeads } = useLeads()
  const input = useRef(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleFile(event) {
    const [file] = event.target.files
    event.target.value = ''
    if (!file) return
    setMessage('')
    setError('')
    try {
      const imported = csvToLeads(await file.text())
      const saved = new Set(leads.map((lead) => lead.place_id))
      const added = new Set(imported.map((lead) => lead.place_id).filter((id) => !saved.has(id))).size
      importLeads(imported)
      setMessage(`Imported ${added} of ${imported.length} leads.${added < imported.length ? ' The rest are duplicates.' : ''}`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Panel title="Quick actions" description="Import and export use CSV files">
      <div className="grid grid-cols-2 gap-3">
        <Link to="/lead-generation" className={tile}><Radar size={18} aria-hidden="true" className="text-primary" />Discover New Leads</Link>
        <Link to="/leads" className={tile}><Users size={18} aria-hidden="true" className="text-primary" />View All Leads</Link>
        <button type="button" onClick={() => input.current.click()} className={tile}><Upload size={18} aria-hidden="true" className="text-primary" />Import Leads</button>
        <button type="button" disabled={leads.length === 0} onClick={() => download(leads)} className={tile}><Download size={18} aria-hidden="true" className="text-primary" />Export Leads</button>
      </div>
      <input ref={input} type="file" accept=".csv,text/csv" aria-label="Leads CSV file" onChange={handleFile} className="hidden" />
      <p role="status" className="mt-3 text-xs text-muted empty:hidden">{message}</p>
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    </Panel>
  )
}
