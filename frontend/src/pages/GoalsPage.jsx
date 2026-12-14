import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import { goalApi } from '../services/api.js'

const inputClass = 'form-input'

// Tenggat disimpan sebagai akhir hari UTC, jadi ditampilkan dalam zona UTC agar tanggal tidak bergeser.
export function formatDate(value) {
  if (!value) return 'Tanpa tenggat'
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function toDateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : ''
}

export function ProgressBar({ progress }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-light-surface-container-high" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-light-primary transition-all" style={{ width: `${progress}%` }} />
    </div>
  )
}

export function FieldError({ errors, name }) {
  if (!errors?.[name]?.length) return null
  return <p className="form-error">{errors[name][0]}</p>
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className="modal-panel max-w-lg">
        <div className="flex items-start justify-between gap-3">
          <h2 className="section-title">{title}</h2>
          <button type="button" onClick={onClose} className="modal-close" aria-label="Tutup">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  )
}

function GoalFormModal({ token, goal, options, onClose, onSaved, onLogout }) {
  const [form, setForm] = useState({
    title: goal?.title || '',
    description: goal?.description || '',
    deadline: toDateInput(goal?.deadline),
    opportunityId: goal?.opportunityId || '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Kesempatan yang sudah tertaut tetap ditampilkan walau tidak ada di daftar pilihan.
  const linkedMissing = goal?.opportunity && !options.some((option) => option.id === goal.opportunity.id)

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (!form.title.trim()) {
      setErrors({ title: ['Judul wajib diisi.'] })
      return
    }
    setSaving(true)
    setErrors({})
    setError('')
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      deadline: form.deadline || null,
      opportunityId: form.opportunityId || null,
    }
    try {
      if (goal) await goalApi.update(token, goal.id, payload)
      else await goalApi.create(token, payload)
      onSaved()
    } catch (requestError) {
      if (requestError.status === 401) {
        onLogout()
        return
      }
      setErrors(requestError.fieldErrors || {})
      setError(requestError.message || 'Goal gagal disimpan.')
      setSaving(false)
    }
  }

  return (
    <Modal title={goal ? 'Ubah goal' : 'Buat goal baru'} onClose={saving ? () => {} : onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <label className="form-label">
          <span>Judul *</span>
          <input name="title" value={form.title} onChange={update} maxLength={160} className={inputClass} placeholder="Contoh: Juara lomba UI/UX" />
          <FieldError errors={errors} name="title" />
        </label>
        <label className="form-label">
          <span>Deskripsi</span>
          <textarea name="description" value={form.description} onChange={update} maxLength={5000} rows={4} className={inputClass} />
          <FieldError errors={errors} name="description" />
        </label>
        <label className="form-label">
          <span>Tenggat</span>
          <input type="date" name="deadline" value={form.deadline} onChange={update} className={inputClass} />
          <FieldError errors={errors} name="deadline" />
        </label>
        <label className="form-label">
          <span>Tautkan ke kesempatan</span>
          <select name="opportunityId" value={form.opportunityId} onChange={update} className={inputClass}>
            <option value="">Tidak ditautkan</option>
            {linkedMissing && <option value={goal.opportunity.id}>{goal.opportunity.title}</option>}
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}{option.status === 'CLOSED' ? ' (ditutup)' : ''}
              </option>
            ))}
          </select>
          <FieldError errors={errors} name="opportunityId" />
        </label>
        <div className="form-actions">
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
            Batal
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function GoalCard({ goal, onEdit, onDelete, deleting }) {
  return (
    <article className="card group flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg">
      <header className="flex items-start justify-between gap-3 border-b border-light-surface-container-high bg-light-surface-container-low px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-primary">
            <span className="material-symbols-outlined" aria-hidden="true">flag</span>
          </span>
          <div className="min-w-0">
            <span className="font-label text-label-md font-semibold uppercase tracking-wide text-light-primary">
              {goal.opportunity ? 'Goal terkait kesempatan' : 'Goal pribadi'}
            </span>
            <h3 className="mt-1 line-clamp-2 font-body text-title-lg font-semibold text-light-on-surface">{goal.title}</h3>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-light-surface-container px-2.5 py-1 font-mono text-mono-md font-semibold tabular-nums text-light-primary">{goal.progress}%</span>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-5">
        {goal.description && <p className="line-clamp-2 whitespace-pre-line font-body text-body-md text-light-on-surface-variant">{goal.description}</p>}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 font-body text-body-sm text-light-on-surface-variant">
            <span>Progres tugas</span>
            <span className="tabular-nums">{goal.completedTasks} dari {goal.totalTasks} selesai</span>
          </div>
          <ProgressBar progress={goal.progress} />
        </div>
        <div className="grid gap-2 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3.5">
          <p className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant">
            <span className="material-symbols-outlined text-base text-light-primary" aria-hidden="true">event</span>
            <span>Tenggat: <strong className="font-semibold text-light-on-surface">{formatDate(goal.deadline)}</strong></span>
          </p>
          <p className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant">
            <span className="material-symbols-outlined text-base text-light-primary" aria-hidden="true">explore</span>
            <span className="line-clamp-1">Kesempatan: <strong className="font-semibold text-light-on-surface">{goal.opportunity ? `${goal.opportunity.title}${goal.opportunity.status === 'CLOSED' ? ' (ditutup)' : ''}` : 'Tidak ditautkan'}</strong></span>
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-light-surface-container-high pt-3">
          <Link to={`/goals/${goal.id}`} className="btn-link">
            Lihat tugas →
          </Link>
          <button type="button" onClick={() => onEdit(goal)} className="btn-link ml-auto">
            Ubah
          </button>
          <button type="button" onClick={() => onDelete(goal)} disabled={deleting} className="btn-link-danger">
            {deleting ? 'Menghapus...' : 'Hapus'}
          </button>
        </div>
      </div>
    </article>
  )
}

