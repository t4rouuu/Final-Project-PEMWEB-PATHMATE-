import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import ApplicantReviewModal from '../components/ApplicantReviewModal.jsx'
import ApplicationStatusBadge from '../components/ApplicationStatusBadge.jsx'
import Navbar from '../components/Navbar.jsx'
import { applicationApi, opportunityApi, teamApi } from '../services/api.js'
import { capacityText } from './TeamsPage.jsx'

const activityLabels = {
  APPLICATION_SUBMITTED: 'Lamaran dikirim',
  APPLICATION_REVIEWED: 'Mulai direview',
  APPLICATION_APPROVED: 'Disetujui',
  APPLICATION_REJECTED: 'Ditolak',
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
}

// Mengambil detail tim, lalu daftar pelamar jika pengguna adalah pemilik.
async function fetchTeamData(token, opportunityId) {
  const teamResult = await teamApi.get(token, opportunityId)
  let applications = []
  if (teamResult.data.isOwner) {
    const applicationResult = await opportunityApi.applications(token, opportunityId)
    applications = applicationResult.data || []
  }
  return { team: teamResult.data, applications }
}

// Kartu ringkas: detail lengkap pelamar hanya ditampilkan di modal review.
function ApplicationRow({ application, pendingId, onStartReview, onOpen }) {
  const busy = pendingId !== null
  return (
    <article className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-label text-label-md font-bold text-light-on-secondary-container">
          {initials(application.applicant.fullName)}
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <strong className="font-body text-body-md">{application.applicant.fullName}</strong>
            <ApplicationStatusBadge status={application.status} />
          </div>
          <p className="meta-text">
            {application.applicant.department || 'Jurusan belum diisi'} · Semester {application.applicant.semester} · Dikirim {formatDateTime(application.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 sm:justify-end">
        {application.status === 'PENDING' && (
          <button type="button" disabled={busy} onClick={() => onStartReview(application)} className="btn-primary btn-sm">
            {pendingId === application.id ? 'Memproses...' : 'Mulai review'}
          </button>
        )}
        {application.status === 'UNDER_REVIEW' && (
          <button type="button" disabled={busy} onClick={() => onOpen(application)} className="btn-primary btn-sm">
            Lanjutkan review
          </button>
        )}
        {(application.status === 'APPROVED' || application.status === 'REJECTED') && (
          <button type="button" disabled={busy} onClick={() => onOpen(application)} className="btn-secondary btn-sm">
            Lihat detail
          </button>
        )}
      </div>
    </article>
  )
}

export default function TeamDetailPage({ token, onLogout }) {
  const { opportunityId } = useParams()
  const [team, setTeam] = useState(null)
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingId, setPendingId] = useState(null)
  // Hanya id yang disimpan; data modal selalu diambil dari daftar lamaran terbaru dari server.
  const [reviewingId, setReviewingId] = useState(null)
  const [modalError, setModalError] = useState('')
  // Menyimpan id tim yang sedang dibuka, untuk mengabaikan respons dari halaman tim sebelumnya.
  const activeOpportunityId = useRef(opportunityId)

  useEffect(() => {
    let ignore = false
    activeOpportunityId.current = opportunityId
    async function loadTeam() {
      setLoading(true)
      setError('')
      setActionError('')
      setNotice('')
      setReviewingId(null)
      setTeam(null)
      try {
        const result = await fetchTeamData(token, opportunityId)
        if (ignore) return
        setTeam(result.team)
        setApplications(result.applications)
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
    loadTeam()
    return () => {
      ignore = true
    }
  }, [token, opportunityId])

  // Muat ulang data dari server setelah aksi, supaya tampilan selalu sesuai database.
  // Hasil diabaikan jika pengguna sudah pindah ke halaman tim lain.
  async function refreshTeam(requestedId) {
    const result = await fetchTeamData(token, requestedId)
    if (activeOpportunityId.current !== requestedId) return
    setTeam(result.team)
    setApplications(result.applications)
  }

  // Mulai review: ubah PENDING -> UNDER_REVIEW di server, lalu buka modal.
  async function startReview(application) {
    if (pendingId !== null) return
    const requestedId = opportunityId
    const name = application.applicant.fullName
    setPendingId(application.id)
    setActionError('')
    setNotice('')
    try {
      await applicationApi.updateStatus(token, application.id, 'UNDER_REVIEW')
    } catch (requestError) {
      setPendingId(null)
      if (requestError.status === 401) return onLogout()
      if (activeOpportunityId.current !== requestedId) return
      setActionError(requestError.message || 'Review gagal dimulai.')
      if (requestError.status === 409 || requestError.status === 404) await refreshTeam(requestedId).catch(() => {})
      return
    }

    // Status sudah tersimpan di server. Kegagalan setelah ini hanya kegagalan memuat ulang data.
    try {
      await refreshTeam(requestedId)
      if (activeOpportunityId.current !== requestedId) return
      setNotice(`Lamaran ${name} mulai direview.`)
      setModalError('')
      setReviewingId(application.id)
    } catch (requestError) {
      if (requestError.status === 401) return onLogout()
      if (activeOpportunityId.current !== requestedId) return
      setActionError(`Review untuk ${name} sudah dimulai, tetapi data terbaru gagal dimuat: ${requestError.message} Muat ulang halaman.`)
    } finally {
      setPendingId(null)
    }
  }

  // Membuka modal tanpa mengubah status (Lanjutkan review / Lihat detail).
  function openReview(application) {
    setModalError('')
    setReviewingId(application.id)
  }

  function closeReview() {
    setReviewingId(null)
    setModalError('')
  }

  // Terima atau tolak dari dalam modal, memakai endpoint transaksi M2.
  async function decide(application, status) {
    if (pendingId !== null) return
    const requestedId = opportunityId
    const name = application.applicant.fullName
    const question = status === 'APPROVED'
      ? `Terima ${name} sebagai anggota tim? Keputusan ini tidak dapat dibatalkan.`
      : `Tolak lamaran ${name}? Keputusan ini tidak dapat dibatalkan.`
    if (!window.confirm(question)) return

    setPendingId(application.id)
    setModalError('')
    setActionError('')
    setNotice('')
    try {
      await applicationApi.updateStatus(token, application.id, status)
    } catch (requestError) {
      setPendingId(null)
      if (requestError.status === 401) return onLogout()
      if (activeOpportunityId.current !== requestedId) return
      // Modal tetap terbuka dan menampilkan pesan dari API.
      setModalError(requestError.message || 'Status lamaran gagal diubah.')
      if (requestError.status === 409 || requestError.status === 404) await refreshTeam(requestedId).catch(() => {})
      return
    }

    // Keputusan sudah tersimpan di server: tutup modal dan tampilkan pesan berhasil.
    const successMessage = status === 'APPROVED' ? `${name} diterima dan ditambahkan ke tim.` : `Lamaran ${name} ditolak.`
    if (activeOpportunityId.current === requestedId) {
      setReviewingId(null)
      setNotice(successMessage)
    }
    try {
      await refreshTeam(requestedId)
    } catch (requestError) {
      if (requestError.status === 401) return onLogout()
      if (activeOpportunityId.current !== requestedId) return
      setActionError(`${successMessage} Namun data terbaru gagal dimuat: ${requestError.message} Muat ulang halaman.`)
    } finally {
      setPendingId(null)
    }
  }

  const reviewingApplication = applications.find((application) => application.id === reviewingId)

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container">
        <Link to="/teams" className="back-link">
          ← Kembali ke daftar tim
        </Link>

        {loading && <p className="loading-text">Memuat data tim...</p>}
        {!loading && error && <Alert>{error}</Alert>}

        {!loading && team && (
          <>
            <section className="grid items-stretch gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm sm:p-7 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md text-light-on-secondary-container">PENGELOLAAN TIM &amp; LAMARAN</span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant">{team.isOwner ? 'TAMPILAN PEMILIK' : 'TAMPILAN ANGGOTA'}</span>
                </div>
                <div>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <span className="chip">{team.category}</span>
                    <span className={`rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${team.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>{team.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}</span>
                    {team.isFull && <span className="rounded-full bg-warning-container px-2.5 py-0.5 font-label text-label-md font-bold text-on-warning-container">Penuh</span>}
                  </div>
                  <h1 className="font-headline text-headline-lg">{team.title}</h1>
                  <p className="mt-2 font-body text-body-md text-light-on-surface-variant">Pemilik: {team.owner.fullName}</p>
                </div>
              </div>
              <div className="flex flex-col justify-between gap-4 rounded-xl bg-light-primary-container p-6 text-white shadow-md sm:p-7 lg:col-span-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-label text-label-md text-light-on-primary-container">KAPASITAS TIM</span>
                  <span className="rounded-full bg-success-container px-3 py-0.5 font-label text-label-md text-on-success-container">{team.isFull ? 'PENUH' : team.status === 'OPEN' ? 'DIBUKA' : 'DITUTUP'}</span>
                </div>
                <div>
                  <p className="font-headline text-headline-md">{team.maxMembers === null ? 'Slot tidak dibatasi' : `${team.approvedCount} / ${team.maxMembers} terisi`}</p>
                  <p className="mt-1 font-mono text-mono-md text-light-on-primary-container">{capacityText(team)}</p>
                </div>
                {team.maxMembers !== null && (
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
                    <div className="h-full rounded-full bg-success-container transition-all" style={{ width: `${Math.min((team.approvedCount / team.maxMembers) * 100, 100)}%` }} />
                  </div>
                )}
                <p className="font-body text-body-sm text-light-on-primary-container">Ukuran tim: {team.roster.length} orang. Pemilik tidak memakai slot.</p>
              </div>
            </section>

            {actionError && <Alert>{actionError}</Alert>}
            {notice && <Alert success>{notice}</Alert>}

            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <div className="flex flex-col gap-6">
                {team.isOwner && (
                  <section className="card overflow-hidden">
                    <div className="card-header">
                      <h2 className="section-title">Lamaran masuk</h2>
                      <span className="font-body text-body-md text-light-on-surface-variant">{applications.length} lamaran</span>
                    </div>
                    {team.isFull && (
                      <p className="border-b border-light-surface-container-high bg-amber-50 px-6 py-3 font-body text-body-md text-amber-900">
                        Kuota anggota sudah penuh. Lamaran yang tersisa masih dapat direview atau ditolak, tetapi tidak dapat diterima.
                      </p>
                    )}
                    {applications.length ? (
                      <div className="divide-y divide-light-surface-container-high">
                        {applications.map((application) => (
                          <ApplicationRow key={application.id} application={application} pendingId={pendingId} onStartReview={startReview} onOpen={openReview} />
                        ))}
                      </div>
                    ) : (
                      <p className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant">Belum ada mahasiswa yang melamar.</p>
                    )}
                  </section>
                )}

                {team.isOwner && (
                  <section className="card overflow-hidden">
                    <div className="border-b border-light-surface-container-high bg-light-surface-container-low px-6 py-4">
                      <h2 className="section-title">Riwayat aktivitas</h2>
                      <p className="meta-text">Menampilkan maksimal {team.activityLogLimit} aktivitas terbaru.</p>
                    </div>
                    {team.activityLogs.length ? (
                      <ol className="divide-y divide-light-surface-container-high">
                        {team.activityLogs.map((log) => (
                          <li key={log.id} className="flex flex-col gap-0.5 px-6 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-label text-label-md font-bold uppercase tracking-wide text-light-primary">{activityLabels[log.action] || log.action}</span>
                              <time className="meta-text" dateTime={log.createdAt}>{formatDateTime(log.createdAt)}</time>
                            </div>
                            <p className="font-body text-body-md">{log.description}</p>
                            <p className="meta-text">Oleh {log.user.fullName}</p>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant">Belum ada aktivitas untuk kesempatan ini.</p>
                    )}
                  </section>
                )}

                {!team.isOwner && (
                  <section className="card p-6">
                    <h2 className="section-title">Tentang kesempatan</h2>
                    <p className="mt-2 whitespace-pre-wrap font-body text-body-md leading-6 text-light-on-surface">{team.description}</p>
                  </section>
                )}
              </div>

              <section className="card h-fit overflow-hidden">
                <div className="card-header">
                  <h2 className="section-title">Anggota tim</h2>
                  <span className="font-body text-body-md text-light-on-surface-variant">{team.roster.length} orang</span>
                </div>
                <ul className="flex flex-col gap-3 p-6">
                  {team.roster.map((entry) => (
                    <li key={`${entry.role}-${entry.user.id}`} className="flex items-center gap-3 rounded-sm border border-light-surface-container-high bg-light-surface-container-low p-3">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-label text-label-md font-bold ${entry.role === 'OWNER' ? 'bg-light-primary-container text-white' : 'bg-light-secondary-container text-light-on-secondary-container'}`}>
                        {initials(entry.user.fullName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-body text-body-md font-semibold">{entry.user.fullName}</p>
                        <p className="meta-text truncate">{entry.user.department || 'Jurusan belum diisi'}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${entry.role === 'OWNER' ? 'bg-light-primary text-white' : 'bg-success-container text-on-success-container'}`}>
                        {entry.role === 'OWNER' ? 'Pemilik' : 'Anggota'}
                      </span>
                    </li>
                  ))}
                </ul>
                {team.roster.length === 1 && (
                  <p className="px-6 pb-6 font-body text-body-md text-light-on-surface-variant">Belum ada pelamar yang diterima.</p>
                )}
              </section>
            </div>
          </>
        )}
      </main>
      <AppFooter />

      {team?.isOwner && reviewingApplication && (
        <ApplicantReviewModal
          application={reviewingApplication}
          isFull={team.isFull}
          pending={pendingId !== null}
          error={modalError}
          onClose={closeReview}
          onApprove={() => decide(reviewingApplication, 'APPROVED')}
          onReject={() => decide(reviewingApplication, 'REJECTED')}
        />
      )}
    </div>
  )
}
