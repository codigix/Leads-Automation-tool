export const LEAD_STATUSES = [
  { value: 'New', color: 'bg-primary', stroke: 'stroke-primary' },
  { value: 'Contacted', color: 'bg-pink', stroke: 'stroke-pink' },
  { value: 'Qualified', color: 'bg-olive', stroke: 'stroke-olive' },
  { value: 'Converted', color: 'bg-ink', stroke: 'stroke-ink' },
  { value: 'Not interested', color: 'bg-slate-300', stroke: 'stroke-slate-300' },
]

// The values the API returns in domain_age.status.
export const DOMAIN_STATUSES = ['New (<1 yr)', 'Growing (1-3 yrs)', 'Established (3+ yrs)', 'Unknown', 'No website']

// Google Places finds the businesses; the API then looks some of them up on Justdial.
export const SOURCES = [
  { name: 'Google Places', short: 'G', color: 'bg-primary', about: 'Finds businesses, then adds emails, phones and domain age.', provided: (lead) => lead.source !== 'Imported' },
  { name: 'Justdial', short: 'JD', color: 'bg-pink-deep', about: 'Adds contacts to businesses with no website or no contact details.', provided: (lead) => Boolean(lead.justdial?.listing) },
]

export const CATEGORIES = ['Cafe', 'Restaurant', 'Hotel', 'Gym', 'Salon', 'Dentist', 'Clinic', 'School', 'Real estate agency', 'Interior designer', 'Manufacturer', 'Wholesaler', 'Software company', 'Travel agency']
