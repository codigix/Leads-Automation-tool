import { areaPath, chartPoints, linePath } from './chartPaths.js'

const dayName = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const monthName = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const shortMonth = new Intl.DateTimeFormat(undefined, { month: 'short' })

// Each series: { label, days, text, dot }, all covering the same days, or months when `monthly`.
export default function TrendChart({ series, monthly }) {
  const format = monthly ? monthName : dayName
  const highest = Math.max(...series.flatMap(({ days }) => days.map((day) => day.count)), 1)
  // Four equal whole-number steps.
  const step = Math.ceil(highest / 4)
  const max = step * 4
  const { days } = series[0]
  return (
    <div>
      <ul className="mb-4 flex gap-4 text-xs text-muted">
        {series.map(({ label, dot }) => (
          <li key={label} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${dot}`} />{label}</li>
        ))}
      </ul>
      <div className="relative ml-8 h-60">
        <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
          {[4, 3, 2, 1, 0].map((i) => (
            <span key={i} className="relative border-t border-line">
              <span className="absolute -top-2 -left-8 w-6 text-right text-xs text-muted tabular-nums">{i * step}</span>
            </span>
          ))}
        </div>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {series.map(({ label, days: list, text }) => {
            const points = chartPoints(list.map((day) => day.count), max)
            return (
              <g key={label} className={text}>
                <path d={areaPath(points)} fill="currentColor" className="opacity-15" />
                <path d={linePath(points)} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            )
          })}
        </svg>
        <ol className="absolute inset-0 flex">
          {days.map(({ date }, i) => (
            <li key={date} className="group relative flex-1">
              <span className="sr-only">{format.format(date)}: {series.map((s) => `${s.label} ${s.days[i].count}`).join(', ')}</span>
              <div aria-hidden="true">
                <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-ink/50 opacity-0 transition-opacity group-hover:opacity-100" />
                {series.map(({ label, days: list, dot }) => (
                  <span key={label} className={`absolute left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-white transition-transform group-hover:scale-125 ${dot}`} style={{ bottom: `${(list[i].count / max) * 100}%` }} />
                ))}
                <span className={`absolute top-full left-1/2 mt-2.5 -translate-x-1/2 text-xs whitespace-nowrap text-muted ${i % 2 ? '' : 'max-sm:invisible'}`}>{monthly ? shortMonth.format(date) : date.getDate()}</span>
                <div className={`pointer-events-none absolute top-0 z-10 rounded-xl bg-white px-3.5 py-2.5 text-xs whitespace-nowrap opacity-0 shadow-lg shadow-primary/20 transition-opacity group-hover:opacity-100 ${i < days.length / 2 ? 'left-full' : 'right-full'}`}>
                  <span className="mb-1 block text-muted">{format.format(date)}</span>
                  {series.map((s) => <span key={s.label} className="block font-medium">{s.label}: {s.days[i].count}</span>)}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="h-7" />
    </div>
  )
}
