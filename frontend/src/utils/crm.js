import { DAILY_LIMIT, FOLLOW_UP_DAYS } from '../constants/crm.js'

export const patchBusiness = (store, id, patch) => ({
  ...store,
  businesses: store.businesses.map((b) => (b.id === id ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) } : b)),
})

export const withHistory = (business, entry) =>
  business.history.includes(entry) ? business.history : [...business.history, entry]

export function parseCrmStore(json) {
  try {
    const store = JSON.parse(json)
    if (store?.version === 1) return store
  } catch {
    // Unreadable data is treated as no data.
  }
  return null
}

// The state a business has before anyone works on it.
export const newWorkflow = () => ({
  status: 'New',
  discovered: true,
  analyzed: false,
  crawl: 'Not started',
  pages: [],
  history: [],
  draft: { to: '', from: 'you@codigix.example', purpose: 'ERP Software Proposal', tone: 'Professional', subject: '', body: '', status: 'Draft', approval: 'Pending' },
})

// The first entry with a key wins, so what is already known is kept.
const mergeBy = (key, current, found) => {
  const merged = new Map()
  for (const entry of [...current, ...found]) if (!merged.has(key(entry))) merged.set(key(entry), entry)
  return [...merged.values()]
}
const mergeContacts = (current = [], found) => mergeBy((contact) => contact.email, current, found)
const mergePhones = (current = [], found) => mergeBy((phone) => phone.number.replace(/\D/g, '').slice(-10), current, found)

const inUse = (b) => b.inLeads || b.websiteRead || b.draft.body || b.status !== 'New' || b.contacts.some((contact) => contact.manual)

// Found again, a business gets fresh facts and keeps its status, draft and contacts, so there is never a second record.
export function applySearch(store, query, found) {
  const known = new Map(store.businesses.map((b) => [b.id, b]))
  const results = [...new Map(found.map((b) => [b.id, b])).values()].map((b) => {
    const old = known.get(b.id)
    return { ...newWorkflow(), ...old, ...b, contacts: mergeContacts(old?.contacts, b.contacts), phones: mergePhones(old?.phones, b.phones) }
  })
  const resultIds = results.map((b) => b.id)
  // Earlier results nobody worked on are dropped, so the browser's storage does not fill up.
  const kept = store.businesses.filter((b) => !resultIds.includes(b.id) && (!b.live || b.id === store.selectedId || inUse(b)))
  return { ...store, query, resultIds, businesses: [...kept, ...results] }
}

export const addFound = (store, id, { contacts, phones, pages, reached }) =>
  patchBusiness(store, id, (b) => ({
    contacts: mergeContacts(b.contacts, contacts),
    phones: mergePhones(b.phones, phones),
    websiteRead: { reached, pages },
    history: reached ? withHistory(b, 'Website checked for contacts') : b.history,
  }))

export function refineResults(businesses, { text, status, website }) {
  const query = text.trim().toLowerCase()
  return businesses.filter(
    (b) =>
      [b.name, b.id, b.trade, b.website, b.contacts[0]?.email ?? ''].some((value) => value.toLowerCase().includes(query)) &&
      (!status || b.status === status) &&
      (!website || Boolean(b.website) === (website === 'Has website')),
  )
}

// What each source did in the latest search. `results` is undefined before the first one.
export function sourceSummary(results) {
  const waiting = { state: 'idle', text: '' }
  if (!results) return { google: waiting, justdial: waiting }
  const count = (...outcomes) => results.filter((b) => outcomes.includes(b.justdial)).length
  const checked = count('matched', 'unsure', 'no_match', 'failed')
  const failed = count('failed')
  const businesses = (n) => `${n} ${n === 1 ? 'business' : 'businesses'}`
  const google = { state: 'connected', text: `Found ${businesses(results.length)} in this search.` }
  if (!results.length || results.some((b) => !b.justdial)) return { google, justdial: waiting }
  if (!checked) return { google, justdial: { state: 'unused', text: 'Not needed in this search: every business had contacts from its website.' } }
  const text = `Checked ${businesses(checked)}, matched ${count('matched')}.${failed ? ` ${failed} ${failed === 1 ? 'lookup' : 'lookups'} failed.` : ''}`
  return { google, justdial: { state: failed === checked ? 'failed' : failed ? 'partial' : 'connected', text } }
}

