import { Globe, LoaderCircle, Mail, MailSearch, Phone, SearchX } from 'lucide-react'
import { useState } from 'react'
import Alert from '../../components/common/Alert.jsx'
import Button from '../../components/common/Button.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Field } from '../../components/common/Field.jsx'
import Panel from '../../components/common/Panel.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import { scrapeContacts } from '../../services/leads.js'

function ContactList({ title, icon: Icon, scheme, items }) {
  return (
    <Panel title={`${title} (${items.length})`}>
      {items.length === 0 ? <p className="text-muted">None found on this website.</p> : (
        <ul className="divide-y divide-line">
          {items.map(({ value, source_url }) => (
            <li key={value} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <a href={`${scheme}:${value}`} className="font-medium break-words underline-offset-4 hover:underline">{value}</a>
                <a href={source_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-muted underline-offset-4 hover:underline">Found on {source_url}</a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Results({ found }) {
  if (!found) return <EmptyBox icon={MailSearch} title="Contacts will appear here">Enter a domain, then select Find Contacts.</EmptyBox>
  const { site, emails, phones, reached } = found
  if (!reached) return <EmptyBox icon={SearchX} title={`Could not open ${site}`}>Check the spelling. Some websites also block automatic visits.</EmptyBox>
  if (!emails.length && !phones.length) return <EmptyBox icon={SearchX} title={`No contacts found on ${site}`}>The home and contact pages do not list an email or phone number.</EmptyBox>
  return (
    <section aria-label={`Contacts for ${site}`} className="grid items-start gap-5 md:grid-cols-2">
      <ContactList title="Emails" icon={Mail} scheme="mailto" items={emails} />
      <ContactList title="Phone numbers" icon={Phone} scheme="tel" items={phones} />
    </section>
  )
}

const EmptyBox = (props) => <div role="status" className="rounded-xl border border-line bg-white shadow-xs"><EmptyState {...props} /></div>

export default function EmailFinderPage() {
  const [found, setFound] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const domain = new FormData(event.currentTarget).get('domain')
    setLoading(true)
    setError('')
    setFound(null)
    try {
      setFound(await scrapeContacts(domain))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PageHeader title="Find emails and phones" description="Enter a company's website domain to collect the contacts it publishes." />
      <form onSubmit={handleSubmit} className="grid items-end gap-4 rounded-xl border border-line bg-white p-5 shadow-xs sm:grid-cols-[1fr_auto]">
        <Field label="Website domain" icon={Globe} name="domain" placeholder="acme.com" autoCapitalize="none" spellCheck="false" required />
        <Button disabled={loading}>
          {loading ? <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" /> : <MailSearch size={16} aria-hidden="true" />}
          {loading ? 'Finding…' : 'Find Contacts'}
        </Button>
      </form>
      {error && <Alert>{error}</Alert>}
      {loading && <EmptyBox icon={MailSearch} title="Checking the website">Reading its home and contact pages. This can take a few seconds.</EmptyBox>}
      {!loading && !error && <Results found={found} />}
    </>
  )
}
