import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import AppHeader from './AppHeader'
import AppHero from './AppHero'
import AiAgent from './AiAgent'
import MyRentals from './MyRentals'
import { useToast } from '../components/Toast'
import { Popular } from '../sections/Places'
import { Owners } from '../sections/Owners'
import MapSection from '../sections/MapSection'
import { Faq, Footer } from '../sections/Bottom'
import SearchPage from '../search/SearchPage'
import ListingPage from '../pages/ListingPage'
import CheckoutPage from '../pages/CheckoutPage'
import SuccessPage from '../pages/SuccessPage'
import ProfilePage from '../pages/ProfilePage'
import MessagesPage from '../pages/MessagesPage'
import SettingsPage from '../pages/SettingsPage'
import { INITIAL_CHATS, WELCOME_CHAT } from '../pages/chatData'
import { INITIAL_RENTALS, MY_LISTINGS } from '../pages/rentalData'
import { StoreContext } from './store'
import NotificationsPage from '../pages/NotificationsPage'
import LogoutModal from '../pages/LogoutModal'
import { INITIAL_NOTIFICATIONS } from '../pages/notificationsData'
import CreateListingPage from '../create/CreateListingPage'
import ModerationDone from '../create/ModerationDone'
import { cardFromServer } from '../create/listingApi'
import ModerationPage from '../pages/ModerationPage'
import { currentRoleFromToken, listingsApi } from '../api/listings'
import { hasAccessToken } from '../api/client'
import {
  addFavorite, fetchFavoriteIds, importGuestFavorites, loadGuestFavorites, removeFavorite, saveGuestFavorites,
} from '../api/favorites'

const sessionCache = new Map()
export function forgetSession(phone) {
  sessionCache.delete(phone)
}

function CreateRoute() {
  const { search } = useLocation()
  return <CreateListingPage key={search} />
}

const HERO_TYPE = { Гараж: 'Гараж', Кладовая: 'Кладовая', Бокс: 'Бокс', Контейнер: 'Контейнер', Подвал: 'Подвал', Склад: 'Бокс' }
const HERO_AREA = { 'до 3 м²': 'lt5', 'от 3 до 6 м²': '5-20', 'от 6 до 10 м²': '5-20', 'от 10 до 20 м²': '5-20', 'от 20 м²': '20-40' }
const HERO_TERM = { '1 месяц': '1', '3 месяца': '3', '6 месяцев': '6', '1 год': '12' }

