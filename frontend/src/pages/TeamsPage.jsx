import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import TeamHeader from '../components/TeamHeader.jsx'
import { teamApi } from '../services/api.js'

export function capacityText(team) {
  if (team.maxMembers === null) return `${team.approvedCount} anggota diterima · slot tidak dibatasi`
  return `${team.approvedCount}/${team.maxMembers} slot terisi · ${team.remainingSlots} tersisa`
}

function TeamCard({ team }) {
  return (
    <article className="flex flex-col rounded-md border border-light-outline-variant bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-light-surface-container px-2.5 py-0.5 text-xs font-bold text-light-on-surface-variant">{team.category}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${team.isOwner ? 'bg-light-primary text-white' : 'bg-light-secondary-container text-light-on-secondary-container'}`}>
          {team.isOwner ? 'Pemilik' : 'Anggota'}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${team.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-slate-100 text-slate-600'}`}>
          {team.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
        </span>
        {team.isFull && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">Penuh</span>}
      </div>
      <h3 className="mt-3 text-lg font-bold text-light-on-surface">{team.title}</h3>
      <p className="mt-1 text-sm text-light-on-surface-variant">Pemilik: {team.owner.fullName}</p>
      <p className="mt-3 text-sm text-light-on-surface">{capacityText(team)}</p>
      <Link to={`/teams/${team.id}`} className="mt-4 self-start text-sm font-bold text-light-primary hover:underline">
        {team.isOwner ? 'Kelola tim →' : 'Lihat tim →'}
      </Link>
    </article>
  )
}

function TeamSection({ title, teams, emptyText }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
      {teams.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => <TeamCard key={team.id} team={team} />)}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-light-outline-variant bg-white px-5 py-8 text-center text-sm text-light-on-surface-variant">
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
    <div className="min-h-screen bg-light-surface-container-low font-body text-light-on-surface">
      <TeamHeader onLogout={onLogout} />
      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-light-primary">Application &amp; Team Management</p>
          <h1 className="mt-1 font-headline text-headline-lg">Tim saya</h1>
          <p className="mt-1 text-sm text-light-on-surface-variant">Kelola pelamar pada kesempatan milikmu dan lihat tim yang kamu ikuti.</p>
        </div>

        {error && <Alert>{error}</Alert>}

        {loading ? (
          <p className="py-12 text-center text-sm text-light-on-surface-variant">Memuat data tim...</p>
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
    </div>
  )
}
