import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import AppFooter from '../components/AppFooter.jsx'
import Navbar from '../components/Navbar.jsx'
import { profileApi } from '../services/api.js'

const initialProfile = {
  fullName: '',
  email: '',
  nrp: '',
  department: '',
  semester: '1',
  bio: '',
  portfolioUrl: '',
}

const fieldClass = 'form-input'
const levels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']

function unwrapArray(result) {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.data)) return result.data
  return []
}

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export default function ProfilePage({ token, onLogout, navbarUserName, onUserNameChange }) {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(initialProfile)
  const [skills, setSkills] = useState([])
  const [catalog, setCatalog] = useState([])
  const [selectedSkill, setSelectedSkill] = useState('')
  const [selectedLevel, setSelectedLevel] = useState('INTERMEDIATE')
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingSkill, setSavingSkill] = useState(false)
  const [removingId, setRemovingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [profileErrors, setProfileErrors] = useState({})

  useEffect(() => {
    // Mencegah respons lama mengubah halaman yang sudah ditinggalkan.
    let active = true
    async function loadProfile() {
      setLoading(true)
      setError('')
      try {
        const profileResult = await profileApi.get(token)
        const catalogResult = await profileApi.getSkills(token)
        if (!active) return
        const user = profileResult?.data || profileResult?.user || profileResult
        setProfile({
          ...initialProfile,
          ...user,
          semester: String(user.semester || 1),
          skills: undefined,
        })
        setSkills(Array.isArray(user.skills) ? user.skills : [])
        setCatalog(unwrapArray(catalogResult))
      } catch (requestError) {
        if (!active) return
        if (requestError.status === 401) {
          onLogout()
          navigate('/login', { replace: true })
          return
        }
        setError(requestError.message || 'Profil tidak dapat dimuat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadProfile()
    return () => {
      active = false
    }
  }, [token])

  const assignedSkillIds = skills.map((skill) => String(skill.id ?? skill.skillId))
  const availableSkills = catalog.filter(
    (skill) => !assignedSkillIds.includes(String(skill.id)),
  )

  function updateProfile(event) {
    setProfile((current) => ({ ...current, [event.target.name]: event.target.value }))
    setProfileErrors((current) => ({ ...current, [event.target.name]: undefined }))
    setError('')
    setMessage('')
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSavingProfile(true)
    setError('')
    setMessage('')
    setProfileErrors({})
    try {
      const payload = {
        fullName: profile.fullName.trim(),
        nrp: profile.nrp.trim(),
        department: profile.department.trim(),
        semester: Number(profile.semester),
        bio: profile.bio.trim(),
        portfolioUrl: profile.portfolioUrl.trim(),
      }
      const result = await profileApi.update(token, payload)
      const user = result?.data || result?.user || result
      setProfile((current) => ({ ...current, ...user, semester: String(user.semester || current.semester) }))
      // Perbarui inisial di Navbar setelah nama berhasil disimpan.
      if (user.fullName) onUserNameChange(user.fullName)
      setMessage('Perubahan profil berhasil disimpan.')
    } catch (requestError) {
      setError(requestError.message || 'Profil gagal disimpan.')
      setProfileErrors(requestError.fieldErrors || {})
    } finally {
      setSavingProfile(false)
    }
  }

  async function addSkill(event) {
    event.preventDefault()
    if (!selectedSkill) return
    setSavingSkill(true)
    setError('')
    setMessage('')
    try {
      const result = await profileApi.addSkill(token, {
        skillId: selectedSkill,
        level: selectedLevel,
      })
      const assigned = result?.data || result?.userSkill || result
      const skill = catalog.find((item) => String(item.id) === String(selectedSkill))
      setSkills((current) => [
        ...current,
        {
          ...assigned,
          id: skill.id,
          skillId: skill.id,
          name: skill.name,
          level: assigned.level || selectedLevel,
        },
      ])
      setSelectedSkill('')
      setMessage('Skill berhasil ditambahkan ke profil.')
    } catch (requestError) {
      setError(requestError.message || 'Skill gagal ditambahkan.')
    } finally {
      setSavingSkill(false)
    }
  }

  async function removeSkill(skill) {
    const skillId = skill.skillId ?? skill.id
    setRemovingId(skillId)
    setError('')
    setMessage('')
    try {
      await profileApi.removeSkill(token, skillId)
      setSkills((current) =>
        current.filter((item) => String(item.skillId ?? item.id) !== String(skillId)),
      )
      setMessage(`${skill.name} berhasil dihapus dari profil.`)
    } catch (requestError) {
      setError(requestError.message || 'Skill gagal dihapus.')
    } finally {
      setRemovingId(null)
    }
  }

  function logout() {
    onLogout()
    navigate('/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-light-surface">
        <p className="loading-text">Memuat profil…</p>
      </div>
    )
  }

  const userName = profile.fullName || 'Mahasiswa'
  const userSkills = skills || []

  return (
    <div className="page-shell">
      <Navbar onLogout={logout} userName={navbarUserName} />

      <main className="page-container">
        <section className="page-hero">
          <div className="page-hero-main flex-row flex-wrap items-center justify-start gap-5">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-light-primary font-headline text-headline-md text-white">
              {initials(userName) || 'S'}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="hero-title">{userName}</h1>
                <span className="badge-success">
                  MAHASISWA
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {[profile.department, profile.semester && `Semester ${profile.semester}`]
                  .filter(Boolean)
                  .join(' · ') || 'Lengkapi profil akademikmu'}
              </p>
              <span className="break-all font-mono text-mono-md text-light-on-surface-variant">
                {profile.email}
              </span>
            </div>
          </div>
          <div className="page-hero-side justify-center">
            <p className="hero-stat">{userSkills.length}</p>
            <p className="hero-side-text">Skill terdaftar</p>
          </div>
        </section>

        {(error || message) && (
          <Alert success={Boolean(message)}>{message || error}</Alert>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-label="Ubah profil mahasiswa"
            className="card overflow-hidden lg:col-span-7"
          >
            <SectionHeader title="Detail Profil" icon="badge" />
            <form className="flex flex-col gap-4 p-6" onSubmit={saveProfile}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ProfileField
                  label="Nama lengkap"
                  name="fullName"
                  value={profile.fullName}
                  onChange={updateProfile}
                  error={profileErrors.fullName}
                  required
                />
                <ProfileField
                  label="Nomor mahasiswa (NRP)"
                  name="nrp"
                  value={profile.nrp}
                  onChange={updateProfile}
                  error={profileErrors.nrp}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ProfileField
                  label="Departemen / program studi"
                  name="department"
                  value={profile.department}
                  onChange={updateProfile}
                  error={profileErrors.department}
                />
                <label className="form-label">
                  <span>Semester saat ini</span>
                  <select
                    className={fieldClass}
                    name="semester"
                    value={profile.semester}
                    onChange={updateProfile}
                  >
                    {Array.from({ length: 14 }, (_, index) => index + 1).map((semester) => (
                      <option key={semester} value={semester}>
                        Semester {semester}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="form-label">
                <span>Bio singkat</span>
                <textarea
                  className={fieldClass}
                  name="bio"
                  rows="3"
                  value={profile.bio}
                  onChange={updateProfile}
                  maxLength={500}
                />
              </label>
              <ProfileField
                label="Tautan GitHub / portofolio"
                name="portfolioUrl"
                type="url"
                value={profile.portfolioUrl}
                onChange={updateProfile}
                error={profileErrors.portfolioUrl}
                placeholder="https://"
              />
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="btn-primary"
                >
                  {savingProfile ? 'Menyimpan…' : 'Simpan perubahan profil'}
                </button>
              </div>
            </form>
          </section>

          <aside className="lg:col-span-5">
            <section
              aria-label="Kelola skill"
              className="card overflow-hidden"
            >
              <SectionHeader title="Skill Saya" icon="construction">
                <span className="badge-info">
                  {userSkills.length} skills
                </span>
              </SectionHeader>
              <div className="flex flex-col gap-5 p-6">
                <div className="flex flex-col gap-2.5">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Skill aktif di profilmu
                  </span>
                  {userSkills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {userSkills.map((skill) => (
                        <span
                          key={skill.skillId ?? skill.id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-light-secondary-container px-3 py-1.5 font-label text-label-md text-light-on-secondary-container"
                        >
                          {skill.name} · {formatLevel(skill.level)}
                          <button
                            type="button"
                            aria-label={`Hapus skill ${skill.name}`}
                            disabled={removingId === (skill.skillId ?? skill.id)}
                            onClick={() => removeSkill(skill)}
                            className="chip-remove"
                          >
                            <span className="material-symbols-outlined text-sm" aria-hidden="true">
                              close
                            </span>
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-sm bg-light-surface-container-low p-3 font-body text-body-md text-light-on-surface-variant">
                      Belum ada skill. Tambahkan skill agar lebih mudah ditemukan partner.
                    </p>
                  )}
                </div>

                <form className="flex flex-col gap-3 border-t border-light-surface-container-high pt-4" onSubmit={addSkill}>
                  <span className="font-label text-label-lg font-medium">Tambahkan skill dari katalog</span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Pilih skill"
                      className={fieldClass}
                      value={selectedSkill}
                      onChange={(event) => setSelectedSkill(event.target.value)}
                      required
                    >
                      <option value="">Pilih skill...</option>
                      {availableSkills.map((skill) => (
                        <option key={skill.id} value={skill.id}>
                          {skill.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Tingkat kemahiran skill"
                      className={fieldClass}
                      value={selectedLevel}
                      onChange={(event) => setSelectedLevel(event.target.value)}
                    >
                      {levels.map((level) => (
                        <option key={level} value={level}>
                          {formatLevel(level)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={savingSkill || !availableSkills.length}
                    className="btn-primary w-full"
                  >
                    {savingSkill
                      ? 'Menambahkan…'
                      : availableSkills.length
                        ? 'Tambahkan skill ke profil'
                        : 'Tidak ada skill lain'}
                  </button>
                </form>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <AppFooter />
    </div>
  )
}

function ProfileField({ label, name, type = 'text', value, onChange, error, ...props }) {
  return (
    <label className="form-label">
      <span>{label}</span>
      <input
        className={`${fieldClass} ${error ? 'border-light-error' : ''}`}
        type={type}
        name={name}
        value={value || ''}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        {...props}
      />
      {error && (
        <span className="form-error" role="alert">
          {Array.isArray(error) ? error[0] : error}
        </span>
      )}
    </label>
  )
}

function SectionHeader({ title, icon, children }) {
  return (
    <header className="card-header">
      <h2 className="section-title">{title}</h2>
      {children || (
        <span className="material-symbols-outlined text-xl text-light-primary" aria-hidden="true">
          {icon}
        </span>
      )}
    </header>
  )
}

function formatLevel(level = '') {
  return level.toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())
}
