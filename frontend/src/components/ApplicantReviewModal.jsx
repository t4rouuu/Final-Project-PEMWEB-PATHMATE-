import Alert from './Alert.jsx'
import ApplicationStatusBadge from './ApplicationStatusBadge.jsx'

function formatDateTime(value) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
}

// Sama seperti tampilan level di halaman Profile: BEGINNER -> Beginner.
function formatLevel(level = '') {
  return level.toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())
}

// Hanya tautan http/https yang dijadikan link agar aman dibuka.
function safePortfolioUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-light-on-surface-variant">{title}</h3>
      {children}
    </section>
  )
}

function EmptyText({ children }) {
  return <p className="text-sm italic text-light-on-surface-variant">{children}</p>
}

export default function ApplicantReviewModal({ application, isFull, pending, error, onClose, onApprove, onReject }) {
  const applicant = application.applicant
  const skills = applicant.skills || []
  const portfolioUrl = safePortfolioUrl(applicant.portfolioUrl)
  const canDecide = application.status === 'UNDER_REVIEW'

  function closeIfIdle() {
    if (!pending) onClose()
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeIfIdle()
      }}
    >
      <section
        className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="applicant-review-title"
      >
        <header className="flex items-start justify-between gap-4 border-b border-light-surface-container-high bg-light-surface-container-low px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-bold text-light-on-secondary-container">
              {initials(applicant.fullName)}
            </span>
            <div>
              <h2 id="applicant-review-title" className="text-title-lg font-bold text-light-on-surface">{applicant.fullName}</h2>
              <p className="text-sm text-light-on-surface-variant">
                {applicant.department || 'Jurusan belum diisi'} · Semester {applicant.semester}
              </p>
              <div className="mt-1"><ApplicationStatusBadge status={application.status} /></div>
            </div>
          </div>
          <button type="button" onClick={closeIfIdle} disabled={pending} className="rounded-full px-3 py-1 text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-50" aria-label="Tutup">
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-6 overflow-y-auto px-6 py-5">
          {error && <Alert>{error}</Alert>}

          <Section title="Tentang saya">
            {applicant.bio ? <p className="whitespace-pre-wrap text-sm leading-6">{applicant.bio}</p> : <EmptyText>Pelamar belum menulis bio.</EmptyText>}
          </Section>

          <Section title="Skill">
            {skills.length ? (
              <div className="flex flex-wrap gap-2">
                {skills.map((item) => (
                  <span key={item.skill.id} className="rounded-full bg-light-secondary-container px-3 py-1 text-xs font-semibold text-light-on-secondary-container">
                    {item.skill.name} · {formatLevel(item.level)}
                  </span>
                ))}
              </div>
            ) : (
              <EmptyText>Pelamar belum menambahkan skill.</EmptyText>
            )}
          </Section>

          <Section title="Portofolio">
            {portfolioUrl ? (
              <a href={portfolioUrl} target="_blank" rel="noopener noreferrer" className="break-all text-sm font-semibold text-light-primary hover:underline">
                {portfolioUrl} ↗
              </a>
            ) : (
              <EmptyText>Pelamar belum menambahkan tautan portofolio.</EmptyText>
            )}
          </Section>

          <Section title="Pesan lamaran">
            <p className="text-xs text-light-on-surface-variant">Dikirim {formatDateTime(application.createdAt)}</p>
            {application.message ? (
              <p className="whitespace-pre-wrap rounded-sm bg-light-surface-container-low p-3 text-sm leading-6">{application.message}</p>
            ) : (
              <EmptyText>Pelamar tidak menulis pesan lamaran.</EmptyText>
            )}
          </Section>

          {canDecide && isFull && (
            <p className="rounded-sm bg-amber-50 p-3 text-sm text-amber-900">
              Kuota anggota sudah penuh, sehingga pelamar tidak dapat diterima. Lamaran masih dapat ditolak.
            </p>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-light-surface-container-high px-6 py-4">
          {canDecide ? (
            <>
              <button type="button" onClick={closeIfIdle} disabled={pending} className="rounded-full px-4 py-2 text-sm font-semibold text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-50">
                Review nanti
              </button>
              <button type="button" onClick={onReject} disabled={pending} className="rounded-full border border-light-outline-variant bg-white px-4 py-2 text-sm font-bold text-light-on-surface hover:bg-light-error-container hover:text-light-on-error-container disabled:cursor-not-allowed disabled:opacity-50">
                Tolak
              </button>
              <button
                type="button"
                onClick={onApprove}
                disabled={pending || isFull}
                title={isFull ? 'Kuota anggota sudah penuh' : undefined}
                className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-on-ink hover:bg-light-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? 'Memproses...' : 'Terima'}
              </button>
            </>
          ) : (
            <button type="button" onClick={onClose} className="rounded-full border border-light-outline-variant px-4 py-2 text-sm font-semibold hover:bg-light-surface-container-low">
              Tutup
            </button>
          )}
        </footer>
      </section>
    </div>
  )
}
