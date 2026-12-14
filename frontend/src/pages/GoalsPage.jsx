import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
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
    <article className="card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="card-title">{goal.title}</h3>
        <span className="chip shrink-0 tabular-nums">{goal.progress}%</span>
      </div>
      {goal.description && <p className="line-clamp-3 whitespace-pre-line font-body text-body-md text-light-on-surface-variant">{goal.description}</p>}
      <div className="flex flex-col gap-1 font-body text-body-md text-light-on-surface-variant">
        <span>Tenggat: {formatDate(goal.deadline)}</span>
        <span>
          Kesempatan: {goal.opportunity ? `${goal.opportunity.title}${goal.opportunity.status === 'CLOSED' ? ' (ditutup)' : ''}` : 'Tidak ditautkan'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <ProgressBar progress={goal.progress} />
        <span className="meta-text tabular-nums">
          {goal.completedTasks}/{goal.totalTasks} tugas selesai
        </span>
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

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container">
        <div className="page-header">
          <div>
            <p className="page-eyebrow">Goal Planner</p>
            <h1 className="page-title">Goal saya</h1>
            <p className="page-description">Pecah targetmu menjadi tugas kecil dan pantau progresnya.</p>
          </div>
          <button type="button" onClick={() => { setNotice(''); setEditing({}) }} className="btn-primary">
            + Buat goal
          </button>
        </div>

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
