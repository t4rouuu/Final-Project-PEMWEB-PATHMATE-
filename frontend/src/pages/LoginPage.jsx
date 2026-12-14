import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../services/api.js'
import Alert from '../components/Alert.jsx'

const inputClass =
  'w-full rounded-sm border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary'

function Icon({ children, className = '' }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {children}
    </span>
  )
}

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [form, setForm] = useState({ fullName: '', department: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setFieldErrors((current) => ({ ...current, [event.target.name]: undefined }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)
    try {
      const payload =
        mode === 'login'
          ? { email: form.email.trim(), password: form.password }
          : {
              fullName: form.fullName.trim(),
              department: form.department.trim(),
              email: form.email.trim(),
              password: form.password,
            }
      const result = await (mode === 'login' ? authApi.login(payload) : authApi.register(payload))
      if (!result?.token) throw new Error('Server tidak mengembalikan token autentikasi.')
      onLogin(result.token, rememberMe)
      navigate('/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Terjadi kesalahan. Silakan coba lagi.')
      setFieldErrors(requestError.fieldErrors || {})
    } finally {
      setLoading(false)
    }
  }

  const tabClass = (selected) =>
    `rounded-full px-5 py-2 font-label text-label-md transition-colors duration-state-change ${
      selected
        ? 'bg-ink text-on-ink'
        : 'text-light-on-surface-variant hover:text-light-on-surface'
    }`

  return (
    <main className="auth-page relative flex min-h-screen items-center justify-center overflow-hidden bg-light-surface px-6 py-10 text-light-on-surface">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-full w-full text-light-surface-wave"
        viewBox="0 0 1440 960"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M-120 220 C 180 40, 340 500, 620 320 C 860 160, 1000 660, 1280 360 C 1400 220, 1490 120, 1560 160"
          stroke="currentColor"
          strokeWidth="190"
          strokeLinecap="round"
        />
        <circle cx="1290" cy="760" r="240" fill="currentColor" opacity=".65" />
        <circle cx="140" cy="820" r="180" fill="currentColor" opacity=".45" />
      </svg>

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container-lowest shadow-xl lg:grid-cols-12">
        <section className="auth-brand relative flex min-h-[420px] flex-col justify-between gap-8 overflow-hidden bg-light-primary p-8 text-light-on-primary lg:col-span-5">
          <div className="absolute inset-0 bg-gradient-to-b from-light-primary/90 via-light-primary/80 to-ink/90" />
          <svg aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-20 h-80 w-80 text-light-surface-wave opacity-20" viewBox="0 0 200 200" fill="none">
            <circle cx="100" cy="100" r="88" fill="currentColor" />
            <circle cx="150" cy="70" r="44" fill="currentColor" />
          </svg>
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-light-primary">
              <Icon className="text-xl">route</Icon>
            </span>
            <span className="font-headline text-title-lg tracking-tight">PATHMATE</span>
          </div>
          <div className="relative z-10 flex flex-col gap-3">
            <span className="self-start rounded-full border border-white/25 bg-white/15 px-3 py-1 font-label text-label-md">
              PLATFORM PENGEMBANGAN MAHASISWA
            </span>
            <h1 className="font-headline text-headline-lg">
              Temukan peluang. Rencanakan progres. Berkembang bersama.
            </h1>
            <p className="font-body text-body-md text-light-on-primary-container">
              Terhubung dengan rekan kampus, pantau persiapan, dan ikuti kompetisi dengan percaya diri.
            </p>
          </div>
          <ul className="relative z-10 flex flex-col gap-2.5 border-t border-white/20 pt-4 font-body text-body-md text-light-on-primary-container">
            <li className="flex items-center gap-2.5">
              <Icon className="text-lg text-white">explore</Icon>
              Temukan hackathon, PKM, dan proyek kampus
            </li>
            <li className="flex items-center gap-2.5">
              <Icon className="text-lg text-white">checklist</Icon>
              Rencanakan goal pribadi dan tugas persiapan
            </li>
            <li className="flex items-center gap-2.5">
              <Icon className="text-lg text-white">groups</Icon>
              Temukan tim berdasarkan skill dan slot yang tersedia
            </li>
          </ul>
        </section>

        <section className="flex flex-col justify-between gap-6 p-8 md:p-10 lg:col-span-7">
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4 border-b border-light-surface-container-high pb-4">
              <div
                className="inline-flex rounded-full border border-light-outline-variant bg-light-surface-container-low p-1"
                role="tablist"
                aria-label="                Mode autentikasi"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={tabClass(mode === 'login')}
                  onClick={() => {
                    setMode('login')
                    setError('')
                  }}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  className={tabClass(mode === 'register')}
                  onClick={() => {
                    setMode('register')
                    setError('')
                  }}
                >
                  Daftar
                </button>
              </div>
              <span className="font-mono text-mono-md text-light-on-surface-variant">JWT</span>
            </div>

            <form className="flex flex-col gap-4" onSubmit={submit}>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md">
                  {mode === 'login'
                    ? 'Masuk ke akun mahasiswa'
                    : 'Buat akun mahasiswa'}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {mode === 'login'
                    ? 'Gunakan email kampus dan kata sandi untuk melanjutkan.'
                    : 'Bergabung dengan PATHMATE untuk menemukan peluang dan rekan satu tim.'}
                </p>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label="Nama lengkap"
                    name="fullName"
                    value={form.fullName}
                    onChange={updateField}
                    error={fieldErrors.fullName}
                    required
                    autoComplete="name"
                  />
                  <Field
                    label="Departemen / program studi"
                    name="department"
                    value={form.department}
                    onChange={updateField}
                    error={fieldErrors.department}
                    required
                    autoComplete="organization-title"
                  />
                </div>
              )}

              <Field
                label="Email mahasiswa"
                name="email"
                type="email"
                value={form.email}
                onChange={updateField}
                error={fieldErrors.email}
                required
                autoComplete="email"
                placeholder="you@student.its.ac.id"
                icon="mail"
              />
              <Field
                label="Kata sandi"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={updateField}
                error={fieldErrors.password}
                required
                minLength={mode === 'register' ? 8 : undefined}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? 'Masukkan kata sandi' : 'Minimal 8 karakter'}
                icon="lock"
                trailing={
                  <button
                    type="button"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 text-light-on-surface-variant hover:text-light-on-surface"
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    <Icon className="text-lg">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </Icon>
                  </button>
                }
              />

              {mode === 'login' && (
                <label className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Tetap masuk
                  </span>
                </label>
              )}

              {error && <Alert>{error}</Alert>}
              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full rounded-full bg-ink px-5 py-3 text-center font-label text-label-lg text-on-ink transition-colors hover:bg-light-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? 'Mohon tunggu…'
                  : mode === 'login'
                    ? 'Masuk ke PATHMATE'
                    : 'Buat akun mahasiswa'}
              </button>
            </form>
          </div>
          <p className="border-t border-light-surface-container-high pt-4 font-body text-body-sm text-light-on-surface-variant">
            Modul manajemen pengguna · Diamankan dengan JWT &amp; bcrypt
          </p>
        </section>
      </div>
    </main>
  )
}

function Field({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  icon,
  trailing,
  ...inputProps
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-md">{label}</span>
      <span className="relative flex items-center">
        {icon && (
          <Icon className="pointer-events-none absolute left-3.5 text-lg text-light-on-surface-variant">
            {icon}
          </Icon>
        )}
        <input
          className={`${inputClass} ${icon ? 'pl-10' : ''} ${trailing ? 'pr-11' : ''} ${
            error ? 'border-light-error' : ''
          }`}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
          {...inputProps}
        />
        {trailing}
      </span>
      {error && (
        <span id={`${name}-error`} className="font-body text-body-sm text-light-error" role="alert">
          {Array.isArray(error) ? error[0] : error}
        </span>
      )}
    </label>
  )
}
