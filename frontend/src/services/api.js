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

export const opportunityApi = {
  list: (token, filters = {}) => {
    const params = new URLSearchParams()
    if (filters.q) params.set('q', filters.q)
    if (filters.category) params.set('category', filters.category)
    if (filters.skill) params.set('skill', filters.skill)
    if (filters.mine) params.set('mine', 'true')
    if (filters.sort) params.set('sort', filters.sort)
    if (filters.page) params.set('page', String(filters.page))
    if (filters.pageSize) params.set('pageSize', String(filters.pageSize))
    const query = params.toString()
    return request(`/opportunities${query ? `?${query}` : ''}`, { token })
  },
  categories: (token, { mine = false } = {}) =>
    request(`/opportunities/categories${mine ? '?mine=true' : ''}`, { token }),
  get: (token, id) => request(`/opportunities/${encodeURIComponent(id)}`, { token }),
  create: (token, payload) =>
    request('/opportunities', { token, method: 'POST', body: JSON.stringify(payload) }),
  update: (token, id, payload) =>
    request(`/opportunities/${encodeURIComponent(id)}`, {
      token,
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (token, id) =>
    request(`/opportunities/${encodeURIComponent(id)}`, { token, method: 'DELETE' }),
  applications: (token, id) =>
    request(`/opportunities/${encodeURIComponent(id)}/applications`, { token }),
  apply: (token, id, cvReference) =>
    request(`/opportunities/${encodeURIComponent(id)}/applications`, {
      token,
      method: 'POST',
      body: JSON.stringify({ message: cvReference }),
    }),
  myApplications: (token) => request('/applications/me', { token }),
}

export const teamApi = {
  list: (token) => request('/teams', { token }),
  get: (token, opportunityId) => request(`/teams/${encodeURIComponent(opportunityId)}`, { token }),
}

export const applicationApi = {
  updateStatus: (token, applicationId, status) =>
    request(`/applications/${encodeURIComponent(applicationId)}/status`, {
      token,
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
}

export const goalApi = {
  list: (token) => request('/goals', { token }),
  get: (token, goalId) => request(`/goals/${encodeURIComponent(goalId)}`, { token }),
  create: (token, payload) => request('/goals', { token, method: 'POST', body: JSON.stringify(payload) }),
  update: (token, goalId, payload) =>
    request(`/goals/${encodeURIComponent(goalId)}`, { token, method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (token, goalId) => request(`/goals/${encodeURIComponent(goalId)}`, { token, method: 'DELETE' }),
  opportunityOptions: (token) => request('/goals/opportunity-options', { token }),
  createTask: (token, goalId, payload) =>
    request(`/goals/${encodeURIComponent(goalId)}/tasks`, { token, method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (token, goalId, taskId, payload) =>
    request(`/goals/${encodeURIComponent(goalId)}/tasks/${encodeURIComponent(taskId)}`, {
      token,
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeTask: (token, goalId, taskId) =>
    request(`/goals/${encodeURIComponent(goalId)}/tasks/${encodeURIComponent(taskId)}`, { token, method: 'DELETE' }),
}

export const dashboardApi = {
  get: (token, filters = {}) => {
    const params = new URLSearchParams()
    if (filters.category) params.set('category', filters.category)
    if (filters.status) params.set('status', filters.status)
    const query = params.toString()
    return request(`/dashboard${query ? `?${query}` : ''}`, { token })
  },
}
