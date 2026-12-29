import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeJustdial } from './justdial.js'

const candidate = (name, city, pincode, extra = {}) => ({
  name,
  link: `https://jd.test/${pincode}`,
  address: { area: 'Area', city, pincode },
  contact: { emails: ['hi@acme.test'], whatsapp: '9876543210', phone: '07947100000', landline: null },
  ...extra,
})
const lead = (results, name = 'Acme Foods') => ({ name, address: '1 MG Road, Pune, Maharashtra 411001, India', justdial: { results, error: null } })
const listingLink = (...args) => summarizeJustdial(lead(...args)).listing?.link

test('uses the listing whose name and place match', () => {
  const summary = summarizeJustdial(lead([candidate('Acme Foods', 'Chennai', '600085'), candidate('ACME Foods Pvt. Ltd.', 'Pune', '411001')]))
  assert.equal(summary.listing.link, 'https://jd.test/411001')
  assert.deepEqual(summary.listing.phones, ['+919876543210', '+917947100000'])
  assert.deepEqual(summary.possible, [])
  assert.ok(listingLink([candidate('Açme Foods', 'Pune', '411002')]))
  assert.ok(listingLink([candidate('Acme Foods', 'Pune', '411001')], 'Acme Foods - Home Delivery Pune'))
})

test('never uses contacts from an uncertain match', () => {
  assert.equal(listingLink([candidate('Other Traders', 'Pune', '411001')]), undefined)
  assert.equal(listingLink([candidate('Acme Foods', 'Chennai', '600085')]), undefined)
  assert.equal(listingLink([candidate('Foods', 'Pune', '411001')]), undefined)
  assert.equal(listingLink([candidate('Acme Foods', 'Pune', '411002'), candidate('Acme Foods', 'Pune', '411003')]), undefined)
  assert.equal(listingLink([candidate('Acme Foods', 'Pune', '411001', { is_closed_down: true })]), undefined)
  assert.equal(summarizeJustdial(lead([candidate('Other Traders', 'Pune', '411001')])).possible[0].name, 'Other Traders')
})

test('keeps errors, and stays null when no lookup was made', () => {
  assert.equal(summarizeJustdial({ name: 'Acme', justdial: null }), null)
  assert.equal(summarizeJustdial({ name: 'Acme', justdial: { results: [], error: 'down' } }).error, 'down')
})
