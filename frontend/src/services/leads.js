import { SOURCES } from '../constants/leads.js'
import { summarizeJustdial } from './justdial.js'

export async function getJson(path, params) {
  const response = await fetch(`${path}?${new URLSearchParams(params)}`)
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    // FastAPI sends a string for its own errors and a list for validation errors.
    const detail = Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join(', ') : body?.detail
    throw new Error(detail || 'Search failed. Check that the API is running on port 8000.')
  }
  return body
}

export async function searchLeads({ onlyNew, ...params }) {
  const { results } = await getJson(onlyNew ? '/api/businesses/new' : '/api/businesses', params)
  return results.map((lead) => ({ ...lead, justdial: summarizeJustdial(lead) }))
}

// Returns null for text that is not a web address. The scheme is optional.
export function toWebsite(text) {
  const url = URL.parse(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
  return url && /^https?:$/.test(url.protocol) ? url.href : null
}

// The API adds its own contact page paths, so it gets the site's root address.
export async function scrapeContacts(text) {
  const url = URL.parse(toWebsite(text.trim()) ?? '')
  if (!url?.hostname.includes('.')) throw new Error('Enter a website domain, for example acme.com.')
  const { emails, phones, sources } = await getJson('/api/emails/scrape', { domain: url.origin })
  const byDigits = new Map(phones.map((phone) => [phone.value.replace(/\D/g, ''), phone]))
  byDigits.delete('')
  return { site: url.hostname, emails: emails.filter((email) => email.value), phones: [...byDigits.values()], reached: sources.length > 0 }
}

// Reads the API's own description, so no paid Google or Hunter lookup is made.
export async function isApiOnline(path = '/api/openapi.json') {
  try {
    const response = await fetch(path, { signal: AbortSignal.timeout(5000) })
    return response.ok && Boolean((await response.json()).openapi)
  } catch {
    return false
  }
}

export const leadSources = (lead) =>
  lead.source === 'Imported' ? ['Imported'] : SOURCES.filter((source) => source.provided(lead)).map(({ name }) => name)

export function leadEmails(lead) {
  const emails = [
    ...lead.contacts.emails.map((e) => e.email),
    ...lead.website_contacts.emails.map((e) => e.value),
    ...(lead.justdial?.listing?.emails ?? []),
  ]
  return [...new Set(emails.filter(Boolean).map((e) => e.toLowerCase()))]
}

export function leadPhones(lead) {
  const phones = [
    lead.international_phone || lead.phone,
    ...lead.contacts.phone_numbers,
    ...lead.website_contacts.phones.map((p) => p.value),
    ...(lead.justdial?.listing?.phones ?? []),
  ].filter(Boolean)
  const byDigits = new Map()
  for (const phone of phones) {
    const digits = phone.replace(/\D/g, '')
    if (!byDigits.has(digits)) byDigits.set(digits, phone)
  }
  return [...byDigits.values()]
}
