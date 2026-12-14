import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import { goalApi } from '../services/api.js'
import { FieldError, Modal, ProgressBar, formatDate, toDateInput } from './GoalsPage.jsx'

const inputClass = 'form-input'

const statusOptions = [
  { value: 'PENDING', label: 'Belum dimulai', badge: 'bg-light-surface-container text-light-on-surface-variant' },
  { value: 'IN_PROGRESS', label: 'Sedang dikerjakan', badge: 'bg-light-secondary-container text-light-on-secondary-container' },
  { value: 'COMPLETED', label: 'Selesai', badge: 'bg-success-container text-on-success-container' },
]

function TaskFormModal({ token, goalId, task, onClose, onSaved, onLogout }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    deadline: toDateInput(task?.deadline),
    status: task?.status || 'PENDING',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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
      status: form.status,
    }
    try {
      if (task) await goalApi.updateTask(token, goalId, task.id, payload)
      else await goalApi.createTask(token, goalId, payload)
      onSaved(task ? 'Tugas berhasil diperbarui.' : 'Tugas berhasil ditambahkan.')
    } catch (requestError) {
      if (requestError.status === 401) {
        onLogout()
        return
      }
      setErrors(requestError.fieldErrors || {})
      setError(requestError.message || 'Tugas gagal disimpan.')
      setSaving(false)
    }
  }

  return (
    <Modal title={task ? 'Ubah tugas' : 'Tambah tugas'} onClose={saving ? () => {} : onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <label className="form-label">
          <span>Judul *</span>
          <input name="title" value={form.title} onChange={update} maxLength={160} className={inputClass} />
          <FieldError errors={errors} name="title" />
        </label>
        <label className="form-label">
          <span>Deskripsi</span>
          <textarea name="description" value={form.description} onChange={update} maxLength={5000} rows={3} className={inputClass} />
          <FieldError errors={errors} name="description" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="form-label">
            <span>Tenggat</span>
            <input type="date" name="deadline" value={form.deadline} onChange={update} className={inputClass} />
            <FieldError errors={errors} name="deadline" />
          </label>
          <label className="form-label">
            <span>Status</span>
            <select name="status" value={form.status} onChange={update} className={inputClass}>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <FieldError errors={errors} name="status" />
          </label>
        </div>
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

function TaskRow({ task, busy, onStatus, onEdit, onDelete }) {
  const status = statusOptions.find((option) => option.value === task.status) || statusOptions[0]
  return (
    <li className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={`font-body text-body-md font-semibold ${task.status === 'COMPLETED' ? 'text-light-on-surface-variant line-through' : 'text-light-on-surface'}`}>{task.title}</h3>
          <span className={`rounded-full px-2.5 py-0.5 font-label text-label-md font-bold ${status.badge}`}>{status.label}</span>
        </div>
        {task.description && <p className="whitespace-pre-line font-body text-body-md text-light-on-surface-variant">{task.description}</p>}
        <span className="meta-text">Tenggat: {formatDate(task.deadline)}</span>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <select
          aria-label={`Status tugas ${task.title}`}
          value={task.status}
          disabled={busy}
          onChange={(event) => onStatus(task, event.target.value)}
          className="form-input w-auto rounded-full py-1.5 disabled:opacity-50"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <button type="button" onClick={() => onEdit(task)} disabled={busy} className="btn-link">
          Ubah
        </button>
        <button type="button" onClick={() => onDelete(task)} disabled={busy} className="btn-link-danger">
          Hapus
        </button>
      </div>
    </li>
  )
}

export default function GoalDetailPage({ token, onLogout }) {
  const { goalId } = useParams()
  const [goal, setGoal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingTask, setEditingTask] = useState(null) // null = tertutup, {} = tugas baru
  const [busyTaskId, setBusyTaskId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await goalApi.get(token, goalId)
        if (!ignore) setGoal(result.data)
      } catch (requestError) {
        if (ignore) return
        if (requestError.status === 401) {
          onLogout()
          return
        }
        setGoal(null)
        setError(requestError.message || 'Goal gagal dimuat.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [token, goalId, reloadKey])

  // Progres selalu diambil ulang dari server setelah perubahan.
  function refresh(message) {
    if (message) setNotice(message)
    setReloadKey((key) => key + 1)
  }

  async function runTaskAction(task, action, successMessage, failMessage) {
    if (busyTaskId) return
    setBusyTaskId(task.id)
    setActionError('')
    setNotice('')
    try {
      await action()
      refresh(successMessage)
    } catch (requestError) {
      if (requestError.status === 401) {
        onLogout()
        return
      }
      setActionError(requestError.message || failMessage)
    } finally {
      setBusyTaskId('')
    }
  }

  function handleStatus(task, status) {
    if (status === task.status) return
    runTaskAction(task, () => goalApi.updateTask(token, goalId, task.id, { status }), 'Status tugas diperbarui.', 'Status tugas gagal diperbarui.')
  }

  function handleDelete(task) {
    if (!window.confirm(`Hapus tugas "${task.title}"?`)) return
    runTaskAction(task, () => goalApi.removeTask(token, goalId, task.id), 'Tugas berhasil dihapus.', 'Tugas gagal dihapus.')
  }

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />
      <main className="page-container max-w-5xl">
        <Link to="/goals" className="back-link">
          ← Kembali ke Goal Planner
        </Link>

        {loading && !goal ? (
          <p className="loading-text">Memuat goal...</p>
        ) : error ? (
          <Alert>{error}</Alert>
        ) : goal && (
          <>
            <section className="relative grid items-center gap-6 overflow-hidden rounded-xl bg-light-primary-container p-6 text-white shadow-md sm:p-8 lg:grid-cols-12">
              <svg aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 text-white opacity-10" viewBox="0 0 200 200" fill="none">
                <circle cx="100" cy="100" r="90" fill="currentColor" />
              </svg>
              <div className="relative z-10 flex flex-col gap-4 lg:col-span-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/15 px-3 py-1 font-label text-label-md">TARGET PRIBADI</span>
                  {goal.opportunity && <span className="rounded-full bg-white/15 px-3 py-1 font-label text-label-md">TERKAIT KESEMPATAN</span>}
                </div>
                <div>
                  <h1 className="font-headline text-4xl sm:text-display-lg">{goal.title}</h1>
                  {goal.description && <p className="mt-2 max-w-2xl whitespace-pre-line font-body text-body-lg text-light-on-primary-container">{goal.description}</p>}
                </div>
                <div className="flex flex-wrap gap-4 font-body text-body-md text-light-on-primary-container">
                  <span>Tenggat: {formatDate(goal.deadline)}</span>
                  <span>{goal.opportunity ? `Kesempatan: ${goal.opportunity.title}${goal.opportunity.status === 'CLOSED' ? ' (ditutup)' : ''}` : 'Tidak ditautkan ke kesempatan'}</span>
                </div>
              </div>
              <div className="relative z-10 flex flex-col gap-4 rounded-md border border-white/15 bg-ink/75 p-5 text-white lg:col-span-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-label text-label-md text-light-on-primary-container">PROGRES GOAL</span>
                  <span className="font-mono text-mono-md tabular-nums">{goal.progress}%</span>
                </div>
                <ProgressBar progress={goal.progress} />
                <p className="font-body text-body-md text-light-on-primary-container">{goal.completedTasks} dari {goal.totalTasks} tugas selesai</p>
              </div>
            </section>

            {notice && <Alert success>{notice}</Alert>}
            {actionError && <Alert>{actionError}</Alert>}

            <section className="card overflow-hidden">
              <div className="card-header">
                <h2 className="section-title">Tugas</h2>
                <button
                  type="button"
                  onClick={() => { setNotice(''); setEditingTask({}) }}
                  className="btn-primary"
                >
                  + Tambah tugas
                </button>
              </div>
              {goal.tasks.length ? (
                <ul className="divide-y divide-light-surface-container-high">
                  {goal.tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      busy={Boolean(busyTaskId)}
                      onStatus={handleStatus}
                      onEdit={(item) => { setNotice(''); setEditingTask(item) }}
                      onDelete={handleDelete}
                    />
                  ))}
                </ul>
              ) : (
                <p className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant">Belum ada tugas. Tambahkan tugas pertama untuk goal ini.</p>
              )}
            </section>
          </>
        )}
      </main>
      <AppFooter />

      {editingTask && goal && (
        <TaskFormModal
          token={token}
          goalId={goal.id}
          task={editingTask.id ? editingTask : null}
          onClose={() => setEditingTask(null)}
          onSaved={(message) => {
            setEditingTask(null)
            refresh(message)
          }}
          onLogout={onLogout}
        />
      )}
    </div>
  )
}
