import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Header from './components/Header'
import { ORNAMENT_VARS } from './components/Ornament'
import { ToastProvider } from './components/Toast'
import ErrorBoundary from './components/ErrorBoundary'
import Hero from './sections/Hero'
import { Categories, Features, Situations } from './sections/Features'
import AiFit from './sections/AiFit'
import { HowItWorks, Popular } from './sections/Places'
import { ListSteps, Owners } from './sections/Owners'
import MapSection from './sections/MapSection'
import { Cta, Faq, Footer } from './sections/Bottom'
import AuthModal from './app/AuthModal'
import Dashboard from './app/Dashboard'
import { StoreContext } from './app/store'
import LoginPage from './pages/LoginPage'
import AdminPage from './pages/AdminPage'
import ListingPage from './pages/ListingPage'
import SearchPage from './search/SearchPage'
import { fetchMe, logoutSession } from './api/auth'
import { clearTokens, hasAccessToken, setUnauthorizedHandler } from './api/client'
import { loadGuestFavorites, saveGuestFavorites } from './api/favorites'
import { I18nProvider, useI18n } from './i18n'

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

const HERO_SIZE_TO_AREA = {
  '1–2 м²': 'lt5',
  '3–5 м²': 'lt5',
  '5–10 м²': '5-20',
  '10–20 м²': '5-20',
  '20+ м²': '20-40',
}

function GuestScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0 })
      return
    }
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 60)
    return () => clearTimeout(id)
  }, [pathname, hash])
  return null
}

function GuestLayout({ lang, onLang, onAuth, children }) {
  return (
    <>
      <Header lang={lang} onLang={onLang} onAuth={onAuth} />
      {children}
      <Footer lang={lang} onLang={onLang} />
    </>
  )
}

function RequireLoginRedirect() {
  const location = useLocation()
  return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
}

function Landing({ lang, onLang, onAuth, liked, onLike }) {
  const [category, setCategory] = useState('garage')
  const navigate = useNavigate()

  const handleSearch = ({ city, district, size } = {}) => {
    const params = new URLSearchParams()
    if (city === 'Алматы' && district) params.set('loc', `Алматы, ${district}`)
    else if (city) params.set('loc', city)
    if (size && HERO_SIZE_TO_AREA[size]) params.set('area', HERO_SIZE_TO_AREA[size])
    navigate(`/search${params.toString() ? `?${params}` : ''}`)
  }

  return (
    <GuestLayout lang={lang} onLang={onLang} onAuth={onAuth}>
      <main>
        <Hero onSearch={handleSearch} />
        <Features />
        <Situations />
        <Categories active={category} onSelect={setCategory} />
        <AiFit />
        <Popular liked={liked} onLike={onLike} />
        <HowItWorks />
        <Owners />
        <ListSteps />
        <MapSection />
        <Faq />
        <Cta />
      </main>
    </GuestLayout>
  )
}

function AppInner() {
  const { lang, setLang } = useI18n()
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(() => !hasAccessToken())
  const [authMode, setAuthMode] = useState(null)
  const [guestLiked, setGuestLiked] = useState(loadGuestFavorites)
  const [pendingRedirect, setPendingRedirect] = useState(null)
  const navigate = useNavigate()
  const location = useLocation()

  const toggleGuestLike = useCallback((id) => {
    setGuestLiked((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
      saveGuestFavorites(next)
      return next
    })
  }, [])

  const requireAuth = useCallback(
    (nextPath) => {
      if (nextPath) setPendingRedirect(nextPath)
      navigate('/login', { state: nextPath ? { from: nextPath } : undefined })
    },
    [navigate],
  )

  const openGuestAuth = useCallback(
    (mode) => {
      const currentPath = `${location.pathname}${location.search}`
      const returnPath = location.pathname !== '/' && location.pathname !== '/login' ? currentPath : null
      if (returnPath) setPendingRedirect(returnPath)
      if (mode === 'login') {
        navigate('/login', { state: returnPath ? { from: returnPath } : undefined })
      } else {
        setAuthMode(mode)
      }
    },
    [location.pathname, location.search, navigate],
  )

  const guestStore = useMemo(
    () => ({
      user: null,
      liked: guestLiked,
      toggleLike: toggleGuestLike,
      requireAuth,
    }),
    [guestLiked, toggleGuestLike, requireAuth],
  )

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
    const target =
      pendingRedirect ||
      (typeof location.state?.from === 'string' ? location.state.from : null) ||
      (location.pathname === '/login' ? '/' : `${location.pathname}${location.search}`)
    setPendingRedirect(null)
    setUser(authedUser)
    if (authedUser?.phone) saveLastPhone(authedUser.phone)
    setAuthMode(null)
    navigate(target, { replace: true })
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

  const handleAdminAuth = (authedUser) => {
    setUser(authedUser || null)
    if (authedUser?.phone) saveLastPhone(authedUser.phone)
    setAuthMode(null)
  }

  if (!authReady) {
    return (
      <ToastProvider>
        <div className="app" style={ORNAMENT_VARS} />
      </ToastProvider>
    )
  }

  if (location.pathname === '/admin') {
    return (
      <ToastProvider>
        <div className="app" style={ORNAMENT_VARS}>
          <AdminPage user={user} onAdminLogin={handleAdminAuth} onLogout={logout} />
        </div>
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
          <StoreContext.Provider value={guestStore}>
            <GuestScrollManager />
            <Routes>
              <Route
                path="/"
                element={
                  <Landing
                    lang={lang}
                    onLang={setLang}
                    onAuth={openGuestAuth}
                    liked={guestLiked}
                    onLike={toggleGuestLike}
                  />
                }
              />
              <Route
                path="/search"
                element={
                  <GuestLayout lang={lang} onLang={setLang} onAuth={openGuestAuth}>
                    <SearchPage liked={guestLiked} onLike={toggleGuestLike} />
                  </GuestLayout>
                }
              />
              <Route
                path="/listing/:id"
                element={
                  <GuestLayout lang={lang} onLang={setLang} onAuth={openGuestAuth}>
                    <ListingPage />
                  </GuestLayout>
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
              <Route path="/checkout/*" element={<RequireLoginRedirect />} />
              <Route path="/messages" element={<RequireLoginRedirect />} />
              <Route path="/profile" element={<RequireLoginRedirect />} />
              <Route path="/settings" element={<RequireLoginRedirect />} />
              <Route path="/create" element={<RequireLoginRedirect />} />
              <Route path="/moderation" element={<RequireLoginRedirect />} />
              <Route path="/notifications" element={<RequireLoginRedirect />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </StoreContext.Provider>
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

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <AppInner />
      </I18nProvider>
    </ErrorBoundary>
  )
}
