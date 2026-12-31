export const SEARCH_PATH = '/business-search'

// Every page about one business lives at /<page>/<businessId>. The order is the order of the workflow.
export const BUSINESS_PAGES = [
  { page: 'business-analysis', label: 'Business Analysis' },
  { page: 'email-discovery', label: 'Email Discovery' },
  { page: 'email-studio', label: 'Email Studio' },
  { page: 'email-review', label: 'Review & Send' },
  { page: 'email-tracking', label: 'Email Tracking' },
]

export const WEBSITE_OPTIONS = ['Has website', 'No website']
export const EMPTY_QUERY = { category: '', location: '', keyword: '', max_results: '10', only_new: false }

export const JUSTDIAL_LABELS = {
  matched: 'Matched',
  unsure: 'Possible match, check by hand',
  no_match: 'No matching listing',
  failed: 'Lookup failed',
  not_needed: 'Not needed',
}

export const DAILY_LIMIT = 20
export const FOLLOW_UP_DAYS = 5
export const DELIVERY_STATUSES = ['Sent', 'Delivered', 'Replied', 'Bounced']
export const LEAD_STAGES = ['New', 'Analyzed', 'Contacted', 'Replied']
export const PAGE_SIZES = [5, 10, 25]
