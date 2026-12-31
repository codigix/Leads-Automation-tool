import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchServices, serviceEmail, sourceUrls, unmatchedServices } from './analysis.js'

const business = (patch) => ({ name: 'Acme', short: 'Acme', trade: '', description: '', products: [], location: '', websiteUrl: 'https://acme.test/', mapsUrl: '', contacts: [], ...patch })
const levels = (patch) => Object.fromEntries(matchServices(business(patch)).map(({ name, level }) => [name, level]))

test('a service is suggested only with evidence, and its level follows the evidence', () => {
  assert.deepEqual(levels({}), {})
  assert.deepEqual(levels({ name: 'Bharat Manufacturing Company', trade: 'Suppliers' }), { 'Inventory Management': 'Medium', 'Manufacturing ERP': 'Low', 'Production Management': 'Low' })
  assert.equal(levels({ trade: 'Manufacturer', products: ['Fabricated parts'] })['Manufacturing ERP'], 'High')
  // Two Justdial texts are one source.
  assert.equal(levels({ description: 'Manufacturer', products: ['Fabricated parts'] })['Manufacturing ERP'], 'Medium')
  assert.deepEqual(levels({ websiteUrl: '' }), { 'Custom Web Application Development': 'Medium' })
  assert.equal(unmatchedServices(matchServices(business({ websiteUrl: '' }))).length, 10)
})

test('the email names the chosen services and leaves out what is unknown', () => {
  const b = business({ trade: 'Manufacturer' })
  const { subject, body } = serviceEmail(b, matchServices(b), 'Formal')
  assert.equal(subject, 'Manufacturing ERP for Acme')
  assert.match(body, /^Dear Acme team,[\s\S]*- Production Management: /)
  assert.doesNotMatch(body, /undefined|null| in on /)
})

test('source addresses are listed once', () => {
  assert.deepEqual(sourceUrls(business({ websiteRead: { pages: ['https://acme.test/contact'] }, contacts: [{ sourceUrl: 'https://acme.test/contact' }, { sourceUrl: '' }] })), ['https://acme.test/', 'https://acme.test/contact'])
})
