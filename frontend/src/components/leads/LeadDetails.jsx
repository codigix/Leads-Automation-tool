import { BookOpen, Bookmark, CalendarClock, Clock, Globe, Mail, MapPin, Phone, Star, Trash2 } from 'lucide-react'
import { useLeads } from '../../context/LeadsContext.jsx'
import { leadEmails, leadPhones } from '../../services/leads.js'
import Button from '../common/Button.jsx'
import Drawer from '../common/Drawer.jsx'
import Monogram from './Monogram.jsx'
import StatusSelect from './StatusSelect.jsx'

const link = 'block break-words underline-offset-4 hover:underline'

function Row({ icon: Icon, label, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-canvas">
      <dt className="flex items-center gap-2 self-start text-muted">
        <Icon size={15} aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0">{children || <span className="text-muted">Not available</span>}</dd>
    </div>
  )
}

function JustdialInfo({ error, listing, possible = [] }) {
  if (error) return <span className="text-muted">Lookup failed: {error}</span>
  if (listing) {
    return (
      <>
        <a href={listing.link} target="_blank" rel="noreferrer" className={`${link} underline`}>{listing.name}</a>
        {listing.website && <a href={listing.website} target="_blank" rel="noreferrer" className={link}>{listing.website}</a>}
        {listing.gst && <span className="block text-muted">GST {listing.gst}</span>}
      </>
    )
  }
  if (!possible.length) return <span className="text-muted">No listing found</span>
  return (
    <>
      <span className="text-muted">No sure match. Possible listings:</span>
      {possible.map((item) => (
        <a key={item.link} href={item.link} target="_blank" rel="noreferrer" className={`${link} underline`}>
          {item.name}{item.area && `, ${item.area}`}
        </a>
      ))}
    </>
  )
}

export default function LeadDetails({ lead, onClose }) {
  const { remove, save } = useLeads()
  const emails = leadEmails(lead)
  const phones = leadPhones(lead)

  function handleRemove() {
    if (window.confirm(`Remove ${lead.name} from your saved leads?`)) remove(lead.place_id)
  }

  return (
    <Drawer label={lead.name} className="w-120 bg-white text-ink" onClose={onClose}>
      <div className="border-b border-line bg-canvas p-6 pr-14">
        <div className="flex items-center gap-3">
          <Monogram name={lead.name} />
          <div>
            <h2 className="text-lg font-semibold">{lead.name}</h2>
            <p className="text-xs text-muted">{lead.primary_type}</p>
          </div>
        </div>
        <div className="mt-4">
          {lead.savedAt ? <StatusSelect lead={lead} /> : <Button icon={Bookmark} onClick={() => save([lead.place_id])}>Save lead</Button>}
        </div>
      </div>
      <dl className="p-4">
        <Row icon={Mail} label="Email">
          {emails.map((email) => <a key={email} href={`mailto:${email}`} className={link}>{email}</a>)}
          {lead.contacts.error && <span className="block text-muted">Hunter: {lead.contacts.error}</span>}
          {!emails.length && !lead.contacts.error && <span className="text-muted">None found</span>}
        </Row>
        <Row icon={Phone} label="Phone">
          {phones.length > 0 && phones.map((phone) => <a key={phone} href={`tel:${phone}`} className={link}>{phone}</a>)}
        </Row>
        <Row icon={Globe} label="Website">
          {lead.website && <a href={lead.website} target="_blank" rel="noreferrer" className={link}>{lead.website}</a>}
        </Row>
        <Row icon={CalendarClock} label="Domain age">
          {lead.domain_age.status}
          {lead.domain_age.registered_on && <span className="block text-muted">Registered {lead.domain_age.registered_on.slice(0, 10)}</span>}
        </Row>
        <Row icon={MapPin} label="Location">
          {lead.address}
          {lead.google_maps_url && (
            <a href={lead.google_maps_url} target="_blank" rel="noreferrer" className="block underline underline-offset-4">Open in Google Maps</a>
          )}
        </Row>
        {lead.justdial && <Row icon={BookOpen} label="Justdial"><JustdialInfo {...lead.justdial} /></Row>}
        <Row icon={Star} label="Rating">{lead.rating && `${lead.rating} from ${lead.user_rating_count} reviews`}</Row>
        <Row icon={Clock} label="Hours">
          {lead.opening_hours?.map((day) => <span key={day} className="block">{day}</span>)}
        </Row>
      </dl>
      {lead.savedAt && (
        <div className="px-6 pb-6">
          <Button variant="secondary" icon={Trash2} onClick={handleRemove}>Remove lead</Button>
        </div>
      )}
    </Drawer>
  )
}
