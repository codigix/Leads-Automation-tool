import { X } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'

// A native modal dialog, so focus trapping, Escape and focus return come from the browser.
export default function Drawer({ label, side = 'right', className = '', onClose, children }) {
  const ref = useRef(null)
  // Layout effect: the dialog must close before React removes it, or focus is not returned.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={`fixed inset-y-0 h-dvh max-h-none max-w-[calc(100vw-2.5rem)] shadow-2xl backdrop:bg-ink/40 motion-safe:transition-transform motion-safe:duration-300 ${side === 'right' ? 'right-0 left-auto starting:translate-x-full' : 'right-auto left-0 starting:-translate-x-full'} ${className}`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute top-3.5 right-3 z-10 grid size-9 cursor-pointer place-items-center rounded-lg text-current opacity-70 transition hover:bg-current/10 hover:opacity-100"
      >
        <X size={18} aria-hidden="true" />
      </button>
      {children}
    </dialog>
  )
}
