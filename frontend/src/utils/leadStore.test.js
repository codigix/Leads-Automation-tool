import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addSearch, dailyCounts, EMPTY_STORE, filterLeads, latestResults, parseStore, removeLead, savedLeads, saveLeads, setLeadStatus, weekChange } from './leadStore.js'

const result = (place_id, name, domainStatus = 'Unknown') => ({
  place_id,
  name,
  reviews: ['long'],
  domain_age: { status: domainStatus },
  contacts: { emails: [], phone_numbers: [] },
  website_contacts: { emails: [], phones: [] },
})
const search = { query: 'cafe', location: 'Pune' }

const ids = (leads) => leads.map((lead) => lead.place_id)

test('results are kept only when saved', () => {
  let store = addSearch(EMPTY_STORE, search, [result('1', 'Acme'), result('2', 'Beta')], 'day1')
  assert.deepEqual([ids(savedLeads(store)), ids(latestResults(store))], [[], ['1', '2']])
  store = saveLeads(store, ['1'], 'day2')
  assert.deepEqual(ids(savedLeads(store)), ['1'])
  store = addSearch(store, search, [result('3', 'Core')], 'day3')
  assert.deepEqual(ids(store.leads), ['1', '3'])
})

test('a saved business found again is a duplicate that keeps its status and dates', () => {
  let store = addSearch(EMPTY_STORE, search, [result('1', 'Acme'), result('1', 'Acme')], 'day1')
  store = saveLeads(store, ['1'], 'day1')
  store = setLeadStatus(store, '1', 'Converted', 'day2')
  store = addSearch(store, search, [result('1', 'Acme Ltd'), result('2', 'Beta')], 'day3')
  const { name, status, savedAt, statusAt } = savedLeads(store)[0]
  assert.deepEqual([name, status, savedAt, statusAt], ['Acme Ltd', 'Converted', 'day1', 'day2'])
  assert.deepEqual(store.searches.map((s) => s.addedIds), [['2'], ['1']])
  assert.equal('reviews' in store.leads[0], false)
})

test('setting a status saves, and removing unsaves or deletes', () => {
  let store = addSearch(EMPTY_STORE, search, [result('1', 'Acme')], 'day1')
  store = setLeadStatus(store, '1', 'Contacted', 'day2')
  assert.deepEqual(ids(savedLeads(store)), ['1'])
  const unsaved = removeLead(store, '1')
  assert.deepEqual([ids(savedLeads(unsaved)), latestResults(unsaved)[0].status], [[], 'New'])
  assert.deepEqual(removeLead(addSearch(store, search, [], 'day3'), '1').leads, [])
})

test('older data counts as saved only when its status was changed', () => {
  const leads = [{ place_id: '1', status: 'New' }, { place_id: '2', status: 'Contacted', statusAt: 'day1' }]
  assert.deepEqual(ids(savedLeads(parseStore(JSON.stringify({ leads, searches: [] })))), ['2'])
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
