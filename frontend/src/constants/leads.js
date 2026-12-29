export const LEAD_STATUSES = [
  { value: 'New', color: 'bg-primary', stroke: 'stroke-primary' },
  { value: 'Contacted', color: 'bg-pink', stroke: 'stroke-pink' },
  { value: 'Qualified', color: 'bg-olive', stroke: 'stroke-olive' },
  { value: 'Converted', color: 'bg-ink', stroke: 'stroke-ink' },
  { value: 'Not interested', color: 'bg-slate-300', stroke: 'stroke-slate-300' },
]

// The values the API returns in domain_age.status.
export const DOMAIN_STATUSES = ['New (<1 yr)', 'Growing (1-3 yrs)', 'Established (3+ yrs)', 'Unknown', 'No website']

// The API only searches Google Places, so the other sources cannot be used yet.
export const SOURCES = [
  { name: 'Google Places', short: 'G', connected: true, color: 'bg-primary', about: 'Finds businesses, then adds emails, phones and domain age.' },
  { name: 'IndiaMART', short: 'IM', connected: false, color: 'bg-pink', about: 'Supplier and manufacturer listings. Needs a backend integration.' },
  { name: 'Justdial', short: 'JD', connected: false, color: 'bg-olive', about: 'Local service listings. Needs a backend integration.' },
]

export const CATEGORIES = ['Cafe', 'Restaurant', 'Hotel', 'Gym', 'Salon', 'Dentist', 'Clinic', 'School', 'Real estate agency', 'Interior designer', 'Manufacturer', 'Wholesaler', 'Software company', 'Travel agency']
