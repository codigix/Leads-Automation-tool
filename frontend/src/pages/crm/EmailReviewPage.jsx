import PageHeader from '../../components/crm/PageHeader.jsx'
import { Badge, Card, CrmButton } from '../../components/crm/ui.jsx'
import { useCrm } from '../../context/CrmContext.jsx'
import { canSend, editDraft, sendChecks, sendEmail } from '../../utils/crm.js'

// Shows the formatting marks the composer inserts. Built as elements, so message text is never read as HTML.
function EmailBody({ text }) {
  const parts = text.replace(/^- /gm, '• ').split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/)
  return (
    <div className="leading-relaxed break-words whitespace-pre-line">
      {parts.map((part, i) => {
        if (i % 2 === 0) return part
        if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
        if (part.startsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>
        const [label, url] = part.slice(1, -1).split('](')
        return <a key={i} href={url} target="_blank" rel="noreferrer" className="text-primary underline">{label}</a>
      })}
    </div>
  )
}

export default function EmailReviewPage() {
  const { store, business: b, setStore, busy, run, openPage, notify } = useCrm()
  const { draft } = b
  const checks = sendChecks(store, b)
  const passed = checks.every((check) => check.ok)
  const sent = draft.status === 'Sent'
  const isUnsubscribed = checks.some((check) => check.key === 'unsubscribed' && !check.ok)

  function decide(approval) {
    if (approval === 'Approved' && !passed) return notify('Fix the items marked ✗ before approving')
    setStore((s) => editDraft(s, b.id, { status: 'In review', approval }))
    notify(approval === 'Approved' ? 'Approved. You can send it now.' : 'Rejected. Edit the draft and review it again.')
  }

  function toggleUnsubscribed() {
    const email = draft.to.trim().toLowerCase()
    setStore((s) => ({ ...s, unsubscribed: isUnsubscribed ? s.unsubscribed.filter((e) => e !== email) : [...s.unsubscribed, email] }))
  }

  return (
    <>
      <PageHeader page="email-review" description="Check the email, approve it, then send it." />
      <div className="grid items-start gap-3 lg:grid-cols-[1.7fr_1fr]">
        <Card className="p-4.5">
          <p className="text-xs text-muted">Subject</p>
          <h2 className="text-base break-words">{draft.subject || 'No subject yet'}</h2>
          <p className="text-xs break-words text-muted">To {draft.to || '—'} · From {draft.from || '—'}</p>
          <div className="my-4 border-y border-line py-4">{draft.body ? <EmailBody text={draft.body} /> : <p className="text-muted">Write the email in Email Studio to preview it here.</p>}</div>
          <p className="text-xs text-muted">An unsubscribe link is added to every message.</p>
        </Card>
        <Card className="space-y-3 p-4.5">
          <h2 className="text-sm">Approval</h2>
          <p className="flex justify-between gap-3"><span>Company</span><strong className="font-semibold">{b.name}</strong></p>
          <p className="flex justify-between gap-3"><span>Draft status</span><Badge>{draft.status}</Badge></p>
          <p className="flex justify-between gap-3"><span>Approval status</span><Badge tone={draft.approval === 'Pending' ? 'orange' : undefined}>{draft.approval}</Badge></p>
          <ul className="space-y-2.5 rounded-lg bg-canvas p-3">
            {checks.map(({ key, ok, label }) => (
              <li key={key} className={`flex flex-wrap items-center justify-between gap-2 ${ok ? '' : 'font-semibold text-red-800'}`}>
                <span><span aria-hidden="true">{ok ? '✓' : '✗'}</span><span className="sr-only">{ok ? 'Passed:' : 'Failed:'}</span> {label}</span>
                {key === 'verified' && !ok && !b.live && <button type="button" onClick={() => openPage('email-discovery')} className="cursor-pointer text-xs font-semibold text-primary underline">Go to verify</button>}
                {key === 'unsubscribed' && draft.to && <button type="button" disabled={Boolean(busy)} onClick={toggleUnsubscribed} className="cursor-pointer text-xs font-semibold text-primary underline">{isUnsubscribed ? 'Undo' : 'Mark unsubscribed'}</button>}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2.5">
            <CrmButton disabled={Boolean(busy)} onClick={() => openPage('email-studio')}>Edit draft</CrmButton>
            <CrmButton disabled={sent || !draft.body || Boolean(busy)} onClick={() => decide('Rejected')}>Reject</CrmButton>
            <CrmButton variant="navy" disabled={sent || Boolean(busy)} onClick={() => decide('Approved')}>Approve</CrmButton>
          </div>
          <CrmButton variant="primary" className="w-full" disabled={!canSend(store, b) || Boolean(busy)} busyLabel={busy === 'send' && 'Sending…'} onClick={() => run('send', (s) => sendEmail(s, b.id), 'Recorded as sent in the sample data. No real email was delivered.')}>Send email</CrmButton>
          <p className="text-xs text-muted">{b.live ? 'Sending to real companies is off until an email service is connected.' : sent ? 'This email has been sent.' : 'Sending unlocks only after approval.'}</p>
          <CrmButton className="w-full" onClick={() => openPage('email-tracking')}>View tracking →</CrmButton>
        </Card>
      </div>
    </>
  )
}