// `online` is undefined while the services are being checked. A problem in the latest search is shown before "connected".
export function sourceStates(summary, online) {
  if (!online) return { google: 'checking', justdial: 'checking' }
  return {
    google: !online.api ? 'offline' : summary.google.state === 'idle' ? 'ready' : 'connected',
    justdial: !online.justdial ? 'offline' : ['partial', 'failed'].includes(summary.justdial.state) ? summary.justdial.state : 'connected',
  }
}

// A page number past the end, for example after filtering, falls back to the last page.
export function paginate(list, page, size) {
  const pages = Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(page, pages)
  const start = (current - 1) * size
  return { rows: list.slice(start, start + size), page: current, pages, from: list.length ? start + 1 : 0, to: Math.min(start + size, list.length) }
}

// --- Crawl ---

const setPages = (pages, from, to) => pages.map((page) => (page.status === from ? { ...page, status: to } : page))

export const countPages = (business, status) => business.pages.filter((page) => page.status === status).length

export function startCrawl(business) {
  const waiting = countPages(business, 'Pending') + countPages(business, 'Crawling') > 0
  return { crawl: 'Crawling', pages: waiting ? business.pages : business.pages.map((page) => ({ ...page, status: 'Pending' })) }
}

export const pauseCrawl = (business) => ({ crawl: 'Paused', pages: setPages(business.pages, 'Crawling', 'Pending') })

export const retryFailed = (business) => ({ crawl: 'Crawling', pages: setPages(business.pages, 'Failed', 'Pending') })

// Finishes the page in progress and starts the next one.
export function crawlTick(business) {
  if (business.crawl !== 'Crawling') return business
  const pages = setPages(business.pages, 'Crawling', 'Completed')
  const next = pages.findIndex((page) => page.status === 'Pending')
  if (next < 0) return { ...business, pages, crawl: 'Completed', history: withHistory(business, 'Website crawled and research saved') }
  pages[next] = { ...pages[next], status: 'Crawling' }
  return { ...business, pages }
}

// --- Research ---

// A fact is listed only once the page it came from has been crawled.
export function extractedFacts(b) {
  const done = new Set(b.pages.filter((page) => page.status === 'Completed').map((page) => page.path))
  return [
    ['About company', b.overview, '/about'],
    ['Products', b.products, '/products'],
    ['Services', b.services, '/services'],
    ['Industries served', b.markets, '/industries'],
    ['Contact information', 'Sales enquiry address and phone form', '/contact'],
    ['Business address', b.address, '/contact'],
    ['Key people', 'Not found on crawled pages', '—'],
    ['Contact pages', 'Contact and enquiry pages', '/enquiry'],
  ].filter(([, , source]) => (source === '—' ? done.size : done.has(source)))
}

export function analysisCards(b) {
  const fact = (title, text, source) => ({ title, text, note: `Source: ${source}`, isFact: true })
  const suggestion = (title, text, note) => ({ title, text, note, isFact: false })
  return [
    fact('Company overview', `${b.overview} based in ${b.location}.`, '/about'),
    fact('What they manufacture', `${b.makes}.`, '/products'),
    fact('Products & services', `${b.offering}.`, '/products, /services'),
    fact('Industries served', `${b.markets.replace(', ', ' and ')}.`, '/industries'),
    b.size
      ? fact('Estimated company size', `${b.size} employees.`, '/about')
      : suggestion('Estimated company size', 'Unknown. The website gives no employee count.', 'No estimate made'),
    fact('Business location', `${b.address}.`, '/contact'),
    suggestion('Potential requirements', `Order tracking and production planning across ${b.focus}.`, 'Inferred from services offered'),
    suggestion('Business challenges', 'No evidence found on the website, so none are listed.', 'Shown only with evidence'),
    suggestion('Service opportunities', 'Manufacturing ERP digitization.', 'Inferred from products'),
    suggestion('Service matching', 'ERP: production, inventory and dispatch modules.', 'Matched to your services'),
  ]
}

// For a real business: what the API returned, and nothing in place of what it did not.
export function liveCards(b) {
  const fact = (title, text, source) => ({ title, text: text || 'Not found in the available sources.', note: text ? `Source: ${source}` : '', label: text ? 'Extracted fact' : 'Not found' })
  const pending = (title) => ({ title, text: 'This needs the AI service, which is not connected yet.', note: '', label: 'Not available' })
  return [
    fact('Company overview', b.description || (b.trade && [b.trade, b.location].filter(Boolean).join(' in ')), b.description ? 'Justdial' : 'Google Places'),
    fact('What they manufacture', ''),
    fact('Products & services', b.products.join(', '), 'Justdial'),
    fact('Industries served', ''),
    fact('Estimated company size', ''),
    fact('Business location', b.address, 'Google Places'),
    ...['Potential requirements', 'Business challenges', 'Service opportunities', 'Service matching'].map(pending),
  ]
}

