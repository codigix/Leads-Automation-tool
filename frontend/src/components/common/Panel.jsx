export default function Panel({ title, description, action, className = '', children }) {
  return (
    <section className={`rounded-xl border border-line bg-white p-5 shadow-xs ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-medium">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
