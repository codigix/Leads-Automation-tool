import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DAILY_LIMIT, EMPTY_QUERY } from '../constants/crm.js'
import { createSampleStore } from '../constants/crmSample.js'
import * as crm from './crm.js'

const now = new Date(2026, 11, 30, 10)
const APEX = 'BIZ-000124'
const get = (store, id = APEX) => store.businesses.find((b) => b.id === id)
const ready = () => {
  const store = crm.patchBusiness(createSampleStore(now), APEX, (b) => ({ contacts: b.contacts.map((c) => ({ ...c, verification: 'Verified' })) }))
  return crm.patchBusiness(store, APEX, (b) => ({ draft: { ...b.draft, approval: 'Approved' } }))
}

test('an email is sent once, and only when approved', () => {
  const store = ready()
  const pending = crm.editDraft(store, APEX, { subject: 'Changed' })
  assert.equal(get(pending).draft.approval, 'Pending')
  assert.equal(crm.sendEmail(pending, APEX, now), pending)

  const sent = crm.sendEmail(store, APEX, now)
  assert.equal(sent.sent.length, store.sent.length + 1)
  assert.equal(get(sent).status, 'Contacted')
  assert.equal(crm.sendEmail(sent, APEX, now), sent)
})

test('unverified, unsubscribed, empty and over-limit emails are blocked', () => {
  const store = ready()
  const failed = (s) => crm.sendChecks(s, get(s), now).filter((c) => !c.ok).map((c) => c.key)
  assert.deepEqual(failed(store), [])
  assert.deepEqual(failed(createSampleStore(now)), ['verified'])
  assert.deepEqual(failed({ ...store, unsubscribed: ['SALES@apex-aluminium.example'] }), ['unsubscribed'])
  assert.deepEqual(failed(crm.editDraft(store, APEX, { body: ' ' })), ['content'])
  const full = Array.from({ length: DAILY_LIMIT }, () => ({ to: 'x@y.example', at: now.toISOString() }))
  assert.deepEqual(failed({ ...store, sent: full }), ['limit'])
})

test('a crawl runs to the end, pauses, and retries failed pages', () => {
  let b = get(createSampleStore(now))
  assert.deepEqual([b.pages.length, crm.countPages(b, 'Completed')], [18, 11])
  const paused = { ...b, ...crm.pauseCrawl(b) }
  assert.equal(crm.crawlTick(paused), paused)
  const finish = () => { while (b.crawl === 'Crawling') b = crm.crawlTick(b) }
  finish()
  assert.deepEqual([b.crawl, crm.countPages(b, 'Completed'), crm.countPages(b, 'Failed')], ['Completed', 17, 1])
  b = { ...b, ...crm.retryFailed(b) }
  finish()
  assert.equal(crm.countPages(b, 'Completed'), 18)
  assert.equal(crm.countPages({ ...b, ...crm.startCrawl(b) }, 'Pending'), 18)
})

test('facts appear only for crawled pages', () => {
  const store = createSampleStore(now)
  assert.equal(crm.extractedFacts(get(store)).length, 8)
  assert.equal(crm.extractedFacts(get(store, 'BIZ-000125')).length, 0)
})

test('tracking filters narrow the list', () => {
  const { sent } = createSampleStore(now)
  assert.equal(crm.filterSent(sent, { days: '7' }, now).length, 2)
  assert.equal(crm.filterSent(sent, { days: '', status: 'Bounced' }, now).length, 1)
})

const real = (id, extra) => ({ id, live: true, name: `Shop ${id}`, short: `Shop ${id}`, trade: 'Cafe', description: '', products: [], location: 'Pune', address: 'Pune', website: '', contacts: [], phones: [], ...extra })

test('a repeated search refreshes a business without losing work or adding a second record', () => {
  let store = crm.applySearch(createSampleStore(now), EMPTY_QUERY, [real('a'), real('a', { phones: [{ number: '+912024450355' }, { number: '02024450355' }] }), real('b'), real('c')])
  assert.equal(get(store, 'a').phones.length, 1)
  assert.deepEqual([store.resultIds, store.businesses.length], [['a', 'b', 'c'], 8])
  store = crm.addContact(store, 'a', { email: 'x@a.test', person: '', designation: '' })
  store = crm.patchBusiness(store, 'b', { inLeads: true })
  store = crm.applySearch(store, EMPTY_QUERY, [real('a', { name: 'Renamed', contacts: [{ email: 'x@a.test' }, { email: 'y@a.test' }] })])
  assert.deepEqual([get(store, 'a').name, get(store, 'a').contacts.map((c) => [c.email, c.manual])], ['Renamed', [['x@a.test', true], ['y@a.test', undefined]]])
  assert.deepEqual([Boolean(get(store, 'b')), Boolean(get(store, 'c'))], [true, false])
})

test('the source cards report what each source did', () => {
  const states = (...outcomes) => crm.sourceSummary(outcomes.map((justdial) => ({ justdial }))).justdial.state
  assert.equal(crm.sourceSummary(undefined).google.state, 'idle')
  assert.deepEqual([states('not_needed'), states('matched', 'no_match'), states('matched', 'failed'), states('failed', 'not_needed'), states(undefined), states()], ['unused', 'connected', 'partial', 'failed', 'idle', 'idle'])
  assert.match(crm.sourceSummary([{ justdial: 'matched' }, { justdial: 'failed' }]).justdial.text, /Checked 2 businesses, matched 1\. 1 lookup failed/)
})

