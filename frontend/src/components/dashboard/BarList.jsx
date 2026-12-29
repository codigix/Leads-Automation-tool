// Each item: { label, count, color, note }. `note` replaces the count when there is nothing to count.
export default function BarList({ items }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  return (
    <ul className="space-y-3.5">
      {items.map(({ label, count, color, note }) => (
        <li key={label}>
          <div className="mb-1.5 flex justify-between gap-3">
            <span>{label}</span>
            {note ? <span className="text-xs text-muted">{note}</span> : <span className="font-semibold tabular-nums">{count}</span>}
          </div>
          <div aria-hidden="true" className="h-2 rounded-full bg-canvas">
            <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${(count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