export default function GoalsPage({ token, onLogout }) {
  const [goals, setGoals] = useState([])
  const [options, setOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(null) // null = tertutup, {} = goal baru, goal = ubah
  const [deletingId, setDeletingId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [goalResult, optionResult] = await Promise.all([goalApi.list(token), goalApi.opportunityOptions(token)])
        if (ignore) return
        setGoals(goalResult.data || [])
        setOptions(optionResult.data || [])
      } catch (requestError) {
        if (ignore) return
        if (requestError.status === 401) {
          onLogout()
          return
        }
        setError(requestError.message || 'Data goal gagal dimuat.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [token, reloadKey])

  function handleSaved() {
    setNotice(editing?.id ? 'Goal berhasil diperbarui.' : 'Goal berhasil dibuat.')
    setEditing(null)
    setReloadKey((key) => key + 1)
  }

  async function handleDelete(goal) {
    if (deletingId) return
    if (!window.confirm(`Hapus goal "${goal.title}" beserta seluruh tugasnya?`)) return
    setDeletingId(goal.id)
    setError('')
    setNotice('')
    try {
      await goalApi.remove(token, goal.id)
      setNotice('Goal berhasil dihapus.')
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      if (requestError.status === 401) {
        onLogout()
        return
      }
      setError(requestError.message || 'Goal gagal dihapus.')
    } finally {
      setDeletingId('')
    }
  }

  const totalTasks = goals.reduce((sum, goal) => sum + goal.totalTasks, 0)
  const completedTasks = goals.reduce((sum, goal) => sum + goal.completedTasks, 0)
  const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container">
        <section aria-label="Ringkasan goal" className="grid items-stretch gap-6 lg:grid-cols-12">
          <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-xl bg-light-primary-container p-6 text-white shadow-md sm:p-8 lg:col-span-7">
            <svg aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-10 h-64 w-64 text-white opacity-10" viewBox="0 0 200 200" fill="none">
              <circle cx="110" cy="110" r="88" fill="currentColor" />
              <circle cx="150" cy="60" r="44" fill="currentColor" />
            </svg>
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-white px-3 py-1 font-label text-label-md text-light-primary">PERENCANA PERTUMBUHAN DIRI</span>
              <span className="font-mono text-mono-md text-light-on-primary-container">{goals.length} GOAL AKTIF</span>
            </div>
            <div className="relative z-10">
              <h1 className="font-headline text-4xl sm:text-display-lg">Rencanakan progresmu, langkah demi langkah</h1>
              <p className="mt-2 max-w-xl font-body text-body-lg text-light-on-primary-container">
                Pecah persiapan kompetisi dan target pribadi menjadi tugas yang bisa ditindaklanjuti.
              </p>
            </div>
            <div className="relative z-10 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 font-label text-label-md text-light-on-primary-container">
                <span>Penyelesaian seluruh tugas</span>
                <span className="font-mono tabular-nums">{completedTasks}/{totalTasks} tugas · {completionRate}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-success-container transition-all" style={{ width: `${completionRate}%` }} />
              </div>
            </div>
          </div>
          <section className="card flex flex-col justify-between lg:col-span-5">
            <header className="card-header">
              <h2 className="font-body text-title-lg font-semibold">Fokus &amp; ringkasan</h2>
              <span className="chip">{totalTasks - completedTasks} tugas tersisa</span>
            </header>
            <div className="flex flex-col gap-5 p-6">
              <div className="grid grid-cols-3 gap-3">
                {[
                  [goals.length, 'Goal aktif'],
                  [completedTasks, 'Tugas selesai'],
                  [totalTasks - completedTasks, 'Tugas tersisa'],
                ].map(([value, label]) => (
                  <div key={label} className="flex flex-col gap-1 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
                    <span className="font-headline text-headline-md tabular-nums text-light-primary">{value}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">{label}</span>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => { setNotice(''); setEditing({}) }} className="btn-primary w-full">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                Buat goal baru
              </button>
            </div>
          </section>
        </section>

        {notice && <Alert success>{notice}</Alert>}
        {error && <Alert>{error}</Alert>}

        {loading ? (
          <p className="loading-text">Memuat goal...</p>
        ) : goals.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} onEdit={(item) => { setNotice(''); setEditing(item) }} onDelete={handleDelete} deleting={deletingId === goal.id} />
            ))}
          </div>
        ) : (
          !error && (
            <p className="empty-state">
              Belum ada goal. Buat goal pertamamu untuk mulai merencanakan.
            </p>
          )
        )}
      </main>
      <AppFooter />

      {editing && (
        <GoalFormModal
          token={token}
          goal={editing.id ? editing : null}
          options={options}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
          onLogout={onLogout}
        />
      )}
    </div>
  )
}
