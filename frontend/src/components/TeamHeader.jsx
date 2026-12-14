import { Link } from 'react-router-dom'

const links = [
  { key: 'opportunities', to: '/opportunities', label: 'Kesempatan' },
  { key: 'teams', to: '/teams', label: 'Tim' },
  { key: 'goals', to: '/goals', label: 'Goal Planner' },
  { key: 'profile', to: '/profile', label: 'Profil' },
]

export default function TeamHeader({ onLogout, active = 'teams' }) {
  return (
    <header className="border-b border-light-outline-variant bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/opportunities" className="font-headline text-title-lg tracking-tight text-light-primary">
          PATHMATE
        </Link>
        <nav aria-label="Navigasi utama" className="flex items-center gap-1 sm:gap-2">
          {links.map((link) => (
            <Link
              key={link.key}
              to={link.to}
              className={
                link.key === active
                  ? 'rounded-full bg-light-primary px-3 py-2 text-sm font-semibold text-white'
                  : 'rounded-full px-3 py-2 text-sm font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low'
              }
            >
              {link.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full border border-light-outline-variant px-3 py-2 text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low"
          >
            Keluar
          </button>
        </nav>
      </div>
    </header>
  )
}
