import { useState } from 'react'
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
import { loadGuestFavorites, saveGuestFavorites } from './api/favorites'

const STORAGE_KEY = 'storage-spaces-user'
const LAST_KEY = 'storage-spaces-last-user'

function loadLast() {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY)) || null
  } catch {
    return null
  }
}

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null
  } catch {
    return null
  }
}

function saveUser(user) {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      localStorage.setItem(LAST_KEY, JSON.stringify(user))
    } else localStorage.removeItem(STORAGE_KEY)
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
  const [user, setUser] = useState(loadUser)
  const [authMode, setAuthMode] = useState(null)
  const navigate = useNavigate()

  const handleAuth = ({ name, phone, role }) => {
    const last = loadLast()
    const same = last && last.phone.replace(/\D/g, '') === phone.replace(/\D/g, '')
    const next = name
      ? { name, phone, role, fresh: true }
      : same ? { ...last, phone: last.phone } : { name: 'Данияр Сапаров', phone, role: 'Арендатор', fresh: false }
    saveUser(next)
    setUser(next)
    setAuthMode(null)
    navigate('/', { replace: true })
    window.scrollTo({ top: 0 })
  }

  const updateUser = (patch) => {
    setUser((u) => {
      const next = { ...u, ...patch }
      saveUser(next)
      return next
    })
  }

  const logout = ({ all = false, deleted = false } = {}) => {
    try {
      if (deleted) localStorage.removeItem(LAST_KEY)
      else if (user) localStorage.setItem(LAST_KEY, JSON.stringify(user))
    } catch {
    }
    saveUser(null)
    setUser(null)
    navigate(deleted ? '/' : `/login?out=${all ? 'all' : '1'}`, { replace: true })
    window.scrollTo({ top: 0 })
  }

  return (
    <ToastProvider>
      <div className="app" style={ORNAMENT_VARS}>
        {user ? (
          <Dashboard key={user.phone + (user.fresh ? ':new' : '')} user={user} lang={lang} onLang={setLang} onLogout={logout} onUpdateUser={updateUser} />
        ) : (
          <Routes>
            <Route path="/" element={<Landing lang={lang} onLang={setLang} onAuth={(mode) => (mode === 'login' ? navigate('/login') : setAuthMode(mode))} />} />
            <Route path="/login" element={<LoginPage lastPhone={loadLast()?.phone} onLogin={handleAuth} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
        <AuthModal mode={authMode} onMode={(mode) => { if (mode === 'login') { setAuthMode(null); navigate('/login') } else setAuthMode(mode) }} onClose={() => setAuthMode(null)} onAuth={handleAuth} />
      </div>
    </ToastProvider>
  )
}
