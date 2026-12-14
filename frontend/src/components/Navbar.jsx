import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

// Urutan menu sama di semua halaman. Ikon memakai font Material Symbols yang sudah dimuat di index.html.
const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { to: '/opportunities', label: 'Opportunities', icon: 'explore' },
  { to: '/teams', label: 'Teams', icon: 'groups' },
  { to: '/goals', label: 'Goal Planner', icon: 'flag' },
  { to: '/profile', label: 'Profile', icon: 'person' },
]

// Menu aktif dan tidak aktif memakai padding yang sama sehingga posisi menu tidak bergeser.
function linkClass({ isActive }) {
  return `flex items-center gap-2 rounded-full px-3.5 py-2 font-label text-label-lg transition-colors duration-150 ${
    isActive
      ? 'bg-light-secondary-container text-light-primary'
      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
  }`
}

function Icon({ name }) {
  return (
    <span className="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">
      {name}
    </span>
  )
}

export default function Navbar({ onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  function signOut() {
    setMenuOpen(false)
    onLogout()
  }

  return (
    <header className="sticky top-0 z-20 border-b border-light-outline-variant bg-white/90 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/dashboard" onClick={closeMenu} className="flex shrink-0 items-center gap-2.5 text-light-on-surface">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-light-primary text-white">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">route</span>
          </span>
          <span className="font-headline text-title-lg tracking-tight">PATHMATE</span>
        </Link>

        {/* Navigasi desktop */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={signOut}
          className="hidden shrink-0 items-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-lg text-light-on-surface transition-colors duration-150 hover:bg-light-surface-container-low lg:flex"
        >
          <Icon name="logout" />
          Sign out
        </button>

        {/* Tombol menu untuk layar kecil */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="flex h-10 w-10 items-center justify-center rounded-full text-light-on-surface transition-colors duration-150 hover:bg-light-surface-container-low lg:hidden"
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" aria-label="Navigasi utama (mobile)" className="border-t border-light-surface-container-high bg-white px-5 py-3 sm:px-8 lg:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} onClick={closeMenu} className={linkClass}>
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={signOut}
              className="mt-2 flex items-center justify-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-lg text-light-on-surface transition-colors duration-150 hover:bg-light-surface-container-low"
            >
              <Icon name="logout" />
              Sign out
            </button>
          </div>
        </nav>
      )}
    </header>
  )
}
