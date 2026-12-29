const LEGAL_SUFFIXES = /\b(private limited|pvt ltd|limited|ltd|llp|inc|pvt)\b/g

const normalize = (text) =>
  (text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(LEGAL_SUFFIXES, ' ')
    .replace(/ +/g, ' ')
    .trim()

function namesOverlap(a, b) {
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  return short.includes(' ') && ` ${long} `.includes(` ${short} `)
}

// Justdial returns loosely related businesses too, so contacts are only trusted when name and place agree.
function findListing(lead, candidates) {
  const name = normalize(lead.name)
  const address = ` ${normalize(lead.address)} `
  const open = candidates.filter((c) => name && normalize(c.name) && !c.is_closed_down)
  const sameName = open.filter((c) => normalize(c.name) === name)
  const samePincode = (c) => c.address?.pincode && address.includes(` ${c.address.pincode} `)
  const sameCity = (c) => normalize(c.address?.city) && address.includes(` ${normalize(c.address.city)} `)

  const exact = sameName.find(samePincode) ?? open.find((c) => samePincode(c) && namesOverlap(normalize(c.name), name))
  if (exact) return exact
  // Several branches in one city cannot be told apart without a pincode.
  const inCity = sameName.filter(sameCity)
  return inCity.length === 1 ? inCity[0] : undefined
}

// Justdial prints Indian numbers as 0XXXXXXXXXX or XXXXXXXXXX; Google uses +91.
function toPhones(value) {
  return (value ?? '')
    .split(/[,|/]/)
    .map((part) => part.replace(/\D/g, '').replace(/^(0|91(?=\d{10}$))/, ''))
    .filter(Boolean)
    .map((digits) => (digits.length === 10 ? `+91${digits}` : digits))
}

// Reduces the API's `justdial` field to what the app shows. It is null when no lookup was needed.
export function summarizeJustdial(lead) {
  if (!lead.justdial) return null
  const { results = [], error } = lead.justdial
  const listing = findListing(lead, results)
  const contact = listing?.contact ?? {}
  return {
    error: error ?? null,
    listing: listing && {
      name: listing.name,
      link: listing.link,
      emails: contact.emails ?? [],
      phones: [contact.mobile, contact.whatsapp, contact.landline, contact.phone].flatMap(toPhones),
      website: contact.website,
      gst: listing.business?.gst_number,
    },
    possible: listing ? [] : results.slice(0, 3).map(({ name, link, address }) => ({ name, link, area: address?.area })),
  }
}