function ScrollManager() {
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

function HomePage({ openAi, liked, onLike }) {
  const toast = useToast()
  const navigate = useNavigate()

  const search = ({ type, place, area, term }) => {
    const p = new URLSearchParams({ type: HERO_TYPE[type], area: HERO_AREA[area], term: HERO_TERM[term], loc: `${place} район` })
    navigate(`/search?${p}`)
  }

  return (
    <main>
      <AppHero onOpenAi={openAi} onSearch={search} />
      <MyRentals onOpenAi={() => openAi()} />
      <Popular liked={liked} onLike={onLike} />
      <MapSection />
      <Owners />
      <Faq />
    </main>
  )
}

export default function Dashboard({ user, lang, onLang, onLogout, onUpdateUser }) {
  const toast = useToast()
  const fresh = !!user.fresh
  const cached = sessionCache.get(user.phone)
  const [notifications, setNotifications] = useState(cached?.notifications ?? (fresh ? [] : INITIAL_NOTIFICATIONS))
  const [ai, setAi] = useState({ open: false, text: undefined })
  const [liked, setLiked] = useState(() => cached?.liked ?? loadGuestFavorites())
  const [rentals, setRentals] = useState(cached?.rentals ?? (fresh ? [] : INITIAL_RENTALS))
  // With a JWT «Мои объявления» come from the API (Amirzhan); without one the demo data stays.
  const [myListings, setMyListings] = useState(() => (hasAccessToken() ? [] : cached?.myListings ?? (fresh ? [] : MY_LISTINGS)))
  const [myListingsReady, setMyListingsReady] = useState(!hasAccessToken())
  const [chats, setChats] = useState(cached?.chats ?? (fresh ? [WELCOME_CHAT] : INITIAL_CHATS))
  const [settings, setSettings] = useState(cached?.settings ?? {})
  const [logoutOpen, setLogoutOpen] = useState(false)

  useEffect(() => {
    if (!hasAccessToken()) return
    let active = true
    importGuestFavorites()
      .catch(() => null)
      .then(() => fetchFavoriteIds())
      .then((ids) => {
        if (active && Array.isArray(ids)) setLiked(ids)
      })
      .catch(() => {})
    return () => { active = false }
  }, [user.phone])

  const refreshMyListings = useCallback(async () => {
    if (!hasAccessToken()) return
    try {
      const res = await listingsApi.getOwnerListings()
      if (res?.listings) setMyListings(res.listings.map(cardFromServer))
    } catch {
    } finally {
      setMyListingsReady(true)
    }
  }, [])

  useEffect(() => {
    refreshMyListings()
  }, [refreshMyListings])

  useEffect(() => {
    sessionCache.set(user.phone, { notifications, liked, rentals, myListings, chats, settings })
  }, [user.phone, notifications, liked, rentals, myListings, chats, settings])

  const openAi = (text) => setAi({ open: true, text })
  const toggleLike = useCallback(
    (id) => {
      const wasLiked = liked.includes(id)
      const next = wasLiked ? liked.filter((x) => x !== id) : [...liked, id]
      setLiked(next)

      if (!hasAccessToken()) {
        saveGuestFavorites(next)
        return
      }

      const req = wasLiked ? removeFavorite(id) : addFavorite(id)
      req.catch(() => {
        setLiked((prev) => (wasLiked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)))
        toast('Не удалось обновить избранное')
      })
    },
    [liked, toast],
  )

  const addRental = useCallback((data) => {
    const rental = {
      ...data,
      id: `B-${8000 + Math.floor(Math.random() * 1999)}`,
      receipt: String(238 + Math.floor(Math.random() * 60)).padStart(5, '0'),
      code: String(1000 + Math.floor(Math.random() * 9000)),
      rating: 0,
    }
    setRentals((list) => [rental, ...list])
    return rental
  }, [])
  const updateRental = useCallback((id, patch) => setRentals((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r))), [])

  const requestLogout = useCallback(() => setLogoutOpen(true), [])
  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), [])
  const deleteAccount = useCallback(() => {
    forgetSession(user.phone)
    onLogout({ deleted: true })
    toast('Аккаунт удалён')
  }, [onLogout, toast, user.phone])
  const notifUnread = notifications.filter((n) => n.unread).length

  const store = useMemo(
    () => ({
      user, updateUser: onUpdateUser, logout: requestLogout, deleteAccount, liked, toggleLike, rentals, addRental, updateRental,
      myListings, setMyListings, myListingsReady, refreshMyListings, chats, setChats, settings, updateSettings, notifications, setNotifications, notifUnread,
    }),
    [user, onUpdateUser, requestLogout, deleteAccount, liked, toggleLike, rentals, addRental, updateRental, myListings, myListingsReady, refreshMyListings, chats, settings, updateSettings, notifications, notifUnread],
  )

  return (
    <StoreContext.Provider value={store}>
      <ScrollManager />
      <AppHeader
        user={user}
        lang={lang}
        onLang={onLang}
        notifications={notifications}
        setNotifications={setNotifications}
        onOpenAi={() => openAi()}
        onLogout={requestLogout}
        onToast={toast}
      />
      <Routes>
        <Route path="/" element={<HomePage openAi={openAi} liked={liked} onLike={toggleLike} />} />
        <Route path="/search" element={<SearchPage liked={liked} onLike={toggleLike} />} />
        <Route path="/listing/:id" element={<ListingPage />} />
        <Route path="/checkout/:id" element={<CheckoutPage />} />
        <Route path="/checkout/:id/success" element={<SuccessPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/create" element={<CreateRoute />} />
        <Route path="/create/done" element={<ModerationDone />} />
        <Route path="/moderation" element={currentRoleFromToken() === 'ADMIN' ? <ModerationPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer lang={lang} onLang={onLang} />
      <LogoutModal key={String(logoutOpen)} open={logoutOpen} onCancel={() => setLogoutOpen(false)} onConfirm={(all) => { setLogoutOpen(false); onLogout({ all }) }} />
      <AiAgent open={ai.open} initialText={ai.text} onClose={() => setAi((a) => ({ ...a, open: false }))} />
    </StoreContext.Provider>
  )
}
