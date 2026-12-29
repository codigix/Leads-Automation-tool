import { ArrowDown, ArrowUp } from 'lucide-react'
import { weekChange } from '../../utils/leadStore.js'

export default function Change({ days }) {
  const { recent, percent } = weekChange(days)
  if (percent === null) return <span className="text-xs text-muted">{recent} this week</span>
  const Icon = percent < 0 ? ArrowDown : ArrowUp
  return (
    <span title="Last 7 days compared with the 7 days before" className={`flex items-center gap-1 text-xs font-medium ${percent < 0 ? 'text-red' : 'text-green'}`}>
      <span className="grid size-4 place-items-center rounded-full bg-current/12"><Icon size={10} aria-hidden="true" /></span>
      {percent > 0 && '+'}{percent}%
      <span className="sr-only">compared with the 7 days before</span>
    </span>
  )
}
