import { ChevronDown, ChevronRight, LayoutGrid, LogIn, LogOut, Menu, PanelLeft, Search, Settings, User } from 'lucide-react'
import { useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { buttonClass } from '../common/Button.jsx'
import { controlClass } from '../common/Field.jsx'
import Monogram from '../leads/Monogram.jsx'

const iconButton = 'size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-primary/8 hover:text-primary'

const menuItem = 'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors'

function ProfileMenu({ user, onLogout }) {
  const menu = useRef(null)
  const close = () => menu.current.hidePopover()

  function handleLogout() {
    close()
    if (window.confirm('Log out of your account?')) onLogout()
  }

  return (
    <>
      <button type="button" aria-label={`Account menu for ${user.name}`} popoverTarget="profile-menu" className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg p-1 transition-colors hover:bg-primary/8 hover:text-primary">
        {user.avatar
          ? <img src={user.avatar} alt="" className="size-9 rounded-full object-cover" />
          : <Monogram name={user.name} />}
        <span className="max-w-32 truncate font-medium max-md:hidden">{user.name}</span>
        <ChevronDown size={16} aria-hidden="true" className="text-muted" />
      </button>
      {/* A native popover closes on an outside click or Escape. */}
      <div ref={menu} id="profile-menu" popover="auto" className="fixed inset-auto top-15 right-4 m-0 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white p-1.5 text-ink shadow-lg sm:right-6 lg:top-17 lg:right-8">
        <p className="truncate border-b border-line px-3 pt-1.5 pb-2.5 font-medium md:hidden">{user.name}</p>
        <Link to="/profile" onClick={close} className={`${menuItem} hover:bg-primary/8 hover:text-primary`}>
          <User size={16} aria-hidden="true" /> My Profile
        </Link>
        <Link to="/settings" onClick={close} className={`${menuItem} hover:bg-primary/8 hover:text-primary`}>
          <Settings size={16} aria-hidden="true" /> Account Settings
        </Link>
        <button type="button" onClick={handleLogout} className={`${menuItem} text-pink-deep hover:bg-pink/10`}>
          <LogOut size={16} aria-hidden="true" /> Logout
        </button>
      </div>
    </>
  )
}

// shortcut: no auth exists yet, so nothing passes `user` ({ name, avatar? }) or `onLogout`; pass both from MainLayout once it does.
export default function Header({ title, sidebarOpen, onToggleSidebar, onOpenMenu, user, onLogout }) {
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
      {user
        ? <ProfileMenu user={user} onLogout={onLogout} />
        : (
          <Link to="/login" className={`shrink-0 ${buttonClass()}`}>
            <LogIn size={16} aria-hidden="true" /> Login
          </Link>
        )}
    </header>
  )
}
