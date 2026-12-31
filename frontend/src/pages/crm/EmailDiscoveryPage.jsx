import { useState } from 'react'
import CompanyCard from '../../components/crm/CompanyCard.jsx'
import PageHeader from '../../components/crm/PageHeader.jsx'
import { Badge, Card, CrmButton, Input, Table } from '../../components/crm/ui.jsx'
import { useCrm } from '../../context/CrmContext.jsx'
import { addContact, hasContact, knownContacts, patchBusiness, usableContacts, verifyContacts } from '../../utils/crm.js'

function AddContactForm({ onClose }) {
  const { business: b, setStore, notify } = useCrm()
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const contact = Object.fromEntries(new FormData(event.currentTarget))
    if (hasContact(b, contact.email)) return setError('This address is already a contact of this company.')
    setStore((s) => addContact(s, b.id, contact))
    notify('Contact added. Verify it before sending.')
    onClose()
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Add contact" className="border-t border-line bg-canvas p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Business email" name="email" type="email" required autoFocus placeholder="name@company.example" />
        <Input label="Contact person (optional)" name="person" />
        <Input label="Designation (optional)" name="designation" />
      </div>
      {error && <p role="alert" className="mt-2 font-semibold text-red-800">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-xs text-muted">Add only contact details the business has made public.</p>
        <div className="flex gap-2.5"><CrmButton onClick={onClose}>Cancel</CrmButton><CrmButton type="submit" variant="navy">Save contact</CrmButton></div>
      </div>
    </form>
  )
}

function Discovery() {
  const { business: b, setStore, busy, run, readWebsites, sendToEmail } = useCrm()
  const [picked, setPicked] = useState(b.draft.to)
  const [adding, setAdding] = useState(false)
  const contacts = knownContacts(b)
  const usable = usableContacts(b)
  const recipient = usable.find((c) => c.email === picked) ?? usable[0]
  const unverified = contacts.filter((c) => c.verification === 'Unverified').length

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div><h2 className="text-base">Discovered Email Addresses</h2><p className="text-xs text-muted">Only publicly listed business addresses are collected.</p></div>
        <div className="flex flex-wrap gap-2.5">
          <CrmButton aria-expanded={adding} onClick={() => setAdding(!adding)}>Add Contact</CrmButton>
          <CrmButton disabled={b.live || !unverified || Boolean(busy)} title={b.live ? 'No email verification service is connected yet' : undefined} busyLabel={busy === 'verify' && 'Verifying…'} onClick={() => run('verify', (s) => patchBusiness(s, b.id, verifyContacts), 'Sample check finished. No real mailbox was contacted.')}>Verify Email</CrmButton>
          <CrmButton variant="primary" disabled={(b.live && !b.websiteUrl) || Boolean(busy)} busyLabel={busy === 'discover' && 'Discovering…'} onClick={() => b.live ? readWebsites('discover', [b]) : run('discover', (s) => patchBusiness(s, b.id, { discovered: true }), 'Email discovery finished on the sample data')}>Discover Emails</CrmButton>
        </div>
      </div>
      {adding && <AddContactForm onClose={() => setAdding(false)} />}
      <Table label="Discovered email addresses" className="min-w-[960px]" headers={[<span className="sr-only">Recipient</span>, 'Email address', 'Contact person', 'Designation', 'Type', 'Verification status', 'Email source']}>
        {contacts.map((c) => (
          <tr key={c.email} className={c === recipient ? 'bg-orange-50/40' : ''}>
            <td><input type="radio" name="recipient" aria-label={`Write to ${c.email}`} checked={c === recipient} disabled={c.verification === 'Invalid'} onChange={() => setPicked(c.email)} className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed" /></td>
            <td className="font-semibold">{c.email}</td>
            <td className={c.person ? '' : 'text-muted'}>{c.person || 'Not listed'}</td>
            <td className={c.designation ? '' : 'text-muted'}>{c.designation || 'Not listed'}</td>
            <td><Badge>{c.type}</Badge></td>
            <td><Badge>{c.verification}</Badge></td>
            <td>{c.sourceUrl ? <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">{c.source}</a> : c.source}</td>
          </tr>
        ))}
      </Table>
      {!contacts.length && <p className="px-4 py-8 text-center text-muted">{b.discovered ? 'No public email address was found on this website. You can add one yourself.' : 'No contacts yet. Press Discover Emails.'}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3.5">
        {b.live && <p className="w-full text-xs text-muted">Email verification is not connected yet, so real addresses stay “Unverified”.</p>}
        <p className="min-w-0 break-words text-muted">{recipient ? <>Writing to <strong className="font-semibold text-ink">{recipient.email}</strong></> : 'Choose a contact to continue.'}</p>
        <CrmButton variant="navy" disabled={!recipient || Boolean(busy)} onClick={() => sendToEmail(b.id, recipient.email)}>Continue to Email Studio →</CrmButton>
      </div>
    </Card>
  )
}

export default function EmailDiscoveryPage() {
  const { businessId } = useCrm()
  return (
    <>
      <PageHeader page="email-discovery" description="Find, check and choose the address to write to." />
      <CompanyCard />
      <Discovery key={businessId} />
    </>
  )
}
