import { composeEmail, newWorkflow } from '../utils/crm.js'

// Fictional companies on reserved .example domains. The CRM header labels them "Sample data".
const COMMON_PAGES = ['/', '/about', '/products', '/services', '/industries', '/contact', '/enquiry']

const PROFILES = [
  {
    id: 'BIZ-000124', name: 'Apex Aluminium Works', short: 'Apex', trade: 'Aluminium', industry: 'Aluminium manufacturing', website: 'apex-aluminium.example', status: 'Analyzed',
    overview: 'Aluminium extrusion and fabrication business', products: 'Extruded sections and profiles', makes: 'Aluminium extruded sections and profiles', services: 'Cutting, machining, fabrication', offering: 'Extrusions, cutting, machining and fabrication', summary: 'Extrusions and fabrication', markets: 'Construction, automotive', focus: 'extrusion and fabrication', pitch: 'makes aluminium extrusions and offers fabrication',
    contacts: [['sales', 'Sales', '/contact', 'Unverified'], ['info', 'General', '/about', 'Catch-all'], ['purchase', 'Purchase', '/enquiry', 'Unverified'], ['mktg', 'Marketing', '/gallery', 'Invalid']],
  },
  {
    id: 'BIZ-000125', name: 'Deccan Precision Tools', short: 'Deccan', trade: 'Machine tools', industry: 'Machine tool manufacturing', website: 'deccan-tools.example', status: 'New', size: '11–50',
    overview: 'Precision tooling business', products: 'Cutting tools and fixtures', makes: 'Cutting tools and fixtures', services: 'Turning, milling, regrinding', offering: 'Tools, fixtures, turning and milling', summary: 'Tools and fixtures', markets: 'Automotive, general engineering', focus: 'turning and milling', pitch: 'makes cutting tools and offers machining',
    contacts: [['info', 'General', '/contact', 'Verified']],
  },
  {
    id: 'BIZ-000126', name: 'Sahyadri Polymers', short: 'Sahyadri', trade: 'Plastics', industry: 'Plastics manufacturing', website: 'sahyadri-poly.example', status: 'Contacted', size: '51–200',
    overview: 'Plastic moulding and compounding business', products: 'Moulded parts and compounds', makes: 'Moulded plastic parts and compounds', services: 'Moulding, compounding', offering: 'Moulded parts, compounds and moulding', summary: 'Moulding and compounding', markets: 'Packaging, appliances', focus: 'moulding and compounding', pitch: 'makes moulded parts and offers compounding',
    contacts: [['purchase', 'Purchase', '/contact', 'Verified']],
  },
  {
    id: 'BIZ-000127', name: 'Mula Valley Castings', short: 'Mula Valley', trade: 'Foundry', industry: 'Metal casting', website: 'mulacast.example', status: 'Replied',
    overview: 'Metal casting and finishing business', products: 'Iron castings', makes: 'Iron castings', services: 'Casting, finishing', offering: 'Castings and finishing', summary: 'Casting and finishing', markets: 'Pumps, agriculture', focus: 'casting and finishing', pitch: 'makes iron castings and offers finishing',
    contacts: [['contact', 'General', '/contact', 'Catch-all']],
  },
  {
    id: 'BIZ-000128', name: 'Pavana Electro Controls', short: 'Pavana', trade: 'Electricals', industry: 'Electrical equipment manufacturing', website: 'pavana-ec.example', status: 'New',
    overview: 'Control panel business', products: 'Control panels', makes: 'Electrical control panels', services: 'Panel building, wiring', offering: 'Control panels and wiring', summary: 'Panels and wiring', markets: 'Factories, buildings', focus: 'panel building and wiring', pitch: 'makes control panels and offers wiring',
    contacts: [],
  },
]

const page = (status) => (path) => ({ path, status })

const APEX_PAGES = [
  ...['/', '/about', '/products', '/services', '/contact'].map(page('Completed')),
  { path: '/gallery', status: 'Crawling' },
  { path: '/careers', status: 'Pending' },
  { path: '/brochure.pdf', status: 'Failed' },
  ...['/industries', '/enquiry', '/products/sections', '/products/profiles', '/services/cutting', '/services/machining'].map(page('Completed')),
  ...['/news', '/quality', '/privacy', '/terms'].map(page('Pending')),
]

export function createSampleStore(now = new Date()) {
  const daysAgo = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12).toISOString()

  const businesses = PROFILES.map(({ contacts, ...profile }) => {
    const isApex = profile.id === 'BIZ-000124'
    const business = {
      ...newWorkflow(), size: '', ...profile, sector: 'Manufacturing', type: 'Manufacturer', location: 'Pune', address: 'Pune, Maharashtra',
      contacts: contacts.map(([name, type, source, verification]) => ({ email: `${name}@${profile.website}`, type, source, verification })),
      discovered: isApex,
      crawl: isApex ? 'Crawling' : 'Not started',
      pages: isApex ? APEX_PAGES : COMMON_PAGES.map(page('Pending')),
      analyzed: isApex,
      history: isApex ? ['Website crawled and research saved', 'Draft created in AI Email Studio'] : [],
    }
    if (isApex) business.draft = { ...business.draft, to: business.contacts[0].email, ...composeEmail(business, business.draft) }
    return business
  })

  return {
    version: 1,
    selectedId: 'BIZ-000124',
    businesses,
    unsubscribed: [],
    sent: [
      { id: 's1', businessId: 'BIZ-000126', company: 'Sahyadri Polymers', to: 'purchase@sahyadri-poly.example', subject: 'Introducing Codigix', campaign: 'Introduction', at: daysAgo(2), delivery: 'Delivered', followUp: daysAgo(-3) },
      { id: 's2', businessId: 'BIZ-000127', company: 'Mula Valley Castings', to: 'contact@mulacast.example', subject: 'Meeting request', campaign: 'Meeting request', at: daysAgo(6), delivery: 'Replied' },
      { id: 's3', businessId: 'BIZ-000125', company: 'Deccan Precision Tools', to: 'info@deccan-tools.example', subject: 'Partnership idea', campaign: 'Partnership', at: daysAgo(8), delivery: 'Bounced' },
    ],
  }
}
