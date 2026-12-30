import { Bookmark, Contact, History, Radar, RefreshCw, Trophy } from 'lucide-react'
import EmptyState from '../../components/common/EmptyState.jsx'
import Panel from '../../components/common/Panel.jsx'
import { recentActivity } from '../../utils/dashboard.js'

const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const TYPES = {
  search: { icon: Radar, style: 'bg-primary/10 text-primary' },
  saved: { icon: Bookmark, style: 'bg-pink/15 text-pink-deep' },
  contacts: { icon: Contact, style: 'bg-olive/35 text-ink' },
  status: { icon: RefreshCw, style: 'bg-ink/10 text-ink' },
  converted: { icon: Trophy, style: 'bg-green/10 text-green' },
}

export default function RecentActivity({ searches, leads }) {
  const events = recentActivity(searches, leads, 8)
  return (
    <Panel title="Recent activities" description="Searches, saved leads and status changes">
      {events.length === 0 ? (
        <EmptyState icon={History} title="No activity yet">Run your first search and it will appear here.</EmptyState>
      ) : (
        <ol className="space-y-4">
          {events.map(({ type, at, title, detail }) => {
            const { icon: Icon, style } = TYPES[type]
            return (
              <li key={`${type}${at}${title}`} className="flex items-start gap-3">
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${style}`}><Icon size={16} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{title}</p>
                  <p className="truncate text-xs text-muted">{detail}</p>
                </div>
                <time dateTime={at} className="shrink-0 text-right text-xs text-muted max-sm:max-w-20">{time.format(new Date(at))}</time>
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}
