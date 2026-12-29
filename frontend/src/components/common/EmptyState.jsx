export default function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="grid place-items-center px-6 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-muted">{children}</p>
    </div>
  )
}
