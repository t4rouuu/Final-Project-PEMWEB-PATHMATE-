import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import Navbar from '../components/Navbar.jsx'
import ApplicationStatusBadge, { applicationStatusLabels } from '../components/ApplicationStatusBadge.jsx'
import { opportunityApi } from '../services/api.js'

const inputClass = 'form-input'
const buttonClass = 'btn-primary'
const sortChoices = [
  ['newest', 'Terbaru'],
  ['oldest', 'Terlama'],
  ['title_asc', 'Judul A–Z'],
  ['title_desc', 'Judul Z–A'],
]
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
      <label className="form-label" htmlFor={name}>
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
        {fieldErrors[name] && <span className="form-error">{fieldErrors[name].join(' ')}</span>}
      </label>
    )
  }

  return (
    <div className="modal-backdrop">
      <form
        onSubmit={submit}
        className="modal-panel flex max-w-2xl flex-col gap-5"
        aria-label={initial ? 'Ubah kesempatan' : 'Buat kesempatan'}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="page-eyebrow">Opportunity</p>
            <h2 className="section-title mt-1">
              {initial ? 'Ubah kesempatan' : 'Buat kesempatan'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="modal-close" aria-label="Tutup">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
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
        <label className="form-label" htmlFor="status">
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
        <div className="form-actions">
          <button type="button" onClick={onClose} className="btn-secondary">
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
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [categories, setCategories] = useState([])
  // Nomor permintaan terakhir: respons lama (misalnya dari halaman sebelumnya) diabaikan.
  const latestRequest = useRef(0)

  async function loadCurrentTab() {
    const requestId = ++latestRequest.current
    setError('')
    setLoading(true)
    try {
      if (tab === 'applications') {
        const result = await opportunityApi.myApplications(token)
        if (requestId !== latestRequest.current) return
        setApplications(result.data || [])
      } else {
        const filters =
          tab === 'mine' ? { mine: true } : { ...appliedFilters }
        const result = await opportunityApi.list(token, { ...filters, sort, page })
        if (requestId !== latestRequest.current) return
        // Halaman menjadi kosong (misalnya data terakhirnya dihapus): pindah ke halaman terakhir yang masih ada.
        if (!result.data.length && page > 1) {
          setPage(Math.max(1, result.meta.totalPages))
          return
        }
        setOpportunities(result.data || [])
        setPagination(result.meta || null)
      }
    } catch (requestError) {
      if (requestId !== latestRequest.current) return
      setError(requestError.message || 'Data kesempatan gagal dimuat.')
    } finally {
      if (requestId === latestRequest.current) setLoading(false)
    }
  }

  // Pilihan kategori diambil dari backend, terpisah dari hasil pencarian dan halaman yang sedang tampil.
  async function loadCategories() {
    try {
      const result = await opportunityApi.categories(token)
      setCategories(result.data || [])
    } catch {
      // Jika gagal, dropdown tetap memakai pilihan sebelumnya.
    }
  }

  useEffect(() => {
    loadCurrentTab()
  }, [tab, token, appliedFilters, sort, page])

  useEffect(() => {
    loadCategories()
  }, [token])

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
    loadCategories()
  }

  async function removeOpportunity(opportunity) {
    if (!window.confirm(`Hapus kesempatan "${opportunity.title}"? Lamaran terkait juga akan terhapus.`)) return
    try {
      await opportunityApi.remove(token, opportunity.id)
      setSelected(null)
      setNotice('Kesempatan berhasil dihapus.')
      await loadCurrentTab()
      loadCategories()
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
    setPage(1)
  }

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />

      <main className="page-container">
        <div className="page-header">
          <div>
            <p className="page-eyebrow">Opportunities</p>
            <h1 className="page-title">Kesempatan untuk ide berikutnya.</h1>
            <p className="page-description">
              Jelajahi proyek dan kompetisi kampus, temukan skill yang dibutuhkan, lalu bergabung dengan tim yang tepat.
            </p>
          </div>
          <button type="button" onClick={() => setFormOpportunity(null)} className="btn-primary">
            + Buat kesempatan
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-light-outline-variant">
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
                setPage(1)
                setNotice('')
                setError('')
              }}
              className={`-mb-px border-b-2 px-4 py-3 font-label text-label-lg font-semibold transition-colors duration-150 ${
                tab === value ? 'border-light-primary text-light-primary' : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
              aria-current={tab === value ? 'page' : undefined}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'discover' && (
          <form onSubmit={submitFilters} className="card grid gap-3 p-4 sm:grid-cols-[1fr_180px_180px_auto]">
            <label className="sr-only" htmlFor="opportunity-search">Cari kesempatan</label>
            <input id="opportunity-search" className={inputClass} placeholder="Cari judul, deskripsi, atau kategori..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <label className="sr-only" htmlFor="opportunity-category">Kategori</label>
            <select id="opportunity-category" className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Semua kategori</option>
              {category && !categories.includes(category) && <option value={category}>{category}</option>}
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <label className="sr-only" htmlFor="opportunity-skill">Skill yang dibutuhkan</label>
            <input id="opportunity-skill" className={inputClass} placeholder="Skill (mis. React)" value={skill} onChange={(event) => setSkill(event.target.value)} />
            <button className={buttonClass} type="submit">Cari kesempatan</button>
          </form>
        )}

        {error && <Alert>{error}</Alert>}
        {notice && <Alert success>{notice}</Alert>}

        {tab !== 'applications' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="meta-text">{pagination ? `${pagination.total} kesempatan ditemukan` : ''}</p>
            <label className="flex items-center gap-2 font-label text-label-lg text-light-on-surface-variant" htmlFor="opportunity-sort">
              Urutkan
              <select
                id="opportunity-sort"
                className="form-input w-auto rounded-full py-1.5"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value)
                  setPage(1)
                }}
              >
                {sortChoices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        )}

        {loading ? (
          <p className="loading-text">Memuat data...</p>
        ) : tab === 'applications' ? (
          applications.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {applications.map((application) => (
                <article key={application.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-label text-label-md font-bold uppercase tracking-wide text-light-primary">{application.opportunity.category}</p>
                      <h2 className="card-title mt-1">{application.opportunity.title}</h2>
                    </div>
                    <ApplicationStatusBadge status={application.status} />
                  </div>
                  <p className="mt-3 font-body text-body-md text-light-on-surface-variant">Pemilik: {application.opportunity.owner.fullName}</p>
                  <p className="meta-text mt-1">Dikirim {formatDate(application.createdAt)}</p>
                  {application.message && <p className="mt-3 font-body text-body-md leading-6 text-light-on-surface">{application.message}</p>}
                  <button type="button" onClick={() => openDetails(application.opportunity.id)} className="btn-link mt-4">
                    Lihat kesempatan →
                  </button>
                </article>
              ))}
            </div>
          ) : <EmptyState title="Belum ada lamaran" text="Lamaran yang kamu kirim akan tampil di sini." />
        ) : opportunities.length ? (
          <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {opportunities.map((opportunity) => (
              <article key={opportunity.id} className="card flex flex-col p-5 transition-shadow duration-150 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md font-bold text-light-on-secondary-container">{opportunity.category}</span>
                  {tab === 'mine' && (
                    <span className={`rounded-full px-2.5 py-1 font-label text-label-md font-bold ${opportunity.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
                      {opportunity.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
                    </span>
                  )}
                </div>
                <h2 className="card-title mt-4">{opportunity.title}</h2>
                <p className="mt-2 line-clamp-3 font-body text-body-md leading-6 text-light-on-surface-variant">{opportunity.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {opportunity.requiredSkills.slice(0, 4).map((skill) => (
                    <span key={skill} className="chip">{skill}</span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-light-surface-container-high pt-5 mt-5">
                  <span className="meta-text">{tab === 'mine' ? `${opportunity._count.applications} lamaran` : opportunity.owner.fullName}</span>
                  <button type="button" onClick={() => openDetails(opportunity.id)} className="btn-link">
                    Detail →
                  </button>
                </div>
              </article>
            ))}
          </div>
          {pagination && (
            <nav aria-label="Navigasi halaman" className="flex items-center justify-between gap-3">
              <button type="button" className="btn-secondary" disabled={loading || pagination.page <= 1} onClick={() => setPage(pagination.page - 1)}>
                ← Sebelumnya
              </button>
              <span className="meta-text">Halaman {pagination.page} dari {Math.max(1, pagination.totalPages)}</span>
              <button type="button" className="btn-secondary" disabled={loading || pagination.page >= pagination.totalPages} onClick={() => setPage(pagination.page + 1)}>
                Berikutnya →
              </button>
            </nav>
          )}
          </>
        ) : (
          <EmptyState
            title={tab === 'mine' ? 'Kamu belum membuat kesempatan' : 'Belum ada kesempatan yang cocok'}
            text={tab === 'mine' ? 'Terbitkan kesempatan pertama agar mahasiswa lain bisa bergabung.' : 'Coba ubah kata pencarian atau filter kategori.'}
            action={tab === 'mine' ? <button className={buttonClass} onClick={() => setFormOpportunity(null)}>Buat kesempatan</button> : null}
          />
        )}
      </main>

      {formOpportunity !== undefined && (
        <OpportunityForm
          initial={formOpportunity}
          onClose={() => setFormOpportunity(undefined)}
          onSave={saveOpportunity}
        />
      )}

      {detailLoading && <div className="modal-backdrop"><p className="card px-6 py-4 font-body text-body-md font-semibold">Memuat detail...</p></div>}

      {selected && !detailLoading && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
          <section className="modal-panel max-w-3xl" role="dialog" aria-modal="true" aria-labelledby="opportunity-detail-title">
            {detailError && <div className="mb-4"><Alert>{detailError}</Alert></div>}
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md font-bold text-light-on-secondary-container">{selected.category}</span>
                <h2 id="opportunity-detail-title" className="section-title mt-3">{selected.title}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="modal-close" aria-label="Tutup detail">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>
            <p className="meta-text mt-2">Oleh {selected.owner.fullName}{selected.owner.department ? ` · ${selected.owner.department}` : ''}</p>
            <div className="mt-5 grid gap-3 rounded-md bg-light-surface-container-low p-4 font-body text-body-md sm:grid-cols-3">
              <p><span className="meta-text block">Lokasi</span><strong>{selected.location || 'Fleksibel'}</strong></p>
              <p><span className="meta-text block">Tenggat</span><strong>{formatDate(selected.deadline)}</strong></p>
              <p><span className="meta-text block">Kapasitas</span><strong>{selected.maxMembers || 'Tidak dibatasi'}</strong></p>
            </div>
            <h3 className="mt-6 font-body text-body-md font-semibold">Tentang kesempatan</h3>
            <p className="mt-2 whitespace-pre-wrap font-body text-body-md leading-7 text-light-on-surface">{selected.description}</p>
            <h3 className="mt-6 font-body text-body-md font-semibold">Skill yang dibutuhkan</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {selected.requiredSkills.length ? selected.requiredSkills.map((skill) => <span key={skill} className="chip">{skill}</span>) : <span className="font-body text-body-md text-light-on-surface-variant">Belum ada skill khusus.</span>}
            </div>

            {selected.isOwner ? (
              <section className="mt-7 border-t border-light-surface-container-high pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-body text-body-md font-semibold">Lamaran masuk ({ownerApplications.length})</h3>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setFormOpportunity(selected); setSelected(null) }} className="btn-secondary">Ubah</button>
                    <button type="button" onClick={() => removeOpportunity(selected)} className="btn-danger">Hapus</button>
                  </div>
                </div>
                {ownerApplications.length ? (
                  <div className="mt-3 divide-y divide-light-surface-container-high">
                    {ownerApplications.map((application) => (
                      <article key={application.id} className="py-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <strong className="font-body text-body-md">{application.applicant.fullName}</strong>
                          <ApplicationStatusBadge status={application.status} />
                        </div>
                        <p className="meta-text mt-1">{application.applicant.department || 'Jurusan belum diisi'} · Semester {application.applicant.semester}</p>
                        {application.message && <p className="mt-2 font-body text-body-md text-light-on-surface">{application.message}</p>}
                      </article>
                    ))}
                  </div>
                ) : <p className="mt-3 font-body text-body-md text-light-on-surface-variant">Belum ada mahasiswa yang melamar.</p>}
                <Link to={`/teams/${selected.id}`} className="btn-link mt-4 inline-flex">
                  Kelola tim &amp; lamaran →
                </Link>
              </section>
            ) : (
              <form onSubmit={submitApplication} className="mt-7 border-t border-light-surface-container-high pt-5">
                {selected.myApplication ? (
                  <p className="rounded-sm bg-amber-50 p-4 font-body text-body-md font-semibold text-amber-900">
                    Kamu sudah melamar. Status saat ini: {applicationStatusLabels[selected.myApplication.status] || selected.myApplication.status}.
                  </p>
                ) : selected.status === 'OPEN' ? (
                  <>
                    <label className="form-label" htmlFor="application-message">Pesan untuk pemilik (opsional)</label>
                    <textarea id="application-message" className={`${inputClass} mt-2`} rows="3" maxLength="1000" value={applicationMessage} onChange={(event) => setApplicationMessage(event.target.value)} placeholder="Ceritakan singkat kenapa kamu tertarik..." />
                    <button type="submit" className={`${buttonClass} mt-4`}>Kirim lamaran</button>
                  </>
                ) : <p className="rounded-sm bg-light-surface-container p-4 font-body text-body-md text-light-on-surface-variant">Kesempatan ini sudah ditutup.</p>}
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state flex flex-col items-center py-14">
      <span className="text-3xl" aria-hidden="true">⌕</span>
      <h2 className="card-title mt-3">{title}</h2>
      <p className="mt-1 max-w-md">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
