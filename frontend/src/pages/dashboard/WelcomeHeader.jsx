import { CircleCheck, CircleX, LoaderCircle, Radar, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/common/Alert.jsx'
import { buttonClass } from '../../components/common/Button.jsx'
import { isApiOnline } from '../../services/leads.js'

const today = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' })

const STATES = {
  checking: { icon: LoaderCircle, label: 'Checking system', style: 'bg-ink/5 text-muted' },
  online: { icon: CircleCheck, label: 'System online', style: 'bg-green/10 text-green' },
  offline: { icon: CircleX, label: 'Search API offline', style: 'bg-red/10 text-red' },
}

function greeting(hour) {
  if (hour < 12) return 'Good morning'
  return hour < 17 ? 'Good afternoon' : 'Good evening'
}

export default function WelcomeHeader() {
  const [state, setState] = useState('checking')
  const now = new Date()
  const { icon: Icon, label, style } = STATES[state]

  useEffect(() => {
    if (state !== 'checking') return
    let ignore = false
    isApiOnline().then((online) => !ignore && setState(online ? 'online' : 'offline'))
    return () => { ignore = true }
  }, [state])

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-linear-to-r from-primary/12 to-pink/12 p-5 shadow-xs">
        <div className="mr-auto">
          <h1 className="text-2xl font-medium">{greeting(now.getHours())}, Admin</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-muted">{today.format(now)}</span>
            <span role="status" className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>
              <Icon size={13} aria-hidden="true" className={state === 'checking' ? 'motion-safe:animate-spin' : ''} />
              {label}
            </span>
          </div>
        </div>
        <Link to="/lead-generation" className={buttonClass()}><Radar size={16} aria-hidden="true" />Discover New Leads</Link>
      </div>
      {state === 'offline' && (
        <Alert>
          <span className="flex-1">The search API is not responding, so new searches will fail. Your saved leads are still available.</span>
          <button type="button" onClick={() => setState('checking')} className="flex shrink-0 cursor-pointer items-center gap-1.5 font-medium underline-offset-4 hover:underline">
            <RefreshCw size={14} aria-hidden="true" />Retry
          </button>
        </Alert>
      )}
    </>
  )
}