// --- Email studio. shortcut: fixed templates and text rules, replace with the AI API once it exists ---

export const PURPOSES = {
  'ERP Software Proposal': {
    subject: (b) => (b.focus ? `ERP for your ${b.focus} work` : `ERP software for ${b.short}`),
    offer: (b) => `We build ERP software that connects orders, production and inventory in one place. ${b.focus ? `For a business that handles both ${b.focus}, this` : 'This'} may help you follow each order from enquiry to dispatch.`,
  },
  Introduction: {
    subject: () => 'Introducing Codigix',
    offer: (b) => `Codigix builds business software${b.live ? '' : ' for manufacturers'}. I wanted to introduce ourselves in case ${b.focus ? `software for ${b.focus}` : 'this'} is something you are looking at.`,
  },
  'Meeting request': {
    subject: (b) => `A short call with ${b.short}`,
    offer: (b) => `I would like to learn how you manage ${b.focus ?? 'your orders'} today. We build business software and can show you what we do.`,
  },
  Partnership: {
    subject: (b) => `Partnership idea for ${b.short}`,
    offer: (b) => `We build business software. ${b.focus ? `Your knowledge of ${b.focus}` : 'Your experience in your field'} could make a partnership useful to both of us.`,
  },
}

export const TONES = {
  Professional: { greeting: 'Hello', closing: 'Kind regards' },
  Friendly: { greeting: 'Hi', closing: 'Best wishes' },
  Formal: { greeting: 'Dear', closing: 'Yours sincerely' },
}

export function composeEmail(b, { purpose, tone, body }) {
  const { greeting, closing } = TONES[tone]
  const place = b.location ? ` in ${b.location}` : ''
  const openings = b.live ? [
    `I came across ${b.name}${place} on Google and am writing with an idea.`,
    `I am writing to ${b.name}${place} because we may be able to help.`,
  ] : [
    `I was reading your website and saw that ${b.short} ${b.pitch} in ${b.location}.`,
    `Your website says that ${b.short} ${b.pitch} in ${b.location}, so I am writing with an idea.`,
  ]
  // Regenerating switches to the opening that is not in use.
  const opening = body?.includes(openings[0]) ? openings[1] : openings[0]
  return {
    subject: PURPOSES[purpose].subject(b),
    body: [
      `${greeting} ${b.short} team,`,
      opening,
      PURPOSES[purpose].offer(b),
      'Would a 20-minute call next week be useful? If this is not relevant, just reply and I will not follow up.',
      `${closing},\n[Your name]\nCodigix`,
    ].join('\n\n'),
  }
}

export const improveText = (body) =>
  body
    .replace(/\b(very|really|basically|actually) /gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(^|[.!?] |\n\n)([a-z])/g, (_, before, letter) => before + letter.toUpperCase())
    .trim()

// Keeps the first sentence of each paragraph; a greeting or signature has none and stays whole.
export const shortenText = (body) =>
  body.split(/\n{2,}/).map((part) => part.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? part).join('\n\n')

export function applyTone(body, tone) {
  const either = (key) => Object.values(TONES).map((t) => t[key]).join('|')
  return body
    .replace(new RegExp(`^(${either('greeting')})(?= )`), TONES[tone].greeting)
    .replace(new RegExp(`^(${either('closing')})(?=,$)`, 'm'), TONES[tone].closing)
}

export function personalizeText(body, b, sender) {
  const text = body.replace('[Your name]', sender)
  if (text.includes(b.short) && text.includes(b.location)) return text
  const [greeting, ...rest] = text.split('\n\n')
  return [greeting, `I am writing to ${b.name}${b.location && ` in ${b.location}`}${b.focus ? ` because your website mentions ${b.focus}` : ''}.`, ...rest].join('\n\n')
}

export function formatText(body, start, end, kind, url) {
  const text = body.slice(start, end)
  const changed = {
    bold: `**${text || 'bold text'}**`,
    italic: `*${text || 'italic text'}*`,
    list: (text || 'List item').replace(/^/gm, '- '),
    link: `[${text || 'link'}](${url})`,
  }[kind]
  return body.slice(0, start) + changed + body.slice(end)
}

