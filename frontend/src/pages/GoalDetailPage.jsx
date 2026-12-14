import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import TeamHeader from '../components/TeamHeader.jsx'
import { goalApi } from '../services/api.js'
import { FieldError, Modal, ProgressBar, formatDate, toDateInput } from './GoalsPage.jsx'

const inputClass =
  'w-full rounded-sm border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary'

const statusOptions = [
  { value: 'PENDING', label: 'Belum dimulai', badge: 'bg-light-surface-container text-light-on-surface-variant' },
  { value: 'IN_PROGRESS', label: 'Sedang dikerjakan', badge: 'bg-amber-100 text-amber-900' },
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
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Judul *</span>
          <input name="title" value={form.title} onChange={update} maxLength={160} className={inputClass} />
          <FieldError errors={errors} name="title" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Deskripsi</span>
          <textarea name="description" value={form.description} onChange={update} maxLength={5000} rows={3} className={inputClass} />
          <FieldError errors={errors} name="description" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Tenggat</span>
            <input type="date" name="deadline" value={form.deadline} onChange={update} className={inputClass} />
            <FieldError errors={errors} name="deadline" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Status</span>
            <select name="status" value={form.status} onChange={update} className={inputClass}>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <FieldError errors={errors} name="status" />
          </label>
        </div>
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

function TaskRow({ task, busy, onStatus, onEdit, onDelete }) {
  const status = statusOptions.find((option) => option.value === task.status) || statusOptions[0]
  return (
    <li className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={`font-semibold ${task.status === 'COMPLETED' ? 'text-light-on-surface-variant line-through' : 'text-light-on-surface'}`}>{task.title}</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.badge}`}>{status.label}</span>
        </div>
        {task.description && <p className="whitespace-pre-line text-sm text-light-on-surface-variant">{task.description}</p>}
        <span className="text-xs text-light-on-surface-variant">Tenggat: {formatDate(task.deadline)}</span>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <select
          aria-label={`Status tugas ${task.title}`}
          value={task.status}
          disabled={busy}
          onChange={(event) => onStatus(task, event.target.value)}
          className="rounded-full border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-sm disabled:opacity-50"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <button type="button" onClick={() => onEdit(task)} disabled={busy} className="text-sm font-semibold text-light-on-surface-variant hover:underline disabled:opacity-50">
          Ubah
        </button>
        <button type="button" onClick={() => onDelete(task)} disabled={busy} className="text-sm font-semibold text-light-error hover:underline disabled:opacity-50">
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
    <div className="min-h-screen bg-light-surface-container-low font-body text-light-on-surface">
      <TeamHeader onLogout={onLogout} active="goals" />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-8 sm:px-8">
        <Link to="/goals" className="self-start text-sm font-bold text-light-primary hover:underline">
          ← Kembali ke Goal Planner
        </Link>

        {loading && !goal ? (
          <p className="py-12 text-center text-sm text-light-on-surface-variant">Memuat goal...</p>
        ) : error ? (
          <Alert>{error}</Alert>
        ) : goal && (
          <>
            <section className="flex flex-col gap-4 rounded-md border border-light-outline-variant bg-white p-6 shadow-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-light-primary">Goal</p>
                <h1 className="mt-1 font-headline text-headline-lg">{goal.title}</h1>
                {goal.description && <p className="mt-2 whitespace-pre-line text-sm text-light-on-surface-variant">{goal.description}</p>}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
                  <span className="text-xs text-light-on-surface-variant">Tenggat</span>
                  <span className="text-sm font-semibold">{formatDate(goal.deadline)}</span>
                </div>
                <div className="flex flex-col gap-1 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
                  <span className="text-xs text-light-on-surface-variant">Kesempatan</span>
                  <span className="text-sm font-semibold">
                    {goal.opportunity ? `${goal.opportunity.title}${goal.opportunity.status === 'CLOSED' ? ' (ditutup)' : ''}` : 'Tidak ditautkan'}
                  </span>
                </div>
                <div className="flex flex-col gap-1 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
                  <span className="text-xs text-light-on-surface-variant">Tugas selesai</span>
                  <span className="text-sm font-semibold tabular-nums">{goal.completedTasks}/{goal.totalTasks}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Progres</span>
                  <span className="tabular-nums text-light-on-surface-variant">{goal.progress}%</span>
                </div>
                <ProgressBar progress={goal.progress} />
              </div>
            </section>

            {notice && <Alert success>{notice}</Alert>}
            {actionError && <Alert>{actionError}</Alert>}

            <section className="overflow-hidden rounded-md border border-light-outline-variant bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-light-surface-container-high bg-light-surface-container-low px-6 py-4">
                <h2 className="font-headline text-title-lg">Tugas</h2>
                <button
                  type="button"
                  onClick={() => { setNotice(''); setEditingTask({}) }}
                  className="rounded-full bg-light-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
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
                <p className="px-6 py-8 text-center text-sm text-light-on-surface-variant">Belum ada tugas. Tambahkan tugas pertama untuk goal ini.</p>
              )}
            </section>
          </>
        )}
      </main>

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
