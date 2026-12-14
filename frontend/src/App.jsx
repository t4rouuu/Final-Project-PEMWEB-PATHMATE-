import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './pages/LoginPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import OpportunitiesPage from './pages/OpportunitiesPage.jsx'
import TeamsPage from './pages/TeamsPage.jsx'
import TeamDetailPage from './pages/TeamDetailPage.jsx'
import GoalsPage from './pages/GoalsPage.jsx'
import GoalDetailPage from './pages/GoalDetailPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem('pathmate_token') || sessionStorage.getItem('pathmate_token'),
  )

  function login(authToken, rememberMe) {
    localStorage.removeItem('pathmate_token')
    sessionStorage.removeItem('pathmate_token')
    const storage = rememberMe ? localStorage : sessionStorage
    storage.setItem('pathmate_token', authToken)
    setToken(authToken)
  }

  function logout() {
    localStorage.removeItem('pathmate_token')
    sessionStorage.removeItem('pathmate_token')
    setToken(null)
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={token ? <Navigate to="/dashboard" replace /> : <LoginPage onLogin={login} />}
      />
      <Route
        path="/profile"
        element={
          token ? (
            <ProfilePage token={token} onLogout={logout} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/opportunities"
        element={token ? <OpportunitiesPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/teams"
        element={token ? <TeamsPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/teams/:opportunityId"
        element={token ? <TeamDetailPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/goals"
        element={token ? <GoalsPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/goals/:goalId"
        element={token ? <GoalDetailPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/dashboard"
        element={token ? <DashboardPage token={token} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      <Route path="*" element={<Navigate to={token ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}
