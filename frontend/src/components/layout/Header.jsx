import { ChevronRight, LayoutGrid, Menu, PanelLeft, Search } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { controlClass } from '../common/Field.jsx'

const iconButton = 'size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-primary/8 hover:text-primary'

export default function Header({ title, sidebarOpen, onToggleSidebar, onOpenMenu }) {
  const navigate = useNavigate()
  const query = useSearchParams()[0].get('q') ?? ''

  function handleSearch(event) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('q').trim()
    navigate(text ? `/leads?${new URLSearchParams({ q: text })}` : '/leads')
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line px-4 sm:px-6">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className={`grid lg:hidden ${iconButton}`}>
        <Menu size={19} aria-hidden="true" />
      </button>
      <button type="button" aria-label="Expand sidebar" aria-expanded={sidebarOpen} onClick={onToggleSidebar} className={`hidden lg:grid ${iconButton}`}>
        <PanelLeft size={18} aria-hidden="true" />
      </button>
      <LayoutGrid size={16} aria-hidden="true" className="shrink-0 text-muted max-sm:hidden" />
      <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-muted max-sm:hidden" />
      <span className="font-medium whitespace-nowrap">{title}</span>
      <form key={query} role="search" onSubmit={handleSearch} className="relative ml-auto w-full max-w-44 sm:max-w-72">
        <Search size={16} aria-hidden="true" className="absolute top-3 left-3 text-muted" />
        <input type="search" name="q" defaultValue={query} aria-label="Search saved leads" placeholder="Search saved leads" className={`${controlClass} pl-9`} />
      </form>
    </header>
  )
}
