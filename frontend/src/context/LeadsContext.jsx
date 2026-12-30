import { createContext, useContext, useEffect, useState } from 'react'
import { searchLeads } from '../services/leads.js'
import { addSearch, importLeads, latestResults, parseStore, removeLead, savedLeads, saveLeads, setLeadStatus } from '../utils/leadStore.js'

// shortcut: leads live in this browser only, move to an API when the backend can store them.
const STORAGE_KEY = 'leads-automation'
const LeadsContext = createContext(null)

export const useLeads = () => useContext(LeadsContext)

export function LeadsProvider({ children }) {
  const [store, setStore] = useState(() => parseStore(localStorage.getItem(STORAGE_KEY)))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // When the latest search finished, until the results page has shown it.
  const [unseenAt, setUnseenAt] = useState(null)
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [store])

  // Keeps other open tabs in step, so one tab cannot overwrite another's leads.
  useEffect(() => {
    const sync = (event) => event.key === STORAGE_KEY && setStore(parseStore(event.newValue))
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  async function discover({ category, keyword, location, maxResults, onlyNew }) {
    const query = `${category} ${keyword}`.trim()
    setLoading(true)
    setError('')
    try {
      const results = await searchLeads({ business_name: query, location, max_results: maxResults, onlyNew })
      const at = new Date().toISOString()
      setStore((current) => addSearch(current, { query, location }, results, at))
      setUnseenAt(at)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const value = {
    leads: savedLeads(store),
    results: latestResults(store),
    searches: store.searches,
    loading,
    error,
    saveFailed,
    unseenAt,
    markSeen: () => setUnseenAt(null),
    discover,
    save: (ids) => setStore((current) => saveLeads(current, ids, new Date().toISOString())),
    importLeads: (imported) => setStore((current) => importLeads(current, imported, new Date().toISOString())),
    setStatus: (id, status) => setStore((current) => setLeadStatus(current, id, status, new Date().toISOString())),
    remove: (id) => setStore((current) => removeLead(current, id)),
  }
  return <LeadsContext value={value}>{children}</LeadsContext>
}
