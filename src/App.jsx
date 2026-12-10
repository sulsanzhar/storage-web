import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Header from './components/Header'
import { ORNAMENT_VARS } from './components/Ornament'
import { ToastProvider } from './components/Toast'
import Hero from './sections/Hero'
import { Categories, Features, Situations } from './sections/Features'
import AiFit from './sections/AiFit'
import { HowItWorks, Popular } from './sections/Places'
import { ListSteps, Owners } from './sections/Owners'
import MapSection from './sections/MapSection'
import { Cta, Faq, Footer } from './sections/Bottom'
import AuthModal from './app/AuthModal'
import Dashboard from './app/Dashboard'
import LoginPage from './pages/LoginPage'
import { fetchMe, logoutSession } from './api/auth'
import { clearTokens, hasAccessToken, setUnauthorizedHandler } from './api/client'
import { loadGuestFavorites, saveGuestFavorites } from './api/favorites'

const LAST_PHONE_KEY = 'storage-spaces-last-phone'

function loadLastPhone() {
  try {
    return localStorage.getItem(LAST_PHONE_KEY) || ''
  } catch {
    return ''
  }
}

function saveLastPhone(phone) {
  try {
    if (phone) localStorage.setItem(LAST_PHONE_KEY, phone)
    else localStorage.removeItem(LAST_PHONE_KEY)
  } catch {
  }
}

function Landing({ lang, onLang, onAuth }) {
  const [category, setCategory] = useState('garage')
  const [liked, setLiked] = useState(loadGuestFavorites)

  const toggleLike = (id) =>
    setLiked((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
      saveGuestFavorites(next)
      return next
    })

  const handleSearch = () => document.getElementById('popular')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <>
      <Header lang={lang} onLang={onLang} onAuth={onAuth} />
      <main>
        <Hero onSearch={handleSearch} />
        <Features />
        <Situations />
        <Categories active={category} onSelect={setCategory} />
        <AiFit />
        <Popular liked={liked} onLike={toggleLike} />
        <HowItWorks />
        <Owners />
        <ListSteps />
        <MapSection />
        <Faq />
        <Cta />
      </main>
      <Footer lang={lang} onLang={onLang} />
    </>
  )
}

export default function App() {
  const [lang, setLang] = useState('RU')
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(() => !hasAccessToken())
  const [authMode, setAuthMode] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    fetchMe()
      .then((me) => {
        if (!active) return
        if (me) {
          setUser(me)
          if (me.phone) saveLastPhone(me.phone)
        }
      })
      .catch(() => {
        if (active) {
          clearTokens()
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setAuthReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  const forceSessionExpired = useCallback(() => {
    clearTokens()
    setUser(null)
    navigate('/login?out=revoked', { replace: true })
    window.scrollTo({ top: 0 })
  }, [navigate])

  useEffect(() => {
    setUnauthorizedHandler(forceSessionExpired)
    return () => setUnauthorizedHandler(null)
  }, [forceSessionExpired])

  const handleAuthSuccess = (authedUser) => {
    setUser(authedUser)
    if (authedUser?.phone) saveLastPhone(authedUser.phone)
    setAuthMode(null)
    navigate('/', { replace: true })
    window.scrollTo({ top: 0 })
  }

  const updateUser = useCallback((patchOrUser) => {
    setUser((u) => {
      if (!u) return u
      const next = { ...u, ...patchOrUser }
      if (next.phone) saveLastPhone(next.phone)
      return next
    })
  }, [])

  const logout = useCallback(
    async ({ all = false, deleted = false, skipApi = false } = {}) => {
      if (!skipApi && !deleted) {
        await logoutSession(all)
      } else {
        clearTokens()
      }
      if (deleted) saveLastPhone('')
      setUser(null)
      navigate(deleted ? '/' : `/login?out=${all ? 'all' : '1'}`, { replace: true })
      window.scrollTo({ top: 0 })
    },
    [navigate],
  )

  if (!authReady) {
    return (
      <ToastProvider>
        <div className="app" style={ORNAMENT_VARS} />
      </ToastProvider>
    )
  }

  return (
    <ToastProvider>
      <div className="app" style={ORNAMENT_VARS}>
        {user ? (
          <Dashboard
            key={user.id}
            user={user}
            lang={lang}
            onLang={setLang}
            onLogout={logout}
            onUpdateUser={updateUser}
            onSessionRevoked={forceSessionExpired}
          />
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                <Landing
                  lang={lang}
                  onLang={setLang}
                  onAuth={(mode) => (mode === 'login' ? navigate('/login') : setAuthMode(mode))}
                />
              }
            />
            <Route
              path="/login"
              element={
                <LoginPage
                  lastPhone={loadLastPhone()}
                  onLogin={handleAuthSuccess}
                  onOpenRegister={() => setAuthMode('signup')}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
        <AuthModal
          mode={authMode}
          onMode={(mode) => {
            if (mode === 'login-page') {
              setAuthMode(null)
              navigate('/login')
            } else {
              setAuthMode(mode)
            }
          }}
          onClose={() => setAuthMode(null)}
          onAuth={handleAuthSuccess}
        />
      </div>
    </ToastProvider>
  )
}
