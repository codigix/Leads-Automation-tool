import { leadEmails, leadPhones } from '../services/leads.js'

const MAX_SEARCHES = 50

export const EMPTY_STORE = { leads: [], searches: [] }

export function parseStore(json) {
  try {
    const store = JSON.parse(json)
    if (Array.isArray(store?.leads) && Array.isArray(store?.searches)) {
      // Older versions kept every result without `savedAt`; one with a changed status was clearly in use.
      const leads = store.leads.map((lead) => (lead.savedAt || lead.status === 'New' ? lead : { ...lead, savedAt: lead.statusAt }))
      return { ...store, leads }
    }
  } catch {
    // Unreadable data is treated as no data.
  }
  return EMPTY_STORE
}

export const savedLeads = (store) =>
  store.leads.filter((lead) => lead.savedAt).sort((a, b) => a.savedAt.localeCompare(b.savedAt))

export function latestResults(store) {
  const ids = new Set(store.searches[0]?.ids)
  return store.leads.filter((lead) => ids.has(lead.place_id))
}

// Saved leads (`savedAt` set) are kept and refreshed. Unsaved results last only until the next search.
export function addSearch(store, { query, location }, results, at) {
  const leads = new Map(savedLeads(store).map((lead) => [lead.place_id, lead]))
  const found = new Map(results.map((result) => [result.place_id, result]))
  const addedIds = [...found.keys()].filter((id) => !leads.has(id))
  for (const [id, { reviews, types, photo_count, manual_verification, ...details }] of found) {
    const { status = 'New', statusAt, savedAt } = leads.get(id) ?? {}
    leads.set(id, { ...details, source: 'Google Places', status, statusAt, savedAt })
  }
  const contactCount = [...found.values()].filter((lead) => leadEmails(lead).length || leadPhones(lead).length).length
  const search = { at, query, location, ids: [...found.keys()], addedIds, contactCount }
  return { leads: [...leads.values()], searches: [search, ...store.searches].slice(0, MAX_SEARCHES) }
}

const updateLeads = (store, ids, update) => ({
  ...store,
  leads: store.leads.map((lead) => (ids.includes(lead.place_id) ? { ...lead, ...update(lead) } : lead)),
})

export const saveLeads = (store, ids, at) => updateLeads(store, ids, (lead) => ({ savedAt: lead.savedAt ?? at }))

// Leads that are already saved are left as they are.
export function importLeads(store, imported, at) {
  const leads = new Map(store.leads.map((lead) => [lead.place_id, lead]))
  for (const lead of imported) {
    const known = leads.get(lead.place_id)
    if (known?.savedAt) continue
    const { status } = lead
    leads.set(lead.place_id, { ...lead, ...known, status, statusAt: status === 'New' ? undefined : at, savedAt: at })
  }
  return { ...store, leads: [...leads.values()] }
}

// Tracking a status means keeping the lead, so this saves it too.
export const setLeadStatus = (store, id, status, at) =>
  updateLeads(store, [id], (lead) => ({ status, statusAt: at, savedAt: lead.savedAt ?? at }))

// A lead from the latest search goes back to being an unsaved result.
export function removeLead(store, id) {
  if (store.searches[0]?.ids.includes(id)) {
    return updateLeads(store, [id], () => ({ status: 'New', statusAt: undefined, savedAt: undefined }))
  }
  return { ...store, leads: store.leads.filter((lead) => lead.place_id !== id) }
}

// Counts per local calendar day, oldest first, ending today.
export function dailyCounts(dates, days, now = new Date()) {
  const counts = new Map()
  for (const date of dates) {
    const key = new Date(date).toDateString()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i))
    return { date, count: counts.get(date.toDateString()) ?? 0 }
  })
}

export function filterLeads(leads, { text, status, domainStatus }) {
  const query = text.trim().toLowerCase()
  return leads.filter(
    (lead) =>
      (!status || lead.status === status) &&
      (!domainStatus || lead.domain_age.status === domainStatus) &&
      [lead.name, lead.address, lead.website, ...leadEmails(lead), ...leadPhones(lead)].some((value) =>
        (value ?? '').toLowerCase().includes(query),
      ),
  )
}

// The last 7 days against the 7 before; `percent` is null when there is nothing to compare with.
export function weekChange(days) {
  const sum = (list) => list.reduce((total, day) => total + day.count, 0)
  const recent = sum(days.slice(-7))
  const previous = sum(days.slice(-14, -7))
  return { recent, percent: previous ? Math.round(((recent - previous) / previous) * 100) : null }
}
