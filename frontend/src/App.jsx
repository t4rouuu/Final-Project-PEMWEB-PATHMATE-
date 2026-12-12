import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './pages/LoginPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'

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
        element={token ? <Navigate to="/profile" replace /> : <LoginPage onLogin={login} />}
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
      <Route path="*" element={<Navigate to={token ? '/profile' : '/login'} replace />} />
    </Routes>
  )
}
