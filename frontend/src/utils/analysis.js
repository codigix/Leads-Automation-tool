import { TONES } from './crm.js'

// Codigix services with the words in a company's public listing that point to each one.
const SERVICES = [
  { name: 'Aluminium ERP', words: /\balumini?um\b/i, offer: 'Track aluminium jobs, sections and stock from order to dispatch.' },
  { name: 'Manufacturing ERP', words: /\b(manufactur\w*|fabricat\w*|factory|foundry|industries)\b/i, offer: 'Connect orders, production and stock in one place.' },
  { name: 'Production Management', words: /\b(manufactur\w*|fabricat\w*|factory|foundry|machin\w*)\b/i, offer: 'Plan jobs and follow each one across the shop floor.' },
  { name: 'Inventory Management', words: /\b(suppliers?|wholesale\w*|distribut\w*|traders?|warehouse|stores?|shop|retail\w*)\b/i, offer: 'See stock, purchases and reorder levels in one place.' },
  { name: 'Logistics Management System', words: /\b(logistics?|transport\w*|courier|freight|cargo|packers|movers)\b/i, offer: 'Manage vehicles, trips and deliveries together.' },
  { name: 'HRM Software', words: /\b(staffing|recruit\w*|manpower|security (service|guard)s?|hospital)\b/i, offer: 'Handle staff records, shifts, attendance and leave.' },
  { name: 'CRM Development', words: /\b(real estate|travel|insurance|consult\w*|agency|institute|school|clinic|gym|salon)\b/i, offer: 'Keep enquiries, follow-ups and customers in one list.' },
  { name: 'Custom Web Application Development', needsNoWebsite: true, offer: 'Give customers a place online to see the business and send enquiries.' },
  { name: 'Custom ERP Development' },
  { name: 'AI Automation' },
  { name: 'API Integration' },
]
const LEVELS = ['High', 'Medium', 'Low']

// shortcut: matches words in the public listing only, replace with the AI service once the backend can read whole websites.
// High needs two separate sources, Medium the company's category or description, Low only its name.
export function matchServices(b) {
  const texts = [
    { label: 'Google category', source: 'Google Places', text: b.trade },
    { label: 'Business description', source: 'Justdial', text: b.description },
    { label: 'Listed products', source: 'Justdial', text: b.products.join(', ') },
    { label: 'Company name', text: b.name },
  ]
  const matches = SERVICES.flatMap(({ name, offer, words, needsNoWebsite }) => {
    if (needsNoWebsite) return b.websiteUrl ? [] : [{ name, offer, level: 'Medium', reason: 'No website is listed for this company', evidence: ['Google Places lists no website'] }]
    const found = words ? texts.filter(({ text }) => words.test(text)) : []
    if (!found.length) return []
    const sources = new Set(found.map(({ source }) => source).filter(Boolean)).size
    return [{
      name,
      offer,
      level: LEVELS[2 - Math.min(sources, 2)],
      reason: `${found[0].label} mentions “${found[0].text.match(words)[0]}”`,
      evidence: found.map(({ label, text }) => `${label}: “${text}”`),
    }]
  })
  return matches.sort((x, y) => LEVELS.indexOf(x.level) - LEVELS.indexOf(y.level))
}

export const unmatchedServices = (matches) => SERVICES.map(({ name }) => name).filter((name) => !matches.some((match) => match.name === name))

export function serviceEmail(b, services, tone) {
  const { greeting, closing } = TONES[tone]
  return {
    subject: `${services[0].name} for ${b.short}`,
    body: [
      `${greeting} ${b.short} team,`,
      `I came across ${b.name}${b.location && ` in ${b.location}`} on Google${b.trade && `, listed under “${b.trade}”`}.`,
      `Codigix builds business software. From your public listing, ${services.length > 1 ? 'these may' : 'this may'} be useful to you:`,
      services.map(({ name, offer }) => `- ${name}: ${offer}`).join('\n'),
      'Would a 20-minute call next week be useful? If this is not relevant, just reply and I will not follow up.',
      `${closing},\n[Your name]\nCodigix`,
    ].join('\n\n'),
  }
}

// Every address the information about a business came from, each once.
export const sourceUrls = (b) => [...new Set([b.websiteUrl, ...(b.websiteRead?.pages ?? []), ...b.contacts.map((contact) => contact.sourceUrl), b.mapsUrl].filter(Boolean))]

export const countOf = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
