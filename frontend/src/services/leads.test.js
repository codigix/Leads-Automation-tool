import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leadEmails, leadPhones, searchLeads } from './leads.js'

const lead = {
  phone: '098765 43210',
  international_phone: '+91 98765 43210',
  contacts: { emails: [{ email: 'Info@acme.test' }, { email: null }], phone_numbers: [] },
  website_contacts: {
    emails: [{ value: 'info@acme.test' }, { value: 'sales@acme.test' }],
    phones: [{ value: '+919876543210' }, { value: '+912012345678' }],
  },
}

test('merges contacts from every source without duplicates', () => {
  assert.deepEqual(leadEmails(lead), ['info@acme.test', 'sales@acme.test'])
  assert.deepEqual(leadPhones(lead), ['+91 98765 43210', '+912012345678'])
})

test('picks the endpoint and reports API errors', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [] }))
  await searchLeads({ onlyNew: true, business_name: 'cafe', location: 'Pune', max_results: 5 })
  assert.equal(
    fetchMock.mock.calls[0].arguments[0],
    '/api/businesses/new?business_name=cafe&location=Pune&max_results=5',
  )

  fetchMock.mock.mockImplementation(async () => Response.json({ detail: 'key missing' }, { status: 500 }))
  await assert.rejects(searchLeads({}), /key missing/)
  fetchMock.mock.mockImplementation(async () => Response.json({ detail: [{ msg: 'bad number' }] }, { status: 422 }))
  await assert.rejects(searchLeads({}), /bad number/)
  fetchMock.mock.mockImplementation(async () => new Response('', { status: 500 }))
  await assert.rejects(searchLeads({}), /port 8000/)
})
