import { TriangleAlert } from 'lucide-react'

export default function Alert({ children }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">
      <TriangleAlert size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
      {children}
    </p>
  )
}
