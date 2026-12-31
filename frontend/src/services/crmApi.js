import { getJson, toWebsite } from './leads.js'

const SOURCE_NAMES = { google_places: 'Google Places', website: 'Company website', hunter: 'Hunter.io', justdial: 'Justdial' }

// The website scraper can mistake file names such as logo@2x.png for addresses.
const isEmail = (text) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(text) && !/\.(png|jpe?g|gif|svg|webp|avif|ico|css|js)$/i.test(text)

const toContacts = (emails) =>
  emails
    .filter(({ email }) => isEmail(email))
    .map(({ email, source, source_url }) => ({ email: email.toLowerCase(), type: 'Business', source: SOURCE_NAMES[source] ?? source, sourceUrl: toWebsite(source_url ?? ''), verification: 'Unverified' }))

// Numbers read from a website's phone links can still contain %20 for a space.
const toPhones = (phones) =>
  phones.map(({ number, source }) => ({ number: number.replaceAll('%20', ' ').trim(), source: SOURCE_NAMES[source] ?? source })).filter(({ number }) => /\d/.test(number))

const JUSTDIAL_RESULTS = { confirmed_same_business: 'matched', needs_manual_verification: 'unsure', no_match: 'no_match' }

// The API checks Justdial when a business has no website, or no contacts from it. It leaves the status
// empty both when no check was needed and when one failed, so the two are told apart here.
function justdialResult({ website, emails, phone_numbers, verification }) {
  const fromSite = ({ source }) => source === 'website' || source === 'hunter'
  const needed = !website.has_website || ![...emails, ...phone_numbers].some(fromSite)
  return JUSTDIAL_RESULTS[verification?.justdial_status] ?? (needed ? 'failed' : 'not_needed')
}

// Only what the API returned. A missing value stays empty, and the pages say "Not found".
export function toBusiness(item) {
  const { website, google_business: google } = item
  const websiteUrl = toWebsite(website.url ?? '')
  return {
    id: item.business_id,
    live: true,
    name: item.business_name ?? 'Unnamed business',
    short: item.business_name ?? 'your',
    trade: item.business_category ?? '',
    industry: item.business_category ?? '',
    description: item.business_description ?? '',
    products: item.products_services ?? [],
    location: item.city ?? '',
    address: item.address ?? '',
    websiteUrl,
    website: websiteUrl ? new URL(websiteUrl).hostname.replace(/^www\./, '') : '',
    domainAge: website.domain_age_years,
    contacts: toContacts(item.emails),
    phones: toPhones([...item.phone_numbers, ...item.whatsapp_numbers]),
    contactPerson: item.contact_person,
    justdial: justdialResult(item),
    rating: google.rating,
    reviewCount: google.total_reviews,
    mapsUrl: toWebsite(google.google_maps_url ?? ''),
  }
}

export async function searchBusinesses({ category, keyword, location, max_results, only_new }) {
  const params = { business_name: `${category} ${keyword}`.trim(), location, max_results }
  const { results } = await getJson(only_new ? '/api/businesses/new' : '/api/businesses', params)
  return results.filter((item) => item.business_id).map(toBusiness)
}

// The API adds its own contact page paths, so it gets the site's root address.
export async function scrapeWebsite(websiteUrl) {
  const found = await getJson('/api/emails/scrape', { domain: new URL(websiteUrl).origin })
  return {
    contacts: toContacts(found.emails),
    phones: toPhones(found.phone_numbers),
    pages: [...new Set([...found.emails, ...found.phone_numbers].map((entry) => toWebsite(entry.source_url ?? '')).filter(Boolean))],
    reached: found.scrape_status === 'ok',
  }
}
