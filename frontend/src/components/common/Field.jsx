export const controlClass =
  'h-10 w-full rounded-lg border border-line bg-white px-3 text-ink transition-colors placeholder:text-muted hover:border-primary/50'

export function Field({ label, icon: Icon, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium">{label}</span>
      <span className="relative block">
        {Icon && <Icon size={16} aria-hidden="true" className="absolute top-3 left-3 text-muted" />}
        <input className={`${controlClass} ${Icon ? 'pl-9' : ''}`} {...props} />
      </span>
    </label>
  )
}

export function FilterSelect({ label, allLabel, options, ...props }) {
  return (
    <select aria-label={label} className={`${controlClass} cursor-pointer`} {...props}>
      <option value="">{allLabel}</option>
      {options.map((option) => <option key={option}>{option}</option>)}
    </select>
  )
}
