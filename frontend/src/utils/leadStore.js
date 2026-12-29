import { leadEmails, leadPhones } from '../services/leads.js'

const MAX_SEARCHES = 50

export const EMPTY_STORE = { leads: [], searches: [] }

export function parseStore(json) {
  try {
    const store = JSON.parse(json)
    if (Array.isArray(store?.leads) && Array.isArray(store?.searches)) return store
  } catch {
    // Unreadable data is treated as no data.
  }
  return EMPTY_STORE
}

// A business found again keeps its status and first-found date, and gets fresh details.
export function addSearch(store, { query, location }, results, at) {
  const saved = new Map(store.leads.map((lead) => [lead.place_id, lead]))
  const found = new Map(results.map((result) => [result.place_id, result]))
  const addedIds = [...found.keys()].filter((id) => !saved.has(id))
  for (const [id, { reviews, types, photo_count, manual_verification, ...details }] of found) {
    const { status = 'New', statusAt = at, foundAt = at } = saved.get(id) ?? {}
    saved.set(id, { ...details, source: 'Google Places', status, statusAt, foundAt })
  }
  const search = { at, query, location, ids: [...found.keys()], addedIds }
  return { leads: [...saved.values()], searches: [search, ...store.searches].slice(0, MAX_SEARCHES) }
}

export function setLeadStatus(store, id, status, at) {
  return { ...store, leads: store.leads.map((lead) => (lead.place_id === id ? { ...lead, status, statusAt: at } : lead)) }
}

export function removeLead(store, id) {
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
