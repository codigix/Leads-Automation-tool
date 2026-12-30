import { LEAD_STATUSES } from '../../constants/leads.js'
import Panel from '../common/Panel.jsx'

const RADIUS = 38
const LENGTH = 2 * Math.PI * RADIUS

export default function PipelineCard({ leads, conversionRate }) {
  let start = 0
  const parts = LEAD_STATUSES.map((status) => {
    const count = leads.filter((lead) => lead.status === status.value).length
    const part = { ...status, count, start, share: leads.length ? count / leads.length : 0 }
    start += part.share
    return part
  })
  return (
    <Panel title="Pipeline breakdown" description="Saved leads by status">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="space-y-2.5">
          {parts.map(({ value, color, count }) => (
            <li key={value} className="flex items-center gap-2.5 whitespace-nowrap text-muted">
              <span className={`h-1.5 w-4 rounded-full ${color}`} />
              {value}: <span className="font-medium text-ink">{count}</span>
            </li>
          ))}
        </ul>
        <div className="relative size-36 shrink-0">
          <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90" fill="none">
            <circle cx="50" cy="50" r={RADIUS} strokeWidth="16" className="stroke-canvas" />
            <circle cx="50" cy="50" r="27" strokeWidth="6" className="stroke-primary/15" />
            {parts.filter((part) => part.count > 0).map(({ value, stroke, start: from, share }) => {
              // Leaves a small gap between slices, but not when one slice fills the ring.
              const gap = share < 1 ? 1.2 : 0
              return (
                <circle
                  key={value}
                  cx="50"
                  cy="50"
                  r={RADIUS}
                  strokeWidth="16"
                  className={stroke}
                  strokeDasharray={`${Math.max(share * LENGTH - gap, 0.5)} ${LENGTH}`}
                  strokeDashoffset={-from * LENGTH}
                />
              )
            })}
          </svg>
          <p className="absolute inset-0 grid place-content-center text-center">
            <span className="text-base leading-none font-semibold">{conversionRate}%</span>
            <span className="text-[10px] text-muted">converted</span>
          </p>
        </div>
      </div>
    </Panel>
  )
}
