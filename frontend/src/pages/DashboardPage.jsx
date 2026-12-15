import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import ApplicationStatusBadge, { applicationStatusLabels } from '../components/ApplicationStatusBadge.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import { dashboardApi } from '../services/api.js'
import { ProgressBar, formatDate } from './GoalsPage.jsx'

const REFRESH_INTERVAL_MS = 30000
const emptyFilters = { category: '', status: '' }

const statusBarClasses = {
  PENDING: 'bg-amber-400',
  UNDER_REVIEW: 'bg-light-primary-container',
  APPROVED: 'bg-emerald-500',
  REJECTED: 'bg-light-error',
}

const activityLabels = {
  APPLICATION_SUBMITTED: 'Lamaran dikirim',
  APPLICATION_REVIEWED: 'Lamaran direview',
  APPLICATION_APPROVED: 'Lamaran diterima',
  APPLICATION_REJECTED: 'Lamaran ditolak',
}

const skillLevelLabels = { BEGINNER: 'Pemula', INTERMEDIATE: 'Menengah', ADVANCED: 'Mahir' }

const cardClass = 'card overflow-hidden'
const cardHeaderClass = 'card-header'
const selectClass = 'form-input w-auto rounded-full py-1.5'

function formatDateTime(value) {
  return new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function percent(count, total) {
  return total === 0 ? 0 : Math.round((count / total) * 100)
}

function MetricCard({ label, value, note, icon, highlight = false }) {
  return (
    <article className={`flex flex-col justify-between gap-4 rounded-md p-5 shadow-sm ${highlight ? 'relative overflow-hidden bg-light-primary-container text-white' : 'card'}`}>
      {highlight && <svg aria-hidden="true" className="pointer-events-none absolute -bottom-8 -right-6 h-28 w-28 text-white opacity-10" viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="45" fill="currentColor" /></svg>}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <h2 className={`font-label text-label-lg font-semibold ${highlight ? 'text-light-on-primary-container' : 'text-light-on-surface-variant'}`}>{label}</h2>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${highlight ? 'bg-white/15 text-white' : 'bg-light-surface-container text-light-primary'}`}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{icon}</span>
        </span>
      </div>
      <p className={`relative z-10 font-headline text-headline-lg tabular-nums ${highlight ? 'text-white' : 'text-light-on-surface'}`}>{value}</p>
      {note && <p className={`relative z-10 font-body text-body-sm ${highlight ? 'text-light-on-primary-container' : 'text-light-on-surface-variant'}`}>{note}</p>}
    </article>
  )
}

function EmptyText({ children }) {
  return <p className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant">{children}</p>
}

function Overview({ overview }) {
  return (
    <section aria-label="Ringkasan pribadi" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard highlight icon="explore" label="Kesempatan dibuka" value={overview.openOpportunities} note="Status dibuka dan tenggat belum lewat" />
      <MetricCard icon="send" label="Lamaran saya" value={overview.myApplications} note="Semua lamaran yang pernah dikirim" />
      <MetricCard icon="groups" label="Tim aktif" value={overview.activeTeams} note="Tim yang kamu kelola atau ikuti" />
      <article className="card flex flex-col justify-between gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-label text-label-lg font-semibold text-light-on-surface-variant">Penyelesaian tugas</h2>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success-container text-on-success-container">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
          </span>
        </div>
        <p className="font-headline text-headline-lg tabular-nums text-light-on-surface">{overview.taskCompletionRate}%</p>
        <ProgressBar progress={overview.taskCompletionRate} />
        <p className="meta-text">{overview.completedTasks} dari {overview.totalTasks} tugas selesai</p>
      </article>
    </section>
  )
}

function ApplicationReport({ report, options, filters, onFilterChange, onReset }) {
  const { byStatus, byCategory, total, recent } = report
  const maxCategory = Math.max(1, ...byCategory.map((item) => item.count))
  const filtered = Boolean(filters.category || filters.status)

  return (
    <section aria-label="Laporan lamaran" className={cardClass}>
      <div className={`${cardHeaderClass} flex-wrap`}>
        <div>
          <h2 className="section-title">Laporan lamaran saya</h2>
          <p className="meta-text">Filter hanya berlaku untuk bagian ini.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter kategori" value={filters.category} onChange={(event) => onFilterChange('category', event.target.value)} className={selectClass}>
            <option value="">Semua kategori</option>
            {filters.category && !options.categories.includes(filters.category) && <option value={filters.category}>{filters.category}</option>}
            {options.categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          <select aria-label="Filter status" value={filters.status} onChange={(event) => onFilterChange('status', event.target.value)} className={selectClass}>
            <option value="">Semua status</option>
            {options.statuses.map((status) => (
              <option key={status} value={status}>{applicationStatusLabels[status] || status}</option>
            ))}
          </select>
          <button type="button" onClick={onReset} disabled={!filtered} className="btn-secondary btn-sm">
            Reset filter
          </button>
        </div>
      </div>

      <div className="grid gap-6 p-6 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h3 className="font-body text-body-md font-semibold">Status lamaran</h3>
            <span className="meta-text tabular-nums">{total} lamaran</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-light-surface-container-high" aria-hidden="true">
            {options.statuses.map((status) =>
              byStatus[status] ? <div key={status} className={`progress-fill ${statusBarClasses[status]}`} style={{ width: `${percent(byStatus[status], total)}%` }} /> : null,
            )}
          </div>
          <ul className="flex flex-col gap-2">
            {options.statuses.map((status) => (
              <li key={status} className="flex items-center justify-between gap-2 font-body text-body-md">
                <span className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${statusBarClasses[status]}`} aria-hidden="true" />
                  {applicationStatusLabels[status] || status}
                </span>
                <span className="tabular-nums text-light-on-surface-variant">
                  {byStatus[status]} ({percent(byStatus[status], total)}%)
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="font-body text-body-md font-semibold">Lamaran per kategori</h3>
          {byCategory.length ? (
            <ul className="flex flex-col gap-2.5">
              {byCategory.map((item) => (
                <li key={item.category} className="flex flex-col gap-1">
                  <div className="flex justify-between gap-2 font-body text-body-md">
                    <span className="truncate">{item.category}</span>
                    <span className="tabular-nums text-light-on-surface-variant">{item.count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-light-surface-container-high">
                    <div className="progress-fill h-full rounded-full bg-light-primary" style={{ width: `${(item.count / maxCategory) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-body text-body-md text-light-on-surface-variant">Tidak ada lamaran yang cocok.</p>
          )}
        </div>
      </div>

      <div className="border-t border-light-surface-container-high">
        <div className="flex items-center justify-between gap-2 px-6 pt-4">
          <h3 className="font-body text-body-md font-semibold">Lamaran terbaru</h3>
          <Link to="/opportunities" className="btn-link">Cari kesempatan →</Link>
        </div>
        {recent.length ? (
          <div className="overflow-x-auto">
            <table className="mt-2 w-full border-collapse text-left font-body text-body-md">
              <thead className="border-b border-light-outline-variant font-label text-label-md uppercase tracking-wide text-light-on-surface-variant">
                <tr>
                  <th scope="col" className="px-6 py-2.5 font-semibold">Kesempatan</th>
                  <th scope="col" className="px-6 py-2.5 font-semibold">Kategori</th>
                  <th scope="col" className="px-6 py-2.5 font-semibold">Tanggal melamar</th>
                  <th scope="col" className="px-6 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-surface-container-high">
                {recent.map((application) => (
                  <tr key={application.id}>
                    <td className="px-6 py-3 font-semibold">{application.opportunity.title}</td>
                    <td className="px-6 py-3 text-light-on-surface-variant">{application.opportunity.category}</td>
                    <td className="px-6 py-3 tabular-nums text-light-on-surface-variant">{formatDateTime(application.createdAt)}</td>
                    <td className="px-6 py-3"><ApplicationStatusBadge status={application.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {total > recent.length && (
              <p className="meta-text px-6 pb-4 pt-2">Menampilkan {recent.length} dari {total} lamaran yang cocok.</p>
            )}
          </div>
        ) : (
          <EmptyText>{filtered ? 'Tidak ada lamaran yang cocok dengan filter.' : 'Kamu belum mengirim lamaran.'}</EmptyText>
        )}
      </div>
    </section>
  )
}

function GoalsCard({ goals, totalGoals }) {
  return (
    <section aria-label="Goal aktif" className={cardClass}>
      <div className={cardHeaderClass}>
        <h2 className="section-title">Goal terbaru</h2>
        <Link to="/goals" className="btn-link">Perencana goal →</Link>
      </div>
      {goals.length ? (
        <ul className="divide-y divide-light-surface-container-high">
          {goals.map((goal) => (
            <li key={goal.id} className="flex flex-col gap-2 px-6 py-4">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/goals/${goal.id}`} className="font-body text-body-md font-semibold hover:text-light-primary hover:underline">{goal.title}</Link>
                <span className="chip shrink-0 tabular-nums">{goal.progress}%</span>
              </div>
              <ProgressBar progress={goal.progress} />
              <p className="meta-text">
                {goal.completedTasks}/{goal.totalTasks} tugas · {formatDate(goal.deadline)}
                {goal.opportunity ? ` · ${goal.opportunity.title}` : ''}
              </p>
            </li>
          ))}
          {totalGoals > goals.length && (
            <li className="meta-text px-6 py-3">Menampilkan {goals.length} dari {totalGoals} goal.</li>
          )}
        </ul>
      ) : (
        <EmptyText>Belum ada goal. Buat goal di Goal Planner.</EmptyText>
      )}
    </section>
  )
}

function ActivityCard({ activities }) {
  return (
    <section aria-label="Aktivitas terbaru" className={cardClass}>
      <div className={cardHeaderClass}>
        <h2 className="section-title">Aktivitas terbaru</h2>
        <Link to="/teams" className="btn-link">Tim saya →</Link>
      </div>
      {activities.length ? (
        <ul className="divide-y divide-light-surface-container-high">
          {activities.map((activity) => (
            <li key={activity.id} className="flex flex-col gap-0.5 px-6 py-3">
              <span className="font-label text-label-md font-bold uppercase tracking-wide text-light-primary">{activityLabels[activity.action] || activity.action}</span>
              <span className="font-body text-body-md">{activity.description}</span>
              <span className="meta-text">{activity.opportunity.title} · {formatDateTime(activity.createdAt)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyText>Belum ada aktivitas.</EmptyText>
      )}
    </section>
  )
}

function SkillsCard({ skills }) {
  return (
    <section aria-label="Skill saya" className={cardClass}>
      <div className={cardHeaderClass}>
        <h2 className="section-title">Skill saya</h2>
        <Link to="/profile" className="btn-link">Profil →</Link>
      </div>
      {skills.length ? (
        <ul className="flex flex-wrap gap-2 p-6">
          {skills.map((skill) => (
            <li key={skill.id} className="rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md font-semibold text-light-on-secondary-container">
              {skill.name} <span className="font-normal">· {skillLevelLabels[skill.level] || skill.level}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyText>Belum ada skill. Tambahkan di halaman Profil.</EmptyText>
      )}
    </section>
  )
}

export default function DashboardPage({ token, onLogout }) {
  const [data, setData] = useState(null)
  const [filters, setFilters] = useState(emptyFilters)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const latestRequest = useRef(0)
  const inFlight = useRef(false)

  // Setiap permintaan diberi nomor; hanya respons terbaru yang boleh mengubah tampilan.
  const load = useCallback(
    async (background) => {
      if (background && inFlight.current) return
      const requestId = ++latestRequest.current
      inFlight.current = true
      setRefreshing(true)
      try {
        const result = await dashboardApi.get(token, filters)
        if (requestId !== latestRequest.current) return
        setData(result.data)
        setError('')
        setLastUpdated(new Date())
      } catch (requestError) {
        if (requestId !== latestRequest.current) return
        if (requestError.status === 401) {
          onLogout()
          return
        }
        // Data lama tetap ditampilkan bila penyegaran gagal.
        setError(requestError.message || 'Dashboard gagal dimuat.')
      } finally {
        if (requestId === latestRequest.current) {
          inFlight.current = false
          setRefreshing(false)
          setLoading(false)
        }
      }
    },
    [token, filters, onLogout],
  )

  useEffect(() => {
    load(false)
  }, [load])

  useEffect(() => {
    const timer = setInterval(() => load(true), REFRESH_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [load])

  // Abaikan respons yang datang setelah halaman ditinggalkan.
  useEffect(
    () => () => {
      latestRequest.current += 1
    },
    [],
  )

  function changeFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }))
  }

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container">
        <section className="grid items-stretch gap-4 lg:grid-cols-12" aria-label="Ringkasan dashboard">
          <div className="relative overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm lg:col-span-7 sm:p-8">
            <svg aria-hidden="true" className="pointer-events-none absolute -bottom-12 -right-12 h-64 w-64 text-light-surface-container" viewBox="0 0 200 200" fill="none">
              <circle cx="120" cy="120" r="90" fill="currentColor" />
              <circle cx="150" cy="70" r="45" fill="currentColor" opacity=".6" />
            </svg>
            <div className="relative z-10 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="self-start rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md text-light-on-secondary-container">
                  #01 PUSAT AKTIVITAS MAHASISWA
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="meta-text" aria-live="polite">
                    {refreshing ? 'Memperbarui...' : lastUpdated ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID')}` : ''}
                  </span>
                  <button type="button" onClick={() => load(false)} disabled={refreshing} className="btn-secondary btn-sm">
                    Muat ulang
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <h1 className="font-headline text-4xl text-light-on-surface sm:text-display-lg">
                  {data?.user?.fullName ? `Halo, ${data.user.fullName}` : 'Selamat datang kembali'}
                </h1>
                <p className="max-w-xl font-body text-body-lg text-light-on-surface-variant">
                  Pantau lamaran aktif, pembaruan tim, dan target persiapanmu dalam satu tempat.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/opportunities" className="btn-primary">
                  Jelajahi kesempatan
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </Link>
                <Link to="/goals" className="btn-secondary">
                  Buka perencana goal
                </Link>
              </div>
            </div>
          </div>
          <div className="relative min-h-[220px] overflow-hidden rounded-xl bg-light-primary p-6 shadow-md lg:col-span-5">
            <div className="absolute inset-0 bg-gradient-to-br from-light-primary via-light-primary-container to-ink" />
            <svg aria-hidden="true" className="absolute -bottom-16 -right-10 h-64 w-64 text-light-surface-container opacity-30" viewBox="0 0 200 200" fill="none">
              <circle cx="120" cy="120" r="90" fill="currentColor" />
              <circle cx="150" cy="70" r="45" fill="currentColor" opacity=".6" />
            </svg>
            <div className="relative z-10 flex h-full flex-col justify-between gap-8 text-white">
              <span className="self-start rounded-full bg-light-surface-container-lowest px-3 py-1 font-label text-label-md text-light-on-surface">
                SOROTAN TIM
              </span>
              <div className="flex flex-col gap-2">
                <p className="font-mono text-mono-md text-light-on-primary-container">{data?.overview.activeTeams || 0} TIM AKTIF</p>
                <h2 className="font-headline text-headline-md">Bangun tim, selesaikan target, raih kesempatan.</h2>
                <Link to="/teams" className="mt-1 self-start font-label text-label-lg text-white underline underline-offset-4">
                  Kelola tim →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {error && <Alert>{error}</Alert>}

        {loading && !data ? (
          <p className="loading-text">Memuat dashboard...</p>
        ) : data && (
          <>
            <Overview overview={data.overview} />
            <div className="grid items-start gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-6 lg:col-span-8">
                <ApplicationReport
                  report={data.applicationReport}
                  options={data.filterOptions}
                  filters={filters}
                  onFilterChange={changeFilter}
                  onReset={() => setFilters(emptyFilters)}
                />
                <GoalsCard goals={data.goals} totalGoals={data.overview.totalGoals} />
              </div>
              <div className="flex flex-col gap-6 lg:col-span-4">
                <ActivityCard activities={data.recentActivity} />
                <SkillsCard skills={data.skills} />
              </div>
            </div>
          </>
        )}
      </main>
      <AppFooter />
    </div>
  )
}
