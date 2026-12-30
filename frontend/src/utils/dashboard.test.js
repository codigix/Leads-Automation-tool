import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conversionFunnel, foundDates, monthlyCounts, ratingBands, recentActivity, topTypes } from './dashboard.js'

test('a business counts once, on the day it was first found', () => {
  const searches = [{ at: 'day3', ids: ['1', '2'] }, { at: 'day1', ids: ['1'] }]
  const leads = [{ place_id: '1', savedAt: 'day2' }, { place_id: '9', savedAt: 'day0' }]
  assert.deepEqual(foundDates(searches, leads).sort(), ['day0', 'day1', 'day3'])
})

test('counts by month across a year boundary', () => {
  const dates = [new Date(2026, 0, 1), new Date(2025, 11, 31, 23), new Date(2025, 0, 5)]
  assert.deepEqual(monthlyCounts(dates, 3, new Date(2026, 0, 31)).map((m) => m.count), [0, 1, 1])
})

test('later stages count towards earlier ones, and a refusal counts for none', () => {
  const leads = ['New', 'Contacted', 'Converted', 'Not interested'].map((status) => ({ status }))
  assert.deepEqual(conversionFunnel(leads).map((s) => s.count), [4, 2, 1, 1])
})

test('every lead falls in one rating band and one type', () => {
  const leads = [null, 2.9, 3, 3.9, 4, 4.4, 4.5, 5].map((rating, i) => ({ rating, primary_type: `T${i}` }))
  assert.deepEqual(ratingBands(leads).map((b) => b.count), [1, 1, 2, 2, 2])
  assert.deepEqual(topTypes([...leads, { primary_type: 'T7' }], 1), [{ label: 'T7', count: 2 }, { label: 'All other types', count: 7 }])
})

test('activity is newest first and groups leads changed together', () => {
  const searches = [{ at: '1', query: 'cafe', location: 'Pune', ids: ['a', 'b'], contactCount: 1 }]
  const leads = [
    { name: 'A', status: 'Converted', savedAt: '2', statusAt: '4' },
    { name: 'B', status: 'Contacted', savedAt: '2', statusAt: '3' },
  ]
  assert.deepEqual(recentActivity(searches, leads, 9).map((e) => `${e.title}: ${e.detail}`), [
    'Converted 1 lead: A',
    'Moved 1 lead to Contacted: B',
    'Saved 2 leads: A and 1 more',
    'Collected contacts for 1 business: cafe in Pune',
    'Found 2 businesses: cafe in Pune',
  ])
})
