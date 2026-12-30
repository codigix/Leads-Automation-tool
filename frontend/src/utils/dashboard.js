// Each business counts once, on the day it was first found. The store keeps the last 50 searches.
export function foundDates(searches, leads) {
  const first = new Map(leads.map((lead) => [lead.place_id, lead.savedAt]))
  for (const { at, ids } of searches) {
    for (const id of ids) if (!first.has(id) || at < first.get(id)) first.set(id, at)
  }
  return [...first.values()]
}

// Counts per local calendar month, oldest first, ending this month.
export function monthlyCounts(dates, months, now = new Date()) {
  const key = (date) => `${date.getFullYear()}-${date.getMonth()}`
  const counts = countBy(dates, (date) => key(new Date(date)))
  return Array.from({ length: months }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1)
    return { date, count: counts.get(key(date)) ?? 0 }
  })
}

export function countBy(list, getKey) {
  const counts = new Map()
  for (const item of list) counts.set(getKey(item), (counts.get(getKey(item)) ?? 0) + 1)
  return counts
}

const STAGES = ['Contacted', 'Qualified', 'Converted']

// A lead at a later stage counts as having passed the earlier ones.
export function conversionFunnel(leads) {
  const reached = STAGES.map((stage, i) => ({
    label: stage,
    count: leads.filter((lead) => STAGES.indexOf(lead.status) >= i).length,
  }))
  return [{ label: 'Saved', count: leads.length }, ...reached]
}

export function ratingBands(leads) {
  const bands = [['Below 3', 0, 3], ['3 – 3.9', 3, 4], ['4 – 4.4', 4, 4.5], ['4.5 – 5', 4.5, Infinity]]
  return [
    { label: 'No rating', count: leads.filter((lead) => !lead.rating).length },
    ...bands.map(([label, from, to]) => ({
      label,
      count: leads.filter(({ rating }) => rating && rating >= from && rating < to).length,
    })),
  ]
}

export function topTypes(leads, limit = 4) {
  const sorted = [...countBy(leads, (lead) => lead.primary_type || 'Not listed')].sort((a, b) => b[1] - a[1])
  const other = sorted.slice(limit).reduce((total, [, count]) => total + count, 0)
  const top = sorted.slice(0, limit).map(([label, count]) => ({ label, count }))
  return other ? [...top, { label: 'All other types', count: other }] : top
}

// Only a lead's latest status change is stored, so earlier ones are not listed.
export function recentActivity(searches, leads, limit) {
  const events = searches.flatMap(({ at, query, location, ids, contactCount }) => {
    const detail = `${query} in ${location}`
    return [
      ...(contactCount ? [{ type: 'contacts', at, title: `Collected contacts for ${plural(contactCount, 'business', 'businesses')}`, detail }] : []),
      { type: 'search', at, title: `Found ${plural(ids.length, 'business', 'businesses')}`, detail },
    ]
  })
  // Leads changed together share one timestamp and become one entry.
  const groups = new Map()
  const add = (type, at, status, name) => {
    const key = `${type}|${at}|${status}`
    if (!groups.has(key)) groups.set(key, { type, at, status, names: [] })
    groups.get(key).names.push(name)
  }
  for (const { name, status, savedAt, statusAt } of leads) {
    if (statusAt) add(status === 'Converted' ? 'converted' : 'status', statusAt, status, name)
    add('saved', savedAt, '', name)
  }
  for (const { type, at, status, names } of groups.values()) {
    const count = plural(names.length, 'lead', 'leads')
    const title = { saved: `Saved ${count}`, converted: `Converted ${count}`, status: `Moved ${count} to ${status}` }[type]
    events.push({ type, at, title, detail: names.length > 1 ? `${names[0]} and ${names.length - 1} more` : names[0] })
  }
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit)
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`
