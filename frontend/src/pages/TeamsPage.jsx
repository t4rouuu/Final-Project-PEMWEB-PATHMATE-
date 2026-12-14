import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import { teamApi } from '../services/api.js'

export function capacityText(team) {
  if (team.maxMembers === null) return `${team.approvedCount} anggota diterima · slot tidak dibatasi`
  return `${team.approvedCount}/${team.maxMembers} slot terisi · ${team.remainingSlots} tersisa`
}

function formatDate(value) {
  if (!value) return 'Tanpa tenggat'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value))
}

function TeamCard({ team }) {
  return (
    <article className="card group flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg">
      <header className="flex items-center justify-between gap-3 border-b border-light-surface-container-high bg-light-surface-container-low px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-primary">
            <span className="material-symbols-outlined" aria-hidden="true">groups</span>
          </span>
          <div className="min-w-0">
            <span className="chip">{team.category}</span>
            <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">Pemilik: {team.owner.fullName}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 font-label text-label-md font-semibold ${team.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
          {team.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
        </span>
      </header>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="card-title line-clamp-2">{team.title}</h3>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-md font-semibold ${team.isOwner ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
            {team.isOwner ? 'Pemilik' : 'Anggota'}
          </span>
        </div>
        <div className="mt-4 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-label text-label-md font-semibold text-light-on-surface">
                {team.maxMembers === null ? `${team.approvedCount} anggota` : `${team.approvedCount} / ${team.maxMembers} anggota`}
              </p>
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
                {team.maxMembers === null ? 'Kapasitas tidak dibatasi' : `${team.remainingSlots} slot tersisa`}
              </p>
            </div>
            {team.isFull && <span className="rounded-full bg-warning-container px-2.5 py-1 font-label text-label-md font-semibold text-on-warning-container">Penuh</span>}
          </div>
          {team.maxMembers !== null && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-light-surface-container-high">
              <div className={`h-full rounded-full ${team.isFull ? 'bg-light-error' : 'bg-light-primary'}`} style={{ width: `${Math.min((team.approvedCount / team.maxMembers) * 100, 100)}%` }} />
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
            <span className="material-symbols-outlined text-base" aria-hidden="true">event</span>
            {formatDate(team.deadline)}
          </span>
          <Link to={`/teams/${team.id}`} className="btn-link">
            {team.isOwner ? 'Kelola tim →' : 'Lihat tim →'}
          </Link>
        </div>
      </div>
    </article>
  )
}

function TeamSection({ title, teams, emptyText }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="section-title">{title}</h2>
      {teams.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => <TeamCard key={team.id} team={team} />)}
        </div>
      ) : (
        <p className="empty-state">
          {emptyText}
        </p>
      )}
    </section>
  )
}

export default function TeamsPage({ token, onLogout }) {
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    async function loadTeams() {
      setLoading(true)
      setError('')
      try {
        const result = await teamApi.list(token)
        if (!ignore) setTeams(result.data || [])
      } catch (requestError) {
        if (ignore) return
        if (requestError.status === 401) {
          onLogout()
          return
        }
        setError(requestError.message || 'Data tim gagal dimuat.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    loadTeams()
    return () => {
      ignore = true
    }
  }, [token])

  const ownedTeams = teams.filter((team) => team.isOwner)
  const joinedTeams = teams.filter((team) => !team.isOwner)

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container">
        <section className="grid items-stretch gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm sm:p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md text-light-on-secondary-container">PENGELOLAAN TIM &amp; LAMARAN</span>
              <span className="font-mono text-mono-md text-light-on-surface-variant">RUANG KERJASAMA</span>
            </div>
            <div>
              <h1 className="font-headline text-headline-lg">Kelola tim dan temukan rekan yang tepat</h1>
              <p className="mt-2 max-w-xl font-body text-body-md text-light-on-surface-variant">
                Pantau kesempatan yang kamu kelola, tinjau pelamar, dan lihat tim yang sudah kamu ikuti.
              </p>
            </div>
            <Link to="/opportunities" className="btn-primary self-start">
              Jelajahi kesempatan
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </Link>
          </div>
          <div className="flex flex-col justify-between gap-5 rounded-xl bg-light-primary-container p-6 text-white shadow-md sm:p-7 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-label text-label-md text-light-on-primary-container">RINGKASAN TIM</span>
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">groups</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-md border border-white/15 bg-ink/20 p-4">
                <p className="font-headline text-headline-lg tabular-nums">{ownedTeams.length}</p>
                <p className="font-body text-body-sm text-light-on-primary-container">Kesempatan dikelola</p>
              </div>
              <div className="rounded-md border border-white/15 bg-ink/20 p-4">
                <p className="font-headline text-headline-lg tabular-nums">{joinedTeams.length}</p>
                <p className="font-body text-body-sm text-light-on-primary-container">Tim diikuti</p>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-primary-container">Persetujuan pelamar akan menambahkan mereka ke daftar anggota tim.</p>
          </div>
        </section>

        {error && <Alert>{error}</Alert>}

        {loading ? (
          <p className="loading-text">Memuat data tim...</p>
        ) : !error && (
          <>
            <TeamSection
              title="Kesempatan yang saya kelola"
              teams={ownedTeams}
              emptyText="Kamu belum membuat kesempatan. Buat kesempatan di halaman Kesempatan untuk mulai merekrut anggota."
            />
            <TeamSection
              title="Tim yang saya ikuti"
              teams={joinedTeams}
              emptyText="Kamu belum bergabung dengan tim mana pun. Tim muncul di sini setelah lamaranmu diterima."
            />
          </>
        )}
      </main>
      <AppFooter />
    </div>
  )
}
