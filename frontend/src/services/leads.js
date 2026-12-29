import { summarizeJustdial } from './justdial.js'

export async function searchLeads({ onlyNew, ...params }) {
  const path = onlyNew ? '/api/businesses/new' : '/api/businesses'
  const response = await fetch(`${path}?${new URLSearchParams(params)}`)
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    // FastAPI sends a string for its own errors and a list for validation errors.
    const detail = Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join(', ') : body?.detail
    throw new Error(detail || 'Search failed. Check that the API is running on port 8000.')
  }
  return body.results.map((lead) => ({ ...lead, justdial: summarizeJustdial(lead) }))
}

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
