const VARIANTS = {
  primary: 'rounded-lg bg-primary text-white hover:shadow-lg hover:shadow-primary/30',
  secondary: 'rounded-lg border border-line bg-white text-ink hover:bg-primary/10 hover:text-primary',
}

export const buttonClass = (variant = 'primary') =>
  `group inline-flex h-10 cursor-pointer items-center justify-center gap-2 px-4 font-medium whitespace-nowrap transition-all duration-200 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 ${VARIANTS[variant]}`

export default function Button({ variant, icon: Icon, children, ...props }) {
  return (
    <button className={buttonClass(variant)} {...props}>
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  )
}
