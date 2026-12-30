// Each item: { label, count }. `summary` describes the chart to screen readers.
export default function ColumnChart({ items, color, summary }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  return (
    <ul aria-label={summary} className="flex gap-2">
      {items.map(({ label, count }) => (
        <li key={label} className="flex min-w-0 flex-1 flex-col-reverse text-center">
          <span className="border-t border-line pt-2 text-xs text-muted">{label}</span>
          <span className="flex h-40 flex-col justify-end">
            <span className="mb-1 text-xs font-medium tabular-nums">{count}</span>
            <span aria-hidden="true" className={`mx-auto w-full max-w-8 shrink-0 rounded-t transition-[height] duration-500 ${color}`} style={{ height: `${(count / max) * 85}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}
