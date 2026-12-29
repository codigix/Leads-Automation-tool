import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addSearch, dailyCounts, EMPTY_STORE, filterLeads, parseStore, removeLead, setLeadStatus, weekChange } from './leadStore.js'

const result = (place_id, name, domainStatus = 'Unknown') => ({
  place_id,
  name,
  reviews: ['long'],
  domain_age: { status: domainStatus },
  contacts: { emails: [], phone_numbers: [] },
  website_contacts: { emails: [], phones: [] },
})
const search = { query: 'cafe', location: 'Pune' }

test('a repeated business is a duplicate that keeps its status and first date', () => {
  let store = addSearch(EMPTY_STORE, search, [result('1', 'Acme'), result('1', 'Acme')], 'day1')
  store = setLeadStatus(store, '1', 'Converted', 'day2')
  store = addSearch(store, search, [result('1', 'Acme Ltd'), result('2', 'Beta')], 'day3')
  assert.deepEqual(
    store.leads.map((l) => [l.name, l.status, l.foundAt, l.statusAt]),
    [['Acme Ltd', 'Converted', 'day1', 'day2'], ['Beta', 'New', 'day3', 'day3']],
  )
  assert.deepEqual(store.searches.map((s) => s.addedIds), [['2'], ['1']])
  assert.equal('reviews' in store.leads[0], false)
  assert.deepEqual(removeLead(store, '1').leads.map((l) => l.place_id), ['2'])
})

test('unreadable saved data falls back to an empty store', () => {
  for (const json of [null, '{broken', '[]', '{"leads":1}']) assert.equal(parseStore(json), EMPTY_STORE)
  assert.deepEqual(parseStore('{"leads":[],"searches":[]}'), EMPTY_STORE)
})

test('counts by calendar day across a month boundary', () => {
  const now = new Date(2026, 2, 1, 12)
  const dates = [new Date(2026, 2, 1, 0, 5), new Date(2026, 1, 28, 23, 55), new Date(2026, 1, 1)]
  assert.deepEqual(dailyCounts(dates, 3, now).map((d) => d.count), [0, 1, 1])
})

test('filters by text, lead status and domain status together', () => {
  const { leads } = addSearch(EMPTY_STORE, search, [result('1', 'Acme'), result('2', 'Beta', 'No website')], 'day1')
  const names = (filter) => filterLeads(leads, { text: '', status: '', domainStatus: '', ...filter }).map((l) => l.name)
  assert.deepEqual(names({ text: ' ACME ' }), ['Acme'])
  assert.deepEqual(names({ domainStatus: 'No website' }), ['Beta'])
  assert.deepEqual(names({ status: 'Converted' }), [])
})

test('compares the last 7 days with the 7 before', () => {
  const days = (previous, recent) => [...Array(7).fill({ count: previous }), ...Array(7).fill({ count: recent })]
  assert.deepEqual(weekChange(days(2, 1)), { recent: 7, percent: -50 })
  assert.deepEqual(weekChange(days(0, 1)), { recent: 7, percent: null })
})
