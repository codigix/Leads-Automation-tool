import { dailyCounts } from '../../utils/leadStore.js'
import Change from './Change.jsx'

const ROWS = [5, 4, 3, 2, 1]

// `dates` holds one date per counted lead. Each dot column is one of the last 14 days.
export default function StatCard({ icon: Icon, label, value, note, dates, color }) {
  const days = dailyCounts(dates, 14)
  const max = Math.max(...days.map((day) => day.count), 1)
  return (
    <div className="rounded-xl border border-line bg-canvas p-1.5 shadow-xs">
      <div className="flex items-center gap-2 px-1.5 py-1 font-medium">
        <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line bg-white">
          <Icon size={15} aria-hidden="true" />
        </span>
        {label}
      </div>
      <div className="mt-1.5 rounded-lg bg-white p-4">
        <div className="flex items-end justify-between gap-3">
          <p className="text-3xl font-medium">{value ?? dates.length}</p>
          <div aria-hidden="true" className="hidden gap-1 sm:flex">
            {days.map(({ date, count }) => (
              <div key={date} className="space-y-1">
                {ROWS.map((row) => (
                  <span key={row} className={`block size-1.5 rounded-[2px] ${row <= Math.ceil((count / max) * 5) ? color : 'bg-line'}`} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
          <span>{note}</span>
          <Change days={days} />
        </div>
      </div>
    </div>
  )
}
