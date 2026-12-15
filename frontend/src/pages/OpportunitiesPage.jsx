import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import ApplicationStatusBadge, { applicationStatusLabels } from '../components/ApplicationStatusBadge.jsx'
import { opportunityApi, profileApi } from '../services/api.js'

const inputClass = 'form-input'
const buttonClass = 'btn-primary'
const sortChoices = [
  ['newest', 'Terbaru'],
  ['oldest', 'Terlama'],
  ['title_asc', 'Judul A–Z'],
  ['title_desc', 'Judul Z–A'],
]
const MAX_REQUIRED_SKILLS = 20
const emptyForm = {
  title: '',
  description: '',
  category: '',
  requiredSkills: [],
  location: '',
  deadline: '',
  maxMembers: '',
  status: 'OPEN',
}

function formatDate(value) {
  if (!value) return 'Tidak ditentukan'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value))
}

// Gabungkan beberapa daftar nama skill: tanpa duplikat, kosong dibuang, urut abjad.
function mergeSkillNames(...lists) {
  return [...new Set(lists.flat().filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'))
}

// Nama skill dibandingkan tanpa beda huruf besar/kecil dan tanpa spasi di tepi.
function normalizeSkill(name) {
  return String(name).trim().toLowerCase()
}

/*
 * Hitung kesesuaian skill pengguna dengan skill yang dibutuhkan (level skill tidak dihitung).
 * Skill yang dibutuhkan dengan nama sama (beda huruf besar/kecil) dihitung satu kali.
 * percentage bernilai null jika kesempatan tidak membutuhkan skill apa pun.
 */
function calculateSkillMatch(requiredSkills, userSkills) {
  const owned = new Set(userSkills.map(normalizeSkill))
  const seen = new Set()
  const required = []
  for (const name of requiredSkills) {
    const key = normalizeSkill(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    required.push(name.trim())
  }
  const matched = required.filter((name) => owned.has(normalizeSkill(name)))
  const missing = required.filter((name) => !owned.has(normalizeSkill(name)))
  return {
    matched,
    missing,
    requiredCount: required.length,
    percentage: required.length ? Math.round((matched.length / required.length) * 100) : null,
  }
}

// Ringkasan kesesuaian skill pada kartu Discover.
function SkillMatchSummary({ requiredSkills, mySkills }) {
  const match = mySkills.status === 'ready' ? calculateSkillMatch(requiredSkills, mySkills.names) : null
  let text = 'Memuat kesesuaian skill...'
  if (mySkills.status === 'error') text = 'Kesesuaian skill tidak tersedia'
  else if (match && !match.requiredCount) text = 'Tidak ada persyaratan skill'
  else if (match) text = `${match.matched.length} dari ${match.requiredCount} skill sesuai`
  const hasPercentage = match && match.percentage !== null

  return (
    <div className="mt-3 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-label text-label-md font-semibold text-light-on-surface">Kesesuaian skill</p>
        {hasPercentage && <span className="font-label text-label-md font-semibold tabular-nums text-light-primary">{match.percentage}%</span>}
      </div>
      {hasPercentage && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-light-surface-container-high">
          <div className="progress-fill h-full rounded-full bg-light-primary" style={{ width: `${match.percentage}%` }} />
        </div>
      )}
      <p className="mt-1.5 font-body text-body-sm text-light-on-surface-variant">{text}</p>
    </div>
  )
}

/*
 * Daftar skill yang dibutuhkan pada modal detail.
 * Jika showMatch aktif (bukan kesempatan milik sendiri), skill yang sudah dimiliki diberi tanda centang.
 */
function RequiredSkillsDetail({ requiredSkills, mySkills, showMatch }) {
  const match = showMatch && mySkills.status === 'ready' ? calculateSkillMatch(requiredSkills, mySkills.names) : null
  const matchedKeys = new Set(match ? match.matched.map(normalizeSkill) : [])

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-body text-body-md font-semibold">Skill yang dibutuhkan</h3>
        {match && match.percentage !== null && (
          <span className="chip bg-light-secondary-container text-light-primary">
            Kesesuaian skill {match.percentage}% · {match.matched.length} dari {match.requiredCount} sesuai
          </span>
        )}
      </div>
      {showMatch && mySkills.status === 'loading' && requiredSkills.length > 0 && <p className="mt-1 meta-text">Memuat kesesuaian skill...</p>}
      {showMatch && mySkills.status === 'error' && requiredSkills.length > 0 && <p className="mt-1 meta-text">Kesesuaian skill tidak tersedia</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {requiredSkills.length ? (
          requiredSkills.map((skill) => {
            if (!match) return <span key={skill} className="chip">{skill}</span>
            const owned = matchedKeys.has(normalizeSkill(skill))
            return (
              <span key={skill} className={`chip gap-1 ${owned ? 'bg-success-container text-on-success-container' : ''}`}>
                <span className={`material-symbols-outlined text-[14px] ${owned ? 'text-success' : ''}`} aria-hidden="true">
                  {owned ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                {skill}
                <span className="sr-only">{owned ? '(sudah dimiliki)' : '(belum dimiliki)'}</span>
              </span>
            )
          })
        ) : (
          <span className="font-body text-body-md text-light-on-surface-variant">Tidak ada persyaratan skill</span>
        )}
      </div>
    </>
  )
}

/*
 * Pemilih skill untuk form kesempatan.
 * Pilihan diambil dari katalog skill; skill yang dipilih tampil sebagai chip yang bisa dihapus.
 * Skill lama yang tidak ada di katalog tetap ditampilkan sampai pengguna menghapusnya.
 */
function SkillPicker({ value, onChange, catalog, catalogStatus, onRetry, error }) {
  const available = catalog.filter((name) => !value.includes(name))
  const isFull = value.length >= MAX_REQUIRED_SKILLS

  function addSkill(name) {
    if (!name || value.includes(name) || isFull) return
    onChange([...value, name])
  }

  function removeSkill(name) {
    onChange(value.filter((item) => item !== name))
  }

  let placeholder = 'Pilih skill...'
  if (catalogStatus === 'loading') placeholder = 'Memuat daftar skill...'
  else if (catalogStatus === 'error') placeholder = 'Daftar skill gagal dimuat'
  else if (!catalog.length) placeholder = 'Katalog skill masih kosong'
  else if (isFull) placeholder = `Maksimal ${MAX_REQUIRED_SKILLS} skill`
  else if (!available.length) placeholder = 'Semua skill sudah dipilih'

  return (
    <div className="form-label">
      <label htmlFor="requiredSkills">Skill yang dibutuhkan (opsional)</label>
      <select
        id="requiredSkills"
        className={inputClass}
        value=""
        disabled={catalogStatus !== 'ready' || isFull || !available.length}
        onChange={(event) => addSkill(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {available.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
      {catalogStatus === 'error' && (
        <span className="form-error">
          Daftar skill gagal dimuat.{' '}
          <button type="button" onClick={onRetry} className="btn-link text-body-sm">Coba lagi</button>
        </span>
      )}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Skill yang dipilih">
          {value.map((name) => (
            <li key={name} className="chip gap-1 pr-1">
              {name}
              <button
                type="button"
                onClick={() => removeSkill(name)}
                className="flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-150 hover:bg-light-surface-container-high"
                aria-label={`Hapus skill ${name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className="meta-text font-normal">{value.length}/{MAX_REQUIRED_SKILLS} skill dipilih</span>
      {error && <span className="form-error">{error.join(' ')}</span>}
    </div>
  )
}

function OpportunityForm({ initial, onClose, onSave, skillCatalog, skillCatalogStatus, onRetrySkills }) {
  const [form, setForm] = useState(() =>
    initial
      ? {
          ...emptyForm,
          ...initial,
          requiredSkills: [...(initial.requiredSkills || [])],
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
      requiredSkills: form.requiredSkills,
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
        <SkillPicker
          value={form.requiredSkills}
          onChange={(requiredSkills) => setForm((current) => ({ ...current, requiredSkills }))}
          catalog={skillCatalog}
          catalogStatus={skillCatalogStatus}
          onRetry={onRetrySkills}
          error={fieldErrors.requiredSkills}
        />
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
  const [applicationCvReference, setApplicationCvReference] = useState('')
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
  // Katalog skill dimuat sekali dan dipakai bersama oleh filter Discover dan form kesempatan.
  const [skillCatalog, setSkillCatalog] = useState([])
  const [skillCatalogStatus, setSkillCatalogStatus] = useState('loading')
  // Profil pengguna (id + nama skill) dimuat sekali untuk indikator kesesuaian skill di semua kartu dan detail.
  const [mySkills, setMySkills] = useState({ status: 'loading', userId: null, names: [] })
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

  async function loadSkillCatalog() {
    setSkillCatalogStatus('loading')
    try {
      const result = await profileApi.getSkills(token)
      setSkillCatalog(mergeSkillNames((result.data || []).map((item) => item.name)))
      setSkillCatalogStatus('ready')
    } catch {
      setSkillCatalogStatus('error')
    }
  }

  useEffect(() => {
    loadCategories()
  }, [token])

  useEffect(() => {
    loadSkillCatalog()
  }, [token])

  useEffect(() => {
    let active = true
    setMySkills({ status: 'loading', userId: null, names: [] })
    profileApi
      .get(token)
      .then((result) => {
        if (!active) return
        const user = result.data || {}
        setMySkills({ status: 'ready', userId: user.id, names: (user.skills || []).map((item) => item.name) })
      })
      .catch(() => {
        if (active) setMySkills({ status: 'error', userId: null, names: [] })
      })
    return () => {
      active = false
    }
  }, [token])

  // Pilihan filter skill: katalog + skill lama yang tampil di hasil + skill yang sedang dipilih.
  const skillFilterOptions = mergeSkillNames(
    skillCatalog,
    tab === 'discover' ? opportunities.flatMap((item) => item.requiredSkills || []) : [],
    [skill, appliedFilters.skill],
  )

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
    const cvReference = applicationCvReference.trim()
    if (!cvReference) {
      setDetailError('Nama atau tautan file CV wajib diisi.')
      return
    }
    try {
      await opportunityApi.apply(token, selected.id, cvReference)
      setApplicationCvReference('')
      await openDetails(selected.id)
      setNotice('Lamaran berhasil dikirim.')
      await loadCurrentTab()
    } catch (requestError) {
      setDetailError(requestError.message || 'Lamaran gagal dikirim.')
    }
  }

  function submitFilters(event) {
    event.preventDefault()
    setAppliedFilters({ q: search.trim(), category, skill })
    setPage(1)
  }

  return (
    <div className="page-shell">
      <Navbar onLogout={onLogout} />

      <main className="page-container">
        <section className="relative flex min-h-[300px] flex-col justify-between gap-8 overflow-hidden rounded-xl bg-light-primary p-6 text-white shadow-md sm:p-8">
          <div className="absolute inset-0 bg-gradient-to-r from-light-primary/95 via-light-primary/75 to-light-primary/40" />
          <svg aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-80 w-80 text-light-surface-wave opacity-20" viewBox="0 0 200 200" fill="none">
            <circle cx="100" cy="100" r="88" fill="currentColor" />
            <circle cx="150" cy="70" r="44" fill="currentColor" />
          </svg>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <span className="self-start rounded-full border border-white/25 bg-white/10 px-3 py-1 font-label text-label-md">
              JELAJAHI · RENCANAKAN · TERHUBUNG
            </span>
            <span className="font-mono text-mono-md text-light-on-primary-container">JARINGAN KAMPUS</span>
          </div>
          <div className="relative z-10 grid items-end gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-2 lg:col-span-8">
              <h1 className="font-headline text-4xl uppercase tracking-tight sm:text-display-lg">
                Temukan peluang, bangun bersama
              </h1>
              <p className="max-w-xl font-body text-body-lg text-light-on-primary-container">
                Cari kompetisi, hackathon, dan proyek kampus yang membutuhkan skill-mu.
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-md border border-white/20 bg-ink/80 p-4 text-white lg:col-span-4">
              <div>
                <p className="font-headline text-headline-lg tabular-nums">{pagination?.total ?? opportunities.length}</p>
                <p className="font-body text-body-sm text-light-on-primary-container">kesempatan ditemukan</p>
              </div>
              <button type="button" onClick={() => setFormOpportunity(null)} className="btn-secondary shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                Buat kesempatan
              </button>
            </div>
          </div>
        </section>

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
          <section aria-label="Pencarian dan filter kesempatan" className="card">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-light-surface-container-high bg-light-surface-container-low px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-light-primary-container text-white">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
                </span>
                <h2 className="font-body text-title-lg font-semibold">Temukan tim berikutnya</h2>
              </div>
              <span className="chip">{pagination?.total ?? opportunities.length} kesempatan</span>
            </header>
            <form onSubmit={submitFilters} className="grid items-end gap-4 p-6 lg:grid-cols-12">
              <label className="form-label lg:col-span-6" htmlFor="opportunity-search">
                Cari kesempatan
                <span className="relative flex items-center">
                  <span className="material-symbols-outlined pointer-events-none absolute left-3.5 text-[20px] text-light-on-surface-variant" aria-hidden="true">search</span>
                  <input id="opportunity-search" className={`${inputClass} rounded-full pl-10`} placeholder="Judul, skill, atau kategori..." value={search} onChange={(event) => setSearch(event.target.value)} />
                </span>
              </label>
              <label className="form-label lg:col-span-2" htmlFor="opportunity-category">
                Kategori
                <select id="opportunity-category" className={`${inputClass} rounded-full`} value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">Semua kategori</option>
                  {category && !categories.includes(category) && <option value={category}>{category}</option>}
                  {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="form-label lg:col-span-2" htmlFor="opportunity-skill">
                Skill
                <select id="opportunity-skill" className={`${inputClass} rounded-full`} value={skill} onChange={(event) => setSkill(event.target.value)}>
                  <option value="">Semua skill</option>
                  {skillFilterOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <button className={`${buttonClass} lg:col-span-2`} type="submit">Cari</button>
            </form>
          </section>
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
                <article key={application.id} className="card card-interactive group flex flex-col">
                  <header className="flex items-center justify-between gap-3 border-b border-light-surface-container-high bg-light-surface-container-low px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-primary">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">explore</span>
                      </span>
                      <div className="min-w-0">
                        <p className="font-label text-label-md font-semibold text-light-primary">{application.opportunity.category}</p>
                        <h2 className="truncate font-body text-title-lg font-semibold text-light-on-surface">{application.opportunity.title}</h2>
                      </div>
                    </div>
                    <ApplicationStatusBadge status={application.status} />
                  </header>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-light-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5 font-body text-body-sm">
                        <span className="material-symbols-outlined text-base" aria-hidden="true">person</span>
                        {application.opportunity.owner.fullName}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-body text-body-sm">
                        <span className="material-symbols-outlined text-base" aria-hidden="true">event</span>
                        Dikirim {formatDate(application.createdAt)}
                      </span>
                    </div>
                    {application.message && (
                      <p className="mt-4 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3 font-body text-body-md leading-6 text-light-on-surface">
                        <span className="mb-1 block font-semibold">CV</span>
                        {application.message}
                      </p>
                    )}
                    <button type="button" onClick={() => openDetails(application.opportunity.id)} className="btn-link mt-auto self-start pt-5">
                      Lihat kesempatan →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : <EmptyState title="Belum ada lamaran" text="Lamaran yang kamu kirim akan tampil di sini." />
        ) : opportunities.length ? (
          <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {opportunities.map((opportunity) => (
              <article key={opportunity.id} className="card card-interactive flex h-full flex-col p-5">
                <div className="-mx-5 -mt-5 mb-3 flex items-center justify-between gap-3 bg-light-primary-container px-5 py-3 text-white">
                  <h2 className="line-clamp-2 font-headline text-title-lg text-white">{opportunity.title}</h2>
                  {tab === 'mine' && (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 font-label text-label-md font-semibold ${opportunity.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
                      {opportunity.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}
                    </span>
                  )}
                </div>
                <div className="mt-3 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-primary">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">groups</span>
                        </span>
                        <div>
                          <p className="font-label text-label-md font-semibold text-light-on-surface">
                            {opportunity.maxMembers === null
                              ? `${opportunity.approvedCount} anggota · tanpa batas`
                              : `${opportunity.approvedCount} / ${opportunity.maxMembers} anggota`}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {opportunity.maxMembers === null
                              ? 'Kapasitas tim tidak dibatasi'
                              : opportunity.isFull
                                ? 'Tim sudah penuh'
                                : `${opportunity.remainingSlots} slot tersisa`}
                          </p>
                        </div>
                      </div>
                      {opportunity.isFull && <span className="rounded-full bg-warning-container px-2.5 py-0.5 font-label text-label-md font-semibold text-on-warning-container">Penuh</span>}
                    </div>
                    {opportunity.maxMembers !== null && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-light-surface-container-high">
                        <div
                          className={`progress-fill h-full rounded-full ${opportunity.isFull ? 'bg-light-error' : 'bg-light-primary'}`}
                          style={{ width: `${Math.min((opportunity.approvedCount / opportunity.maxMembers) * 100, 100)}%` }}
                        />
                      </div>
                    )}
                </div>
                {tab === 'discover' && opportunity.owner.id !== mySkills.userId && (
                  <SkillMatchSummary requiredSkills={opportunity.requiredSkills || []} mySkills={mySkills} />
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-light-on-surface-variant">
                    <span className="inline-flex items-center gap-1.5 font-body text-body-sm">
                      <span className="material-symbols-outlined text-base" aria-hidden="true">person</span>
                      {tab === 'mine' ? `${opportunity._count.applications} lamaran` : opportunity.owner.fullName}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-body text-body-sm">
                      <span className="material-symbols-outlined text-base" aria-hidden="true">event</span>
                      {formatDate(opportunity.deadline)}
                    </span>
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-light-surface-container-high pt-3 mt-4">
                    <span className="font-label text-label-md text-light-primary">{opportunity.location || 'Lokasi fleksibel'}</span>
                    <button type="button" onClick={() => openDetails(opportunity.id)} className="btn-link">
                      Lihat detail →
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
      <AppFooter />

      {formOpportunity !== undefined && (
        <OpportunityForm
          initial={formOpportunity}
          onClose={() => setFormOpportunity(undefined)}
          onSave={saveOpportunity}
          skillCatalog={skillCatalog}
          skillCatalogStatus={skillCatalogStatus}
          onRetrySkills={loadSkillCatalog}
        />
      )}

      {detailLoading && <div className="modal-backdrop"><p className="card px-6 py-4 font-body text-body-md font-semibold">Memuat detail...</p></div>}

      {selected && !detailLoading && (
        <div className="modal-backdrop animate-none" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
          <section className="modal-panel max-w-5xl overflow-hidden p-0" role="dialog" aria-modal="true" aria-labelledby="opportunity-detail-title">
            {detailError && <div className="px-6 pt-6"><Alert>{detailError}</Alert></div>}
            <header className="relative overflow-hidden bg-light-primary-container p-6 text-white sm:p-8">
              <svg aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 text-white opacity-10" viewBox="0 0 200 200" fill="none">
                <circle cx="100" cy="100" r="90" fill="currentColor" />
              </svg>
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 font-label text-label-md">{selected.category}</span>
                    <span className={`rounded-full px-3 py-1 font-label text-label-md ${selected.status === 'OPEN' ? 'bg-success-container text-on-success-container' : 'bg-white/15 text-white'}`}>{selected.status === 'OPEN' ? 'Dibuka' : 'Ditutup'}</span>
                    <span className="rounded-full bg-ink/40 px-3 py-1 font-mono text-mono-md">{formatDate(selected.deadline)}</span>
                  </div>
                  <div>
                    <h2 id="opportunity-detail-title" className="font-headline text-3xl sm:text-display-lg">{selected.title}</h2>
                    <p className="mt-2 font-body text-body-md text-light-on-primary-container">Dibuat oleh {selected.owner.fullName}{selected.owner.department ? ` · ${selected.owner.department}` : ''}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="modal-close bg-white/10 text-white hover:bg-white/20 hover:text-white" aria-label="Tutup detail">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
                </button>
              </div>
            </header>
            <div className="p-6 sm:p-8">
            <div className="grid gap-3 rounded-md border border-light-surface-container-high bg-light-surface-container-low p-4 font-body text-body-md sm:grid-cols-3">
              <p><span className="meta-text block">Lokasi</span><strong>{selected.location || 'Fleksibel'}</strong></p>
              <p><span className="meta-text block">Tenggat</span><strong>{formatDate(selected.deadline)}</strong></p>
              <p><span className="meta-text block">Kapasitas</span><strong>{selected.maxMembers || 'Tidak dibatasi'}</strong></p>
            </div>
            <h3 className="mt-6 font-body text-body-md font-semibold">Tentang kesempatan</h3>
            <p className="mt-2 whitespace-pre-wrap font-body text-body-md leading-7 text-light-on-surface">{selected.description}</p>
            <RequiredSkillsDetail requiredSkills={selected.requiredSkills || []} mySkills={mySkills} showMatch={!selected.isOwner} />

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
                        {application.message && <p className="mt-2 font-body text-body-md text-light-on-surface"><strong>CV: </strong>{application.message}</p>}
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
                    <label className="form-label" htmlFor="application-cv">Nama atau tautan file CV <span aria-hidden="true"></span></label>
                    <input id="application-cv" className={`${inputClass} mt-2`} type="text" maxLength="1000" required value={applicationCvReference} onChange={(event) => setApplicationCvReference(event.target.value)} placeholder="Contoh: CV_Nama.pdf atau tautan CV" />
                    <button type="submit" className={`${buttonClass} mt-4`}>Kirim lamaran</button>
                  </>
                ) : <p className="rounded-sm bg-light-surface-container p-4 font-body text-body-md text-light-on-surface-variant">Kesempatan ini sudah ditutup.</p>}
              </form>
            )}
            </div>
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
