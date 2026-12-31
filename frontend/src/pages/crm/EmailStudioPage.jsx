import { MailSearch } from 'lucide-react'
import { useRef } from 'react'
import PageHeader from '../../components/crm/PageHeader.jsx'
import { Badge, Card, CrmButton, Input, Select } from '../../components/crm/ui.jsx'
import { useCrm } from '../../context/CrmContext.jsx'
import { matchServices } from '../../utils/analysis.js'
import { applyTone, composeEmail, editDraft, formatText, improveText, patchBusiness, personalizeText, PURPOSES, shortenText, TONES, usableContacts } from '../../utils/crm.js'

export default function EmailStudioPage() {
  const { business: b, setStore, busy, run, openPage, notify } = useCrm()
  const { draft } = b
  const textarea = useRef(null)
  const edit = (patch) => setStore((s) => editDraft(s, b.id, patch))
  const contacts = usableContacts(b)
  const contact = contacts.find((c) => c.email === draft.to)
  const hasBody = Boolean(draft.body.trim())
  const locked = Boolean(busy)

  const write = (key, patch, text) => run(key, (s) => editDraft(s, b.id, patch), text)
  const generate = (key, body) => write(key, composeEmail(b, { ...draft, body }), 'Email written from a template')

  function format(kind) {
    const { selectionStart, selectionEnd } = textarea.current
    const url = kind === 'link' ? window.prompt('Link address', 'https://') : ''
    if (kind === 'link' && !/^https?:\/\/[^\s)]+$/.test(url ?? '')) {
      if (url !== null) notify('Enter a full address that starts with https://')
      return
    }
    edit({ body: formatText(draft.body, selectionStart, selectionEnd, kind, url) })
    textarea.current.focus()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`)
      notify('Email copied')
    } catch {
      notify('The browser blocked copying. Select the text and copy it instead.')
    }
  }

  // Drafts are stored as you type; this confirms it and records the time.
  function saveDraft() {
    setStore((s) => patchBusiness(s, b.id, (current) => ({ draft: { ...current.draft, savedAt: new Date().toISOString() } })))
    notify('Draft saved in this browser')
  }

  function sendForReview() {
    setStore((s) => editDraft(s, b.id, { status: 'In review' }))
    openPage('email-review')
  }

  const tool = (key, busyLabel, label, onClick) => (
    <CrmButton size="sm" disabled={!hasBody || locked} busyLabel={busy === key && busyLabel} onClick={onClick}>{label}</CrmButton>
  )

  const research = [
    ['Company', b.name], ['Website', b.website || 'Not listed'], ['Industry', b.industry || 'Not listed'], ['Location', b.address || b.location || 'Not listed'],
    ...(b.analyzed ? [['Products', b.summary], ['Overview', `${b.overview} in ${b.location}`]] : []),
    ['Selected contact', draft.to || 'None selected'],
    ...(contact ? [['Contact details', [contact.person, contact.designation, contact.verification, `from ${contact.source}`].filter(Boolean).join(' · ')]] : []),
    ...(b.analyzed ? [['Service matching', 'Manufacturing ERP']] : []),
  ]
  // Only services the email mentions, with the evidence behind them.
  const offered = b.live ? matchServices(b).filter(({ name }) => draft.body.includes(name)) : []
  const usesCategory = b.trade && draft.body.includes(`“${b.trade}”`)
  const reasons = b.live ? [
    ['Why this company', 'It is in your search results.'],
    ['Information used', `${['Company name', b.location && 'city', usesCategory && 'category'].filter(Boolean).join(', ')} from Google Places.`],
    ['Why your service fits', offered.length ? `${offered.map(({ name, reason }) => `${name}: ${reason}`).join('. ')}. The company has not confirmed a need.` : 'Not known. No AI service is connected, so check this yourself.'],
    ['Personalization', b.location ? 'Company name and city.' : 'Company name.'],
  ] : [
    ['Why this company', `A ${b.location} manufacturer in your sample results.`],
    ['Information used', 'Products and services pages, location.'],
    ['Why your service fits', `Suggestion: ERP can link ${b.focus} orders. No stated need was found.`],
    ['Personalization', 'Company name, city, what they make.'],
  ]

  return (
    <>
      <PageHeader page="email-studio" description="Write the email, then send it for review." />
      <div className="grid items-start gap-3 lg:grid-cols-[1fr_1.85fr] xl:grid-cols-[1fr_1.85fr_1fr]">
        <Card className="p-4.5">
          <h2 className="mb-3 text-sm">Company research</h2>
          <dl className="space-y-2.5">
            {research.map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}
          </dl>
          {b.analyzed && <div className="mt-3 rounded-lg border border-dashed border-orange-400 bg-orange-50 p-3"><Badge tone="orange">AI suggestion</Badge><p className="mt-1">ERP digitization may suit their {b.focus} operations.</p></div>}
          <div className="mt-3 flex flex-wrap gap-2">
            <CrmButton size="sm" onClick={() => openPage('business-analysis')}>View company details</CrmButton>
            <CrmButton size="sm" onClick={() => openPage('email-discovery')}>Manage contacts</CrmButton>
          </div>
        </Card>

        <Card className="p-4.5">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm">Email composer</h2><Badge>{draft.status}</Badge></div>
          {!contacts.length && !draft.to && (
            <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3">
              <p className="min-w-0 flex-1 basis-60"><strong className="font-semibold">No email address found for {b.name}.</strong> Look for one, or type a public business address in “To”.</p>
              <CrmButton size="sm" onClick={() => openPage('email-discovery')}><MailSearch size={14} aria-hidden="true" className="text-primary" /> Discover emails</CrmButton>
            </div>
          )}
          <fieldset disabled={locked} className="min-w-0 space-y-3">
            <legend className="sr-only">Email details</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="To" type="email" value={draft.to} placeholder="name@company.com" onChange={(event) => edit({ to: event.target.value })} />
              <Input label="From" type="email" value={draft.from} onChange={(event) => edit({ from: event.target.value })} />
              <Select label="Email purpose" value={draft.purpose} options={Object.keys(PURPOSES)} onChange={(event) => edit({ purpose: event.target.value })} />
              <Select label="Email tone" value={draft.tone} options={Object.keys(TONES)} onChange={(event) => edit({ tone: event.target.value })} />
            </div>
            {contacts.length > (contact ? 1 : 0) && <Select label="Available email addresses" value={contact?.email ?? ''} allLabel="Choose a contact" options={contacts.map((c) => c.email)} onChange={(event) => edit({ to: event.target.value })} />}
            <Input label="Subject" value={draft.subject} onChange={(event) => edit({ subject: event.target.value })} />
            <div className="overflow-hidden rounded-lg border border-line">
              <div role="group" aria-label="Formatting" className="flex gap-1.5 border-b border-line bg-canvas p-1.5">
                <CrmButton size="sm" aria-label="Bold" onClick={() => format('bold')}>B</CrmButton>
                <CrmButton size="sm" aria-label="Italic" className="italic" onClick={() => format('italic')}>I</CrmButton>
                <CrmButton size="sm" onClick={() => format('list')}>List</CrmButton>
                <CrmButton size="sm" onClick={() => format('link')}>Link</CrmButton>
              </div>
              <textarea ref={textarea} aria-label="Message and signature" rows={12} value={draft.body} placeholder="Press Generate email, or write your own message." onChange={(event) => edit({ body: event.target.value })} className="block w-full resize-y px-3.5 py-3 leading-relaxed -outline-offset-2 placeholder:text-muted" />
            </div>
          </fieldset>
          <div className="my-3 flex flex-wrap gap-1.5">
            <CrmButton size="sm" variant="primary" className="px-4" disabled={locked} busyLabel={busy === 'generate' && 'Writing…'} onClick={() => generate('generate')}>✦ Generate email</CrmButton>
            {tool('regenerate', 'Writing…', 'Regenerate', () => generate('regenerate', draft.body))}
            {tool('improve', 'Improving…', 'Improve writing', () => write('improve', { body: improveText(draft.body) }, improveText(draft.body) === draft.body ? 'Nothing to tidy up' : 'Writing tidied up'))}
            {tool('shorten', 'Shortening…', 'Shorten', () => write('shorten', { body: shortenText(draft.body) }, 'Shortened to the first sentence of each paragraph'))}
            {tool('tone', 'Changing…', 'Change tone', () => write('tone', { body: applyTone(draft.body, draft.tone) }, `Greeting and closing set to ${draft.tone}`))}
            {tool('personalize', 'Personalizing…', 'Personalize', () => write('personalize', { body: personalizeText(draft.body, b, 'Admin') }, 'Company details and your name added'))}
            {tool('copy', '', 'Copy', copy)}
            {tool('save', '', 'Save draft', saveDraft)}
          </div>
          {draft.savedAt && <p className="mb-2 text-xs text-muted">Saved {new Date(draft.savedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
          <CrmButton variant="navy" className="w-full" disabled={!hasBody || locked} onClick={sendForReview}>Continue to Review &amp; Send →</CrmButton>
        </Card>

        <Card className="p-4.5 lg:col-span-2 xl:col-span-1">
          <h2 className="mb-3 text-sm">✦ Why this email</h2>
          <dl className="divide-y divide-line border-t border-line">
            {reasons.map(([title, text]) => <div key={title} className="py-3"><dt className="font-semibold">{title}</dt><dd className="text-xs text-muted">{text}</dd></div>)}
          </dl>
        </Card>
      </div>
    </>
  )
}
