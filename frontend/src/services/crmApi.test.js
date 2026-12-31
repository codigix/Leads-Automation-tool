import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scrapeWebsite, searchBusinesses } from './crmApi.js'

const item = {
  business_id: 'ChIJ_1', business_name: 'Acme', business_category: null, business_description: null, products_services: null,
  address: '1 Road, Pune', city: 'Pune', phone_numbers: [{ number: '098%20', source: 'google_places' }, { number: '%20', source: 'website' }], whatsapp_numbers: [],
  emails: [{ email: 'Info@acme.test', source: 'website', source_url: 'https://acme.test/contact' }, { email: 'logo@2x.png', source: 'website' }],
  contact_person: null, website: { has_website: true, url: 'https://www.acme.test/home', domain_age_years: 2.1 }, google_business: { rating: 4.5, total_reviews: 9, google_maps_url: 'javascript:alert(1)' },
}

test('calls the endpoint for the chosen mode with only its own parameters', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [item, { ...item, business_id: null }] }))
  const query = { category: 'cafe', location: 'Pune', max_results: '5' }
  const [business, ...rest] = await searchBusinesses({ ...query, keyword: '', only_new: false })
  await searchBusinesses({ ...query, keyword: 'organic', only_new: true })
  assert.deepEqual(fetchMock.mock.calls.map((call) => call.arguments[0]), [
    '/api/businesses?business_name=cafe&location=Pune&max_results=5',
    '/api/businesses/new?business_name=cafe+organic&location=Pune&max_results=5',
  ])
  assert.equal(rest.length, 0)
  assert.deepEqual(business.phones, [{ number: '098', source: 'Google Places' }])
  assert.deepEqual([business.id, business.website, business.trade, business.products, business.mapsUrl], ['ChIJ_1', 'acme.test', '', [], null])
  assert.deepEqual(business.contacts.map((c) => [c.email, c.source, c.verification]), [['info@acme.test', 'Company website', 'Unverified']])
})

test('tells apart a Justdial match, a failed lookup and one that was not needed', async (t) => {
  const google = [{ number: '1', source: 'google_places' }]
  const bare = { ...item, emails: [], phone_numbers: google }
  const cases = [
    [item, null, 'not_needed'],
    [bare, null, 'failed'],
    [{ ...item, website: { has_website: false } }, null, 'failed'],
    [bare, 'confirmed_same_business', 'matched'],
    [bare, 'needs_manual_verification', 'unsure'],
    [bare, 'no_match', 'no_match'],
  ]
  for (const [business, justdial_status, expected] of cases) {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [{ ...business, verification: { justdial_status } }] }))
    assert.equal((await searchBusinesses({ category: 'a', keyword: '' }))[0].justdial, expected)
  }
})

test('reads the contacts found on a website', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ emails: item.emails, phone_numbers: [{ number: '1', source: 'website', source_url: 'https://acme.test/contact' }], scrape_status: 'ok' }))
  const found = await scrapeWebsite('https://www.acme.test/home')
  assert.equal(fetchMock.mock.calls[0].arguments[0], '/api/emails/scrape?domain=https%3A%2F%2Fwww.acme.test')
  assert.deepEqual([found.contacts.length, found.phones.length, found.pages, found.reached], [1, 1, ['https://acme.test/contact'], true])
})
