import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import Navbar from '../components/Navbar.jsx'
import { teamApi } from '../services/api.js'

export function capacityText(team) {
  if (team.maxMembers === null) return `${team.approvedCount} anggota diterima · slot tidak dibatasi`
  return `${team.approvedCount}/${team.maxMembers} slot terisi · ${team.remainingSlots} tersisa`
}

function TeamCard({ team }) {
  return (
    <article className="card flex flex-col p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip">{team.category}</span>
        <span className={`rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${team.isOwner ? 'bg-light-primary text-white' : 'bg-light-secondary-container text-light-on-secondary-container'}`}>
          {team.isOwner ? 'Pemilik' : 'Anggota'}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${team.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
          {team.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
        </span>
        {team.isFull && <span className="rounded-full px-2.5 py-0.5 font-label text-label-md font-bold bg-amber-100 text-amber-900">Penuh</span>}
      </div>
      <h3 className="card-title mt-3">{team.title}</h3>
      <p className="mt-1 font-body text-body-md text-light-on-surface-variant">Pemilik: {team.owner.fullName}</p>
      <p className="mt-3 font-body text-body-md text-light-on-surface">{capacityText(team)}</p>
      <Link to={`/teams/${team.id}`} className="btn-link mt-4 self-start">
        {team.isOwner ? 'Kelola tim →' : 'Lihat tim →'}
      </Link>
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
        <div className="page-header">
          <div>
          <p className="page-eyebrow">Teams</p>
            <h1 className="page-title">Tim saya</h1>
            <p className="page-description">Kelola pelamar pada kesempatan milikmu dan lihat tim yang kamu ikuti.</p>
          </div>
        </div>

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
    </div>
  )
}