test('a source is shown as connected only when its service answers', () => {
  const idle = crm.sourceSummary(undefined)
  const failed = crm.sourceSummary([{ justdial: 'failed' }])
  assert.deepEqual(crm.sourceStates(idle, undefined), { google: 'checking', justdial: 'checking' })
  assert.deepEqual(crm.sourceStates(idle, { api: true, justdial: true }), { google: 'ready', justdial: 'connected' })
  assert.deepEqual(crm.sourceStates(failed, { api: true, justdial: true }), { google: 'connected', justdial: 'failed' })
  assert.deepEqual(crm.sourceStates(failed, { api: false, justdial: false }), { google: 'offline', justdial: 'offline' })
})

test('nothing is invented for, or sent to, a real business', () => {
  let store = crm.applySearch(createSampleStore(now), EMPTY_QUERY, [real('a', { contacts: [{ email: 'x@a.test', verification: 'Verified' }] })])
  const labels = crm.liveCards(get(store, 'a')).map((card) => card.label)
  assert.deepEqual([labels.length, labels.filter((l) => l === 'Extracted fact').length, labels.includes('AI suggestion')], [10, 2, false])
  for (const purpose of Object.keys(crm.PURPOSES)) {
    const { subject, body } = crm.composeEmail(get(store, 'a'), { purpose, tone: 'Formal' })
    assert.doesNotMatch(subject + body, /undefined|manufactur|your website/i)
  }
  assert.doesNotMatch(crm.personalizeText('Hello,\n\nHi.', get(store, 'a'), 'Asha'), /undefined|website/)
  store = crm.editDraft(store, 'a', { to: 'x@a.test', subject: 'S', body: 'B', approval: 'Approved' })
  assert.ok(crm.sendChecks(store, get(store, 'a'), now).every((check) => check.ok))
  assert.equal(crm.sendEmail(store, 'a', now), store)
})

test('starting a draft picks a usable contact of that company and keeps existing work', () => {
  let store = crm.applySearch(createSampleStore(now), EMPTY_QUERY, [real('a', { contacts: [{ email: 'bad@a.test', verification: 'Invalid' }, { email: 'x@a.test', verification: 'Unverified' }] }), real('b')])
  store = crm.startDraft(crm.startDraft(store, 'a'), 'b')
  assert.equal(get(store, 'a').draft.to, 'x@a.test')
  assert.ok(get(store, 'a').draft.body.includes(get(store, 'a').name))
  assert.equal(get(store, 'b').draft.to, '')
  store = crm.editDraft(store, 'a', { body: 'Mine', approval: 'Approved' })
  assert.equal(crm.startDraft(store, 'a'), store)
  store = crm.startDraft(store, 'a', 'other@a.test')
  assert.deepEqual([get(store, 'a').draft.to, get(store, 'a').draft.body, get(store, 'a').draft.approval], ['other@a.test', 'Mine', 'Pending'])
})

test('the text tools change only what they name', () => {
  const b = get(createSampleStore(now))
  const { body } = b.draft
  assert.notEqual(crm.composeEmail(b, b.draft).body, body)
  assert.equal(crm.improveText(body), body)
  assert.equal(crm.improveText('this  is very good . yes'), 'This is good. Yes')
  assert.ok(crm.shortenText(body).endsWith('Kind regards,\n[Your name]\nCodigix'))
  assert.ok(crm.shortenText(body).length < body.length)
  assert.equal(crm.applyTone(crm.applyTone(body, 'Formal'), 'Professional'), body)
  assert.match(crm.personalizeText('Hello,\n\nHi.', b, 'Asha'), /Apex Aluminium Works in Pune/)
  assert.equal(crm.formatText('a b c', 2, 3, 'bold'), 'a **b** c')
  assert.equal(crm.formatText('a\nb', 0, 3, 'list'), '- a\n- b')
})

test('unreadable or older saved data is ignored', () => {
  for (const json of [null, '{', '{}', '[]']) assert.equal(crm.parseCrmStore(json), null)
})

test('results can be refined and split into pages', () => {
  const { businesses } = createSampleStore(now)
  const refine = (filters) => crm.refineResults(businesses, { text: '', status: '', ...filters }).length
  assert.deepEqual([refine({}), refine({ text: 'POLY' }), refine({ website: 'No website' }), refine({ status: 'New' })], [5, 1, 0, 2])
  const list = [1, 2, 3, 4, 5, 6, 7]
  assert.deepEqual(crm.paginate(list, 2, 5), { rows: [6, 7], page: 2, pages: 2, from: 6, to: 7 })
  assert.equal(crm.paginate(list, 9, 5).page, 2)
  assert.deepEqual(crm.paginate([], 1, 5), { rows: [], page: 1, pages: 1, from: 0, to: 0 })
})

test('an added contact is kept once and does not add a business', () => {
  const store = createSampleStore(now)
  const contact = { email: ' Works@pavana-ec.example', person: 'A Person', designation: 'Buyer' }
  const added = crm.addContact(crm.addContact(store, 'BIZ-000128', contact), 'BIZ-000128', { ...contact, email: 'works@PAVANA-ec.example' })
  assert.deepEqual(crm.knownContacts(get(added, 'BIZ-000128')).map((c) => [c.email, c.verification]), [['works@pavana-ec.example', 'Unverified']])
  assert.equal(added.businesses.length, 5)
  assert.equal(crm.knownContacts(get(store, 'BIZ-000125')).length, 0)
})
