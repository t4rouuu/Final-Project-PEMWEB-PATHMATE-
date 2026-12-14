import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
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

export default function ProfilePage({ token, onLogout }) {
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
      <div className="flex min-h-screen items-center justify-center bg-light-surface font-body text-light-on-surface-variant">
        <span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-light-primary border-t-transparent" />
        Memuat profil…
      </div>
    )
  }

  const userName = profile.fullName || 'Student'
  const userSkills = skills || []

  return (
    <div className="profile-page relative flex min-h-screen flex-col overflow-clip bg-light-surface text-light-on-surface">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[980px] w-full text-light-surface-wave"
        viewBox="0 0 1440 980"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M-120 200 C 160 40, 320 460, 580 300 C 820 150, 960 620, 1240 340 C 1380 200, 1480 90, 1560 140"
          stroke="currentColor"
          strokeWidth="190"
          strokeLinecap="round"
        />
        <circle cx="1320" cy="760" r="240" fill="currentColor" opacity=".65" />
        <circle cx="110" cy="860" r="180" fill="currentColor" opacity=".45" />
      </svg>

      <Navbar onLogout={logout} />

      <main className="page-container relative z-10 flex-1">
        <section className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-xl bg-light-primary-container p-8 text-white shadow-md md:flex-row md:items-center">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -right-12 h-64 w-64 text-white opacity-10"
            viewBox="0 0 200 200"
            fill="none"
          >
            <circle cx="100" cy="100" r="90" fill="currentColor" />
          </svg>
          <div className="relative z-10 flex items-center gap-5">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-white font-headline text-headline-lg text-light-primary">
              {initials(userName) || 'S'}
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-headline text-headline-lg">{userName}</h1>
                <span className="rounded-full bg-success-container px-2.5 py-0.5 font-label text-label-md text-on-success-container">
                  STUDENT
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-primary-container">
                {[profile.department, profile.semester && `Semester ${profile.semester}`]
                  .filter(Boolean)
                  .join(' · ') || 'Lengkapi profil akademikmu'}
              </p>
              <span className="font-mono text-mono-md text-light-on-primary-container">
                {profile.email}
              </span>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-3 self-start rounded-md border border-white/20 bg-ink/80 px-5 py-3 text-white md:self-auto">
            <div>
              <p className="font-headline text-headline-md tabular-nums">{userSkills.length}</p>
              <p className="font-body text-body-sm text-light-on-primary-container">Skills Listed</p>
            </div>
          </div>
        </section>

        {(error || message) && (
          <Alert success={Boolean(message)}>{message || error}</Alert>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-label="Edit Student Profile"
            className="card overflow-hidden lg:col-span-7"
          >
            <SectionHeader title="Profile Details" icon="badge" />
            <form className="flex flex-col gap-4 p-6" onSubmit={saveProfile}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ProfileField
                  label="Full Name"
                  name="fullName"
                  value={profile.fullName}
                  onChange={updateProfile}
                  error={profileErrors.fullName}
                  required
                />
                <ProfileField
                  label="Student ID (NRP)"
                  name="nrp"
                  value={profile.nrp}
                  onChange={updateProfile}
                  error={profileErrors.nrp}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ProfileField
                  label="Department / Major"
                  name="department"
                  value={profile.department}
                  onChange={updateProfile}
                  error={profileErrors.department}
                />
                <label className="form-label">
                  <span>Current Semester</span>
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
                <span>Short Bio</span>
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
                label="GitHub / Portfolio Link"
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
                  {savingProfile ? 'Saving…' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </section>

          <aside className="lg:col-span-5">
            <section
              aria-label="Manage Skills"
              className="card overflow-hidden"
            >
              <SectionHeader title="My Skills (UserSkill)" icon="construction">
                <span className="rounded-full bg-light-secondary-container px-2.5 py-0.5 font-mono text-mono-md text-light-on-secondary-container">
                  {userSkills.length} skills
                </span>
              </SectionHeader>
              <div className="flex flex-col gap-5 p-6">
                <div className="flex flex-col gap-2.5">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Active Skills on Your Profile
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
                            aria-label={`Remove ${skill.name}`}
                            disabled={removingId === (skill.skillId ?? skill.id)}
                            onClick={() => removeSkill(skill)}
                            className="inline-flex items-center justify-center rounded-full p-0.5 hover:bg-white disabled:opacity-50"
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
                  <span className="font-label text-label-lg font-medium">Add Skill from Catalog</span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Select skill"
                      className={fieldClass}
                      value={selectedSkill}
                      onChange={(event) => setSelectedSkill(event.target.value)}
                      required
                    >
                      <option value="">Select skill...</option>
                      {availableSkills.map((skill) => (
                        <option key={skill.id} value={skill.id}>
                          {skill.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Skill proficiency"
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
                      ? 'Adding…'
                      : availableSkills.length
                        ? 'Add Skill to Profile'
                        : 'No more skills available'}
                  </button>
                </form>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="relative z-10 border-t border-light-outline-variant bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-4 sm:px-8 font-body text-body-sm text-light-on-surface-variant sm:flex-row">
          <p>PATHMATE — Student Growth &amp; Opportunity Platform</p>
          <p className="font-label text-label-md">Discover · Plan · Connect</p>
        </div>
      </footer>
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
