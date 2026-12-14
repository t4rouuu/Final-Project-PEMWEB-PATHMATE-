import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import ApplicationStatusBadge, { applicationStatusLabels } from '../components/ApplicationStatusBadge.jsx'
import { opportunityApi } from '../services/api.js'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100'
const buttonClass =
  'inline-flex items-center justify-center rounded-full bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60'
const emptyForm = {
  title: '',
  description: '',
  category: '',
  requiredSkills: '',
  location: '',
  deadline: '',
  maxMembers: '',
  status: 'OPEN',
}

function formatDate(value) {
  if (!value) return 'Tidak ditentukan'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value))
}

function OpportunityForm({ initial, onClose, onSave }) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          ...emptyForm,
          ...initial,
          requiredSkills: initial.requiredSkills.join(', '),
          deadline: initial.deadline ? new Date(initial.deadline).toISOString().slice(0, 10) : '',
          maxMembers: initial.maxMembers ?? '',
        }
      : emptyForm,
  )
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    setSaving(true)
    const payload = {
      ...form,
      requiredSkills: form.requiredSkills
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean),
      deadline: form.deadline || null,
      maxMembers: form.maxMembers === '' ? null : Number(form.maxMembers),
    }
    try {
      await onSave(payload)
      onClose()
    } catch (requestError) {
      setError(requestError.message || 'Kesempatan gagal disimpan.')
      setFieldErrors(requestError.fieldErrors || {})
    } finally {
      setSaving(false)
    }
  }

  function field(name, label, options = {}) {
    const Component = options.multiline ? 'textarea' : 'input'
    return (
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700" htmlFor={name}>
        {label}
        <Component
          id={name}
          name={name}
          type={options.multiline ? undefined : options.type || 'text'}
          rows={options.multiline ? 5 : undefined}
          maxLength={options.maxLength}
          required={options.required}
          min={options.min}
          max={options.max}
          className={inputClass}
          value={form[name]}
          onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
        />
        {fieldErrors[name] && <span className="text-xs text-red-700">{fieldErrors[name].join(' ')}</span>}
      </label>
    )
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
      <form
        onSubmit={submit}
        className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col gap-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
        aria-label={initial ? 'Ubah kesempatan' : 'Buat kesempatan'}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-800">Opportunity</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              {initial ? 'Ubah kesempatan' : 'Buat kesempatan'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100" aria-label="Tutup">
            ✕
          </button>
        </div>
        {error && <Alert>{error}</Alert>}
        {field('title', 'Judul kesempatan', { required: true, maxLength: 160 })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field('category', 'Kategori', { required: true, maxLength: 80 })}
          {field('location', 'Lokasi (opsional)', { maxLength: 160 })}
        </div>
        {field('description', 'Deskripsi', { required: true, multiline: true, maxLength: 5000 })}
        {field('requiredSkills', 'Skill yang dibutuhkan (pisahkan dengan koma)')}
        <div className="grid gap-4 sm:grid-cols-2">
          {field('deadline', 'Tenggat (opsional)', { type: 'date' })}
          {field('maxMembers', 'Maksimal anggota (opsional)', { type: 'number', min: 1, max: 100 })}
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700" htmlFor="status">
          Status
          <select
            id="status"
            className={inputClass}
            value={form.status}
            onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
          >
            <option value="OPEN">Dibuka</option>
            <option value="CLOSED">Ditutup</option>
          </select>
        </label>
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Batal
          </button>
          <button className={buttonClass} type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : initial ? 'Simpan perubahan' : 'Terbitkan kesempatan'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function OpportunitiesPage({ token, onLogout }) {
  const [tab, setTab] = useState('discover')
  const [opportunities, setOpportunities] = useState([])
  const [applications, setApplications] = useState([])
  const [selected, setSelected] = useState(null)
  const [ownerApplications, setOwnerApplications] = useState([])
  const [applicationMessage, setApplicationMessage] = useState('')
  const [detailError, setDetailError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [skill, setSkill] = useState('')
  const [appliedFilters, setAppliedFilters] = useState({ q: '', category: '', skill: '' })
  const [formOpportunity, setFormOpportunity] = useState(undefined)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadCurrentTab() {
    setError('')
    setLoading(true)
    try {
      if (tab === 'applications') {
        const result = await opportunityApi.myApplications(token)
        setApplications(result.data || [])
      } else {
        const filters =
          tab === 'mine' ? { mine: true } : { ...appliedFilters }
        const result = await opportunityApi.list(token, filters)
        setOpportunities(result.data || [])
      }
    } catch (requestError) {
      setError(requestError.message || 'Data kesempatan gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCurrentTab()
  }, [tab, token, appliedFilters])

  async function openDetails(opportunityId) {
    setError('')
    setNotice('')
    setDetailError('')
    setDetailLoading(true)
    setOwnerApplications([])
    let detailLoaded = false
    try {
      const result = await opportunityApi.get(token, opportunityId)
      setSelected(result.data)
      detailLoaded = true
      if (result.data.isOwner) {
        const applicantResult = await opportunityApi.applications(token, opportunityId)
        setOwnerApplications(applicantResult.data || [])
      }
    } catch (requestError) {
      if (detailLoaded) setDetailError(requestError.message || 'Data lamaran gagal dimuat.')
      else setError(requestError.message || 'Detail kesempatan gagal dimuat.')
    } finally {
      setDetailLoading(false)
    }
  }

  async function saveOpportunity(payload) {
    if (formOpportunity) {
      await opportunityApi.update(token, formOpportunity.id, payload)
      setNotice('Perubahan kesempatan berhasil disimpan.')
    } else {
      await opportunityApi.create(token, payload)
      setNotice('Kesempatan berhasil diterbitkan.')
    }
    await loadCurrentTab()
  }

  async function removeOpportunity(opportunity) {
    if (!window.confirm(`Hapus kesempatan "${opportunity.title}"? Lamaran terkait juga akan terhapus.`)) return
    try {
      await opportunityApi.remove(token, opportunity.id)
      setSelected(null)
      setNotice('Kesempatan berhasil dihapus.')
      await loadCurrentTab()
    } catch (requestError) {
      setDetailError(requestError.message || 'Kesempatan gagal dihapus.')
    }
  }

  async function submitApplication(event) {
    event.preventDefault()
    if (!selected) return
    try {
      await opportunityApi.apply(token, selected.id, applicationMessage)
      setApplicationMessage('')
      await openDetails(selected.id)
      setNotice('Lamaran berhasil dikirim.')
      await loadCurrentTab()
    } catch (requestError) {
      setDetailError(requestError.message || 'Lamaran gagal dikirim.')
    }
  }

  function submitFilters(event) {
    event.preventDefault()
    setAppliedFilters({ q: search.trim(), category, skill: skill.trim() })
  }

  const categories = [...new Set(opportunities.map((item) => item.category))].sort()

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/opportunities" className="text-xl font-black tracking-tight text-blue-950">
            PATHMATE<span className="text-blue-600">.</span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link to="/teams" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Tim
            </Link>
            <Link to="/goals" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Goal Planner
            </Link>
            <Link to="/profile" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Profil
            </Link>
            <button type="button" onClick={onLogout} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Keluar
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="mb-8 rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-blue-700 px-6 py-9 text-white sm:px-10 sm:py-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Temukan rekan bertumbuh</p>
          <div className="mt-3 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kesempatan untuk ide berikutnya.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                Jelajahi proyek dan kompetisi kampus, temukan skill yang dibutuhkan, lalu bergabung dengan tim yang tepat.
              </p>
            </div>
            <button type="button" onClick={() => setFormOpportunity(null)} className="inline-flex shrink-0 items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-bold text-blue-950 hover:bg-blue-50">
              + Buat kesempatan
            </button>
          </div>
        </section>

        <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200">
          {[
            ['discover', 'Jelajahi'],
            ['mine', 'Kesempatan saya'],
            ['applications', 'Lamaran saya'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setTab(value)
                setNotice('')
                setError('')
              }}
              className={`border-b-2 px-4 py-3 text-sm font-semibold ${
                tab === value ? 'border-blue-800 text-blue-900' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
              aria-current={tab === value ? 'page' : undefined}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'discover' && (
          <form onSubmit={submitFilters} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_180px_180px_auto]">
            <label className="sr-only" htmlFor="opportunity-search">Cari kesempatan</label>
            <input id="opportunity-search" className={inputClass} placeholder="Cari judul, deskripsi, atau kategori..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <label className="sr-only" htmlFor="opportunity-category">Kategori</label>
            <select id="opportunity-category" className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Semua kategori</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <label className="sr-only" htmlFor="opportunity-skill">Skill yang dibutuhkan</label>
            <input id="opportunity-skill" className={inputClass} placeholder="Skill (mis. React)" value={skill} onChange={(event) => setSkill(event.target.value)} />
            <button className={buttonClass} type="submit">Cari kesempatan</button>
          </form>
        )}

        {error && <div className="mb-5"><Alert>{error}</Alert></div>}
        {notice && <div className="mb-5"><Alert success>{notice}</Alert></div>}

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">Memuat data...</p>
        ) : tab === 'applications' ? (
          applications.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {applications.map((application) => (
                <article key={application.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{application.opportunity.category}</p>
                      <h2 className="mt-1 text-lg font-bold">{application.opportunity.title}</h2>
                    </div>
                    <ApplicationStatusBadge status={application.status} />
                  </div>
                  <p className="mt-3 text-sm text-slate-600">Pemilik: {application.opportunity.owner.fullName}</p>
                  <p className="mt-1 text-xs text-slate-500">Dikirim {formatDate(application.createdAt)}</p>
                  {application.message && <p className="mt-3 text-sm leading-6 text-slate-700">{application.message}</p>}
                  <button type="button" onClick={() => openDetails(application.opportunity.id)} className="mt-4 text-sm font-semibold text-blue-800 hover:underline">
                    Lihat kesempatan →
                  </button>
                </article>
              ))}
            </div>
          ) : <EmptyState title="Belum ada lamaran" text="Lamaran yang kamu kirim akan tampil di sini." />
        ) : opportunities.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {opportunities.map((opportunity) => (
              <article key={opportunity.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{opportunity.category}</span>
                  {tab === 'mine' && (
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${opportunity.status === 'OPEN' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                      {opportunity.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-xl font-bold tracking-tight">{opportunity.title}</h2>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{opportunity.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {opportunity.requiredSkills.slice(0, 4).map((skill) => (
                    <span key={skill} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{skill}</span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-5 mt-5 text-xs text-slate-500">
                  <span>{tab === 'mine' ? `${opportunity._count.applications} lamaran` : opportunity.owner.fullName}</span>
                  <button type="button" onClick={() => openDetails(opportunity.id)} className="font-bold text-blue-800 hover:underline">
                    Detail →
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title={tab === 'mine' ? 'Kamu belum membuat kesempatan' : 'Belum ada kesempatan yang cocok'}
            text={tab === 'mine' ? 'Terbitkan kesempatan pertama agar mahasiswa lain bisa bergabung.' : 'Coba ubah kata pencarian atau filter kategori.'}
            action={tab === 'mine' ? <button className={buttonClass} onClick={() => setFormOpportunity(null)}>Buat kesempatan</button> : null}
          />
        )}
      </div>

      {formOpportunity !== undefined && (
        <OpportunityForm
          initial={formOpportunity}
          onClose={() => setFormOpportunity(undefined)}
          onSave={saveOpportunity}
        />
      )}

      {detailLoading && <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/40 p-4"><p className="rounded-xl bg-white px-6 py-4 font-semibold">Memuat detail...</p></div>}

      {selected && !detailLoading && (
        <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
          <section className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8" role="dialog" aria-modal="true" aria-labelledby="opportunity-detail-title">
            {detailError && <div className="mb-4"><Alert>{detailError}</Alert></div>}
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{selected.category}</span>
                <h2 id="opportunity-detail-title" className="mt-3 text-2xl font-bold">{selected.title}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100" aria-label="Tutup detail">✕</button>
            </div>
            <p className="mt-2 text-sm text-slate-500">Oleh {selected.owner.fullName}{selected.owner.department ? ` · ${selected.owner.department}` : ''}</p>
            <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <p><span className="block text-xs text-slate-500">Lokasi</span><strong>{selected.location || 'Fleksibel'}</strong></p>
              <p><span className="block text-xs text-slate-500">Tenggat</span><strong>{formatDate(selected.deadline)}</strong></p>
              <p><span className="block text-xs text-slate-500">Kapasitas</span><strong>{selected.maxMembers || 'Tidak dibatasi'}</strong></p>
            </div>
            <h3 className="mt-6 font-bold">Tentang kesempatan</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">{selected.description}</p>
            <h3 className="mt-6 font-bold">Skill yang dibutuhkan</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {selected.requiredSkills.length ? selected.requiredSkills.map((skill) => <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{skill}</span>) : <span className="text-sm text-slate-500">Belum ada skill khusus.</span>}
            </div>

            {selected.isOwner ? (
              <section className="mt-7 border-t border-slate-200 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold">Lamaran masuk ({ownerApplications.length})</h3>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setFormOpportunity(selected); setSelected(null) }} className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Ubah</button>
                    <button type="button" onClick={() => removeOpportunity(selected)} className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Hapus</button>
                  </div>
                </div>
                {ownerApplications.length ? (
                  <div className="mt-3 divide-y divide-slate-100">
                    {ownerApplications.map((application) => (
                      <article key={application.id} className="py-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <strong>{application.applicant.fullName}</strong>
                          <ApplicationStatusBadge status={application.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{application.applicant.department || 'Jurusan belum diisi'} · Semester {application.applicant.semester}</p>
                        {application.message && <p className="mt-2 text-sm text-slate-700">{application.message}</p>}
                      </article>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-slate-500">Belum ada mahasiswa yang melamar.</p>}
                <Link to={`/teams/${selected.id}`} className="mt-4 inline-flex text-sm font-bold text-blue-800 hover:underline">
                  Kelola tim &amp; lamaran →
                </Link>
              </section>
            ) : (
              <form onSubmit={submitApplication} className="mt-7 border-t border-slate-200 pt-5">
                {selected.myApplication ? (
                  <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                    Kamu sudah melamar. Status saat ini: {applicationStatusLabels[selected.myApplication.status] || selected.myApplication.status}.
                  </p>
                ) : selected.status === 'OPEN' ? (
                  <>
                    <label className="flex flex-col gap-1.5 text-sm font-semibold" htmlFor="application-message">Pesan untuk pemilik (opsional)</label>
                    <textarea id="application-message" className={`${inputClass} mt-2`} rows="3" maxLength="1000" value={applicationMessage} onChange={(event) => setApplicationMessage(event.target.value)} placeholder="Ceritakan singkat kenapa kamu tertarik..." />
                    <button type="submit" className={`${buttonClass} mt-4`}>Kirim lamaran</button>
                  </>
                ) : <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">Kesempatan ini sudah ditutup.</p>}
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="text-3xl" aria-hidden="true">⌕</span>
      <h2 className="mt-3 text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-slate-500">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