// --- Contacts ---

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Contacts from the website appear after discovery; ones the user added always do.
export const knownContacts = (business) => business.contacts.filter((contact) => business.discovered || contact.manual)

export const hasContact = (business, email) => business.contacts.some((contact) => same(contact.email, email))

export const addContact = (store, id, { email, person, designation }) =>
  patchBusiness(store, id, (b) =>
    hasContact(b, email)
      ? {}
      : { contacts: [...b.contacts, { email: email.trim().toLowerCase(), person: person.trim(), designation: designation.trim(), type: 'Added', source: 'Added by you', verification: 'Unverified', manual: true }] },
  )

export const verifyContacts = (business) => ({
  contacts: business.contacts.map((contact) => (contact.verification === 'Unverified' ? { ...contact, verification: 'Verified' } : contact)),
})

// --- Review and send ---

// Any change to the draft cancels an earlier approval.
export const editDraft = (store, id, patch) =>
  patchBusiness(store, id, (b) => ({ draft: { ...b.draft, status: 'Draft', approval: 'Pending', ...patch } }))

export const usableContacts = (business) => knownContacts(business).filter((contact) => contact.verification !== 'Invalid')

// Gets a draft ready for the studio: a recipient (the given one, the one already chosen, or the first usable
// contact) and a first text. A draft that has both keeps its text and approval.
export function startDraft(store, id, email) {
  const b = store.businesses.find((business) => business.id === id)
  const to = email ?? (b.draft.to || usableContacts(b)[0]?.email || '')
  if (to === b.draft.to && b.draft.body) return store
  const withEntry = patchBusiness(store, id, { history: withHistory(b, 'Draft created in AI Email Studio') })
  return editDraft(withEntry, id, { to, ...(!b.draft.body && composeEmail(b, b.draft)) })
}

export function sendChecks(store, business, now = new Date()) {
  const { to, subject, body } = business.draft
  const verification = business.contacts.find((contact) => same(contact.email, to))?.verification
  const sentToday = store.sent.filter((mail) => new Date(mail.at).toDateString() === now.toDateString()).length
  const check = (key, ok, pass, fail) => ({ key, ok, label: ok ? pass : fail })
  return [
    ...(subject.trim() && body.trim() ? [] : [check('content', false, '', 'Subject or message is empty')]),
    verification === 'Catch-all'
      ? check('verified', true, 'Recipient domain accepts all mail (catch-all)')
      : check('verified', verification === 'Verified', 'Recipient verified', to ? 'Recipient not verified' : 'No recipient selected'),
    check('duplicate', !store.sent.some((mail) => same(mail.to, to)), 'Not previously sent (no duplicate)', 'Already sent to this recipient'),
    check('unsubscribed', !store.unsubscribed.some((email) => same(email, to)), 'Not unsubscribed', 'Recipient has unsubscribed'),
    check('limit', sentToday < DAILY_LIMIT, 'Within daily sending limit', `Daily limit of ${DAILY_LIMIT} emails reached`),
  ]
}

// shortcut: real businesses cannot be emailed until a mail service is connected, remove the `live` check then.
export const canSend = (store, business, now) =>
  !business.live && business.draft.approval === 'Approved' && sendChecks(store, business, now).every((check) => check.ok)

// shortcut: records the email in the sample store only, call the Gmail/SMTP backend here once it exists.
export function sendEmail(store, id, now = new Date()) {
  const business = store.businesses.find((b) => b.id === id)
  if (!canSend(store, business, now)) return store
  const { to, subject, purpose } = business.draft
  const followUp = new Date(now)
  followUp.setDate(followUp.getDate() + FOLLOW_UP_DAYS)
  const mail = { id: now.toISOString(), businessId: id, company: business.name, to, subject, campaign: purpose, at: now.toISOString(), delivery: 'Sent', followUp: followUp.toISOString() }
  return {
    ...patchBusiness(store, id, (b) => ({ status: 'Contacted', draft: { ...b.draft, status: 'Sent' } })),
    sent: [mail, ...store.sent],
  }
}

export function filterSent(sent, { days, campaign, company, status }, now = new Date()) {
  const since = now.getTime() - Number(days) * 86400000
  return sent.filter(
    (mail) =>
      (!days || new Date(mail.at).getTime() >= since) &&
      (!campaign || mail.campaign === campaign) &&
      (!company || mail.company === company) &&
      (!status || mail.delivery === status),
  )
}
