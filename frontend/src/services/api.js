const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/$/, '')

export async function request(path, { token, ...options } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    const error = new Error('Tidak dapat terhubung ke server. Periksa koneksi atau alamat API.')
    error.status = 0
    throw error
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(
      body?.message || body?.error || `Permintaan gagal (${response.status}).`,
    )
    error.status = response.status
    error.fieldErrors = body?.errors && typeof body.errors === 'object' ? body.errors : {}
    throw error
  }

  return body
}

export const authApi = {
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
}

export const profileApi = {
  get: (token) => request('/users/me', { token }),
  update: (token, payload) =>
    request('/users/me', { token, method: 'PATCH', body: JSON.stringify(payload) }),
  getSkills: (token) => request('/skills', { token }),
  addSkill: (token, payload) =>
    request('/users/me/skills', { token, method: 'POST', body: JSON.stringify(payload) }),
  removeSkill: (token, skillId) =>
    request(`/users/me/skills/${encodeURIComponent(skillId)}`, { token, method: 'DELETE' }),
}
