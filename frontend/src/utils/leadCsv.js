import { LEAD_STATUSES } from '../constants/leads.js'
import { leadEmails, leadPhones, leadSources, toWebsite } from '../services/leads.js'

const COLUMNS = [
  ['Company Name', (lead) => lead.name],
  ['Location', (lead) => lead.address],
  ['Email', (lead) => leadEmails(lead).join('; ')],
  ['Phone', (lead) => leadPhones(lead).join('; ')],
  ['Website', (lead) => lead.website],
  ['Source', (lead) => leadSources(lead).join('; ')],
  ['Rating', (lead) => lead.rating],
  ['Reviews', (lead) => lead.user_rating_count],
  ['Business Type', (lead) => lead.primary_type],
  ['Status', (lead) => lead.status],
  ['Place ID', (lead) => lead.place_id],
]

function toCell(value) {
  const text = String(value ?? '')
  // The apostrophe stops a spreadsheet from running scraped text as a formula.
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export function leadsToCsv(leads) {
  const rows = [COLUMNS.map(([label]) => label), ...leads.map((lead) => COLUMNS.map(([, read]) => read(lead)))]
  return rows.map((row) => row.map(toCell).join(',')).join('\r\n')
}

function parseCsv(text) {
  const rows = [[]]
  // Each match is one cell, quoted or plain, and what ends it.
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push((quoted?.replaceAll('""', '"') ?? plain).trim().replace(/^'(?=[=+\-@])/, ''))
    if (end === '') break
    if (end !== ',') rows.push([])
  }
  return rows
}

const toList = (text) => text.split(';').map((part) => part.trim()).filter(Boolean)

export function csvToLeads(text) {
  const [header, ...rows] = parseCsv(text.trim())
  const labels = header.map((label) => label.toLowerCase())
  if (!labels.includes('company name')) throw new Error('The file needs a "Company Name" column. Export your leads to see the expected format.')

  return rows.flatMap((row) => {
    const read = (label) => row[labels.indexOf(label)] ?? ''
    const name = read('company name')
    if (!name) return []
    const address = read('location')
    const website = toWebsite(read('website'))
    const rating = Number(read('rating'))
    const status = LEAD_STATUSES.find(({ value }) => value.toLowerCase() === read('status').toLowerCase())?.value ?? 'New'
    return [{
      place_id: read('place id') || `import:${name}|${address}`.toLowerCase(),
      name,
      address,
      website,
      status,
      source: 'Imported',
      primary_type: read('business type') || null,
      rating: rating > 0 && rating <= 5 ? rating : null,
      user_rating_count: Number(read('reviews')) || 0,
      domain_age: { status: website ? 'Unknown' : 'No website' },
      contacts: { emails: toList(read('email')).map((email) => ({ email })), phone_numbers: toList(read('phone')) },
      website_contacts: { emails: [], phones: [] },
    }]
  })
}
