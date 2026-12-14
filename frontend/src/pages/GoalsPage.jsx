import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import TeamHeader from '../components/TeamHeader.jsx'
import { goalApi } from '../services/api.js'

const inputClass =
  'w-full rounded-sm border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary'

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
  return <p className="mt-1 text-xs font-semibold text-light-error">{errors[name][0]}</p>
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-md bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full px-2 py-1 text-light-on-surface-variant hover:bg-light-surface-container-low" aria-label="Tutup">
            ✕
          </button>
        </div>
        <div className="mt-4">{children}</div>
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
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Judul *</span>
          <input name="title" value={form.title} onChange={update} maxLength={160} className={inputClass} placeholder="Contoh: Juara lomba UI/UX" />
          <FieldError errors={errors} name="title" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Deskripsi</span>
          <textarea name="description" value={form.description} onChange={update} maxLength={5000} rows={4} className={inputClass} />
          <FieldError errors={errors} name="description" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Tenggat</span>
          <input type="date" name="deadline" value={form.deadline} onChange={update} className={inputClass} />
          <FieldError errors={errors} name="deadline" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Tautkan ke kesempatan</span>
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
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-full border border-light-outline-variant px-4 py-2 text-sm font-semibold hover:bg-light-surface-container-low disabled:opacity-50">
            Batal
          </button>
          <button type="submit" disabled={saving} className="rounded-full bg-light-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function GoalCard({ goal, onEdit, onDelete, deleting }) {
  return (
    <article className="flex flex-col gap-3 rounded-md border border-light-outline-variant bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold text-light-on-surface">{goal.title}</h3>
        <span className="shrink-0 rounded-full bg-light-surface-container px-2.5 py-0.5 text-xs font-bold tabular-nums text-light-on-surface-variant">{goal.progress}%</span>
      </div>
      {goal.description && <p className="line-clamp-3 whitespace-pre-line text-sm text-light-on-surface-variant">{goal.description}</p>}
      <div className="flex flex-col gap-1 text-sm text-light-on-surface-variant">
        <span>Tenggat: {formatDate(goal.deadline)}</span>
        <span>
          Kesempatan: {goal.opportunity ? `${goal.opportunity.title}${goal.opportunity.status === 'CLOSED' ? ' (ditutup)' : ''}` : 'Tidak ditautkan'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <ProgressBar progress={goal.progress} />
        <span className="text-xs tabular-nums text-light-on-surface-variant">
          {goal.completedTasks}/{goal.totalTasks} tugas selesai
        </span>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-light-surface-container-high pt-3">
        <Link to={`/goals/${goal.id}`} className="text-sm font-bold text-light-primary hover:underline">
          Lihat tugas →
        </Link>
        <button type="button" onClick={() => onEdit(goal)} className="ml-auto text-sm font-semibold text-light-on-surface-variant hover:underline">
          Ubah
        </button>
        <button type="button" onClick={() => onDelete(goal)} disabled={deleting} className="text-sm font-semibold text-light-error hover:underline disabled:opacity-50">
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
    <div className="min-h-screen bg-light-surface-container-low font-body text-light-on-surface">
      <TeamHeader onLogout={onLogout} active="goals" />
      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-light-primary">Goal Planner</p>
            <h1 className="mt-1 font-headline text-headline-lg">Goal saya</h1>
            <p className="mt-1 text-sm text-light-on-surface-variant">Pecah targetmu menjadi tugas kecil dan pantau progresnya.</p>
          </div>
          <button type="button" onClick={() => { setNotice(''); setEditing({}) }} className="rounded-full bg-light-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
            + Buat goal
          </button>
        </div>

        {notice && <Alert success>{notice}</Alert>}
        {error && <Alert>{error}</Alert>}

        {loading ? (
          <p className="py-12 text-center text-sm text-light-on-surface-variant">Memuat goal...</p>
        ) : goals.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} onEdit={(item) => { setNotice(''); setEditing(item) }} onDelete={handleDelete} deleting={deletingId === goal.id} />
            ))}
          </div>
        ) : (
          !error && (
            <p className="rounded-md border border-dashed border-light-outline-variant bg-white px-5 py-8 text-center text-sm text-light-on-surface-variant">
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
