import { LoaderCircle } from 'lucide-react'

const VARIANTS = {
  primary: 'border-primary bg-primary text-white hover:shadow-primary/30',
  secondary: 'border-line bg-white text-ink hover:border-primary/50',
  navy: 'border-navy bg-navy text-white hover:shadow-navy/30',
}
const SIZES = { md: 'min-h-10 gap-2 rounded-lg px-4 py-2', sm: 'min-h-8 gap-1.5 rounded-lg px-2.5 py-1 text-xs' }

export function CrmButton({ variant = 'secondary', size = 'md', busyLabel, disabled, className = '', children, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled || Boolean(busyLabel)}
      aria-busy={Boolean(busyLabel)}
      className={`inline-flex cursor-pointer items-center justify-center border font-semibold whitespace-nowrap transition duration-150 enabled:hover:-translate-y-0.5 enabled:hover:shadow-md enabled:active:translate-y-0 enabled:active:scale-[0.97] enabled:active:shadow-none disabled:cursor-not-allowed ${busyLabel ? '' : 'disabled:opacity-45'} ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {busyLabel && <LoaderCircle size={15} aria-hidden="true" className="animate-spin" />}
      {busyLabel || children}
    </button>
  )
}

const TONES = {
  green: 'bg-green-100 text-green-800',
  blue: 'bg-sky-100 text-sky-800',
  orange: 'bg-orange-100 text-orange-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-slate-100 text-slate-600',
}
const TONE_OF = {
  Verified: 'green', Completed: 'green', Delivered: 'green', Replied: 'green', Approved: 'green',
  Analyzed: 'blue', 'Catch-all': 'blue', Crawling: 'blue', Sent: 'blue', 'In review': 'blue',
  Unverified: 'orange', Contacted: 'orange', Paused: 'orange',
  Invalid: 'red', Failed: 'red', Bounced: 'red', Rejected: 'red',
}

export function Badge({ tone, className = '', children, ...props }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone ?? TONE_OF[children] ?? 'gray']} ${className}`} {...props}>{children}</span>
}

export const Card = ({ className = '', ...props }) => <div className={`min-w-0 rounded-xl border border-line bg-white shadow-xs ${className}`} {...props} />

// A card with an icon, a heading and an optional badge on the right.
export function Section({ title, icon: Icon, aside, className = '', children }) {
  return (
    <Card className={`flex flex-col p-4.5 ${className}`}>
      <section aria-label={title} className="@container flex grow flex-col">
        <div className="mb-3 flex min-h-6 flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm">{Icon && <Icon size={16} aria-hidden="true" className="shrink-0 text-violet-700" />}{title}</h2>
          {aside}
        </div>
        {children}
      </section>
    </Card>
  )
}

export function Table({ label, headers, children, className = '' }) {
  return (
    // Focusable so a keyboard can scroll it; relative so it also clips screen-reader-only text.
    <div role="region" aria-label={label} tabIndex={0} className="relative overflow-x-auto">
      <table className={`w-full text-left text-[13px] ${className}`}>
        <thead className="bg-canvas text-[11px] tracking-wider text-muted uppercase">
          <tr>{headers.map((header, i) => <th key={i} scope="col" className="px-2.5 py-2.5 font-semibold whitespace-nowrap">{header}</th>)}</tr>
        </thead>
        <tbody className="[&_td]:px-2.5 [&_td]:py-2.5 [&_tr]:border-t [&_tr]:border-line">{children}</tbody>
      </table>
    </div>
  )
}

const control = 'min-h-10 w-full rounded-lg border border-line bg-white px-3 py-2 transition-colors hover:border-primary/50 disabled:bg-canvas'

export function Input({ label, icon: Icon, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold">{label}</span>
      <span className="relative block">
        {Icon && <Icon size={16} aria-hidden="true" className="absolute top-3 left-3 text-muted" />}
        <input className={`${control} placeholder:text-muted ${Icon ? 'pl-9' : ''}`} {...props} />
      </span>
    </label>
  )
}

// `allLabel` adds an empty first option.
export function Select({ label, options, allLabel, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold">{label}</span>
      <select className={`${control} cursor-pointer`} {...props}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </label>
  )
}
