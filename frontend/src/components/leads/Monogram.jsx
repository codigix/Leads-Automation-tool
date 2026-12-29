const TINTS = ['bg-primary/15 text-primary', 'bg-pink/20 text-pink-deep', 'bg-olive/35 text-ink', 'bg-ink/10 text-ink']

export default function Monogram({ name }) {
  const text = name || '?'
  const tint = TINTS[[...text].reduce((sum, char) => sum + char.codePointAt(0), 0) % TINTS.length]
  const initials = (text.match(/[\p{L}\p{N}]+/gu) ?? ['?']).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase()
  return (
    <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold ${tint}`}>
      {initials}
    </span>
  )
}
