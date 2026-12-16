import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import AppHeader from './AppHeader'
import AppHero from './AppHero'
import AiAgent from './AiAgent'
import MyRentals from './MyRentals'
import { useToast } from '../components/useToast'
import { Popular } from '../sections/Places'
import { Owners } from '../sections/Owners'
import MapSection from '../sections/MapSection'
import { Faq, Footer } from '../sections/Bottom'
import { INITIAL_RENTALS, MY_LISTINGS } from '../pages/rentalData'
import { StoreContext } from './store'
import LogoutModal from '../pages/LogoutModal'
import { cardFromServer } from '../create/listingApi'
import { currentRoleFromToken, listingsApi } from '../api/listings'
import { fetchMyRentals } from '../api/rentals'
import { deleteMyAccount } from '../api/auth'
import { fetchChats, mapMessageDto, sendChatTyping } from '../api/chats'
import { createRealtimeStream, hasAccessToken } from '../api/client'
import {
  addFavorite, fetchFavoriteIds, importGuestFavorites, loadGuestFavorites, removeFavorite, saveGuestFavorites,
} from '../api/favorites'
import {
  fetchNotifications,
  fetchNotificationSettings,
  mapNotificationDto,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'

const SearchPage = lazy(() => import('../search/SearchPage'))
const ListingPage = lazy(() => import('../pages/ListingPage'))
const CheckoutPage = lazy(() => import('../pages/CheckoutPage'))
const SuccessPage = lazy(() => import('../pages/SuccessPage'))
const ProfilePage = lazy(() => import('../pages/ProfilePage'))
const MessagesPage = lazy(() => import('../pages/MessagesPage'))
const SettingsPage = lazy(() => import('../pages/SettingsPage'))
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'))
const CreateListingPage = lazy(() => import('../create/CreateListingPage'))
const ModerationDone = lazy(() => import('../create/ModerationDone'))
const ModerationPage = lazy(() => import('../pages/ModerationPage'))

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

export default function Dashboard({ user, lang, onLang, onLogout, onUpdateUser, onSessionRevoked }) {
  const toast = useToast()
  const [notifications, setNotifications] = useState([])
  const [notifUnread, setNotifUnread] = useState(0)
  const [ai, setAi] = useState({ open: false, text: undefined })
  const [liked, setLiked] = useState(() => loadGuestFavorites())
  const [rentals, setRentals] = useState(() => (hasAccessToken() ? [] : INITIAL_RENTALS))
  const [myListings, setMyListings] = useState(() => (hasAccessToken() ? [] : MY_LISTINGS))
  const [myListingsReady, setMyListingsReady] = useState(!hasAccessToken())
  const [chats, setChats] = useState([])
  const [typingByChat, setTypingByChat] = useState({})
  const [settings, setSettings] = useState({})
  const [logoutOpen, setLogoutOpen] = useState(false)

  const refreshChats = useCallback(async () => {
    if (!hasAccessToken()) return
    try {
      const res = await fetchChats('all_including_archive')
      setChats(res.chats)
    } catch {
    }
  }, [])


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

    fetchChats('all_including_archive')
      .then(res => { if (active) setChats(res.chats) })
      .catch(() => {})
    fetchNotifications('all')
      .then(res => {
        if (!active) return
        setNotifications(res.notifications)
        setNotifUnread(res.unreadCount)
      })
      .catch(() => {})
    fetchMyRentals()
      .then((res) => {
        if (active && Array.isArray(res)) setRentals(res)
      })
      .catch(() => {})
    fetchNotificationSettings()
      .then((res) => {
        if (active && res) {
          setSettings((s) => ({
            ...s,
            matrix: res.matrix,
            telegram: res.telegramConnected,
            telegramUsername: res.telegramUsername,
          }))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user.id])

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
    if (!hasAccessToken()) return
    let active = true
    listingsApi.getOwnerListings()
      .then(res => { if (active && res?.listings) setMyListings(res.listings.map(cardFromServer)) })
      .catch(() => {})
      .finally(() => { if (active) setMyListingsReady(true) })
    return () => { active = false }
  }, [user.id])

  useEffect(() => {
    if (!hasAccessToken()) return
    const stream = createRealtimeStream((evt) => {
      if (evt.type === 'session:revoked') {
        onSessionRevoked?.()
        return
      }

      if (evt.type === 'chat:message' && evt.chatId && evt.message) {
        const mapped = mapMessageDto(evt.message)
        setChats((prev) => {
          const exists = prev.some((c) => c.id === evt.chatId)
          if (!exists) {
            void refreshChats()
            return prev
          }
          return prev
            .map((c) => {
              if (c.id !== evt.chatId) return c
              if (c.messages.some((m) => m.id === mapped.id)) return c
              const incUnread = mapped.from === 'them' ? 1 : 0
              return {
                ...c,
                messages: [...c.messages, mapped],
                time: mapped.time || 'сейчас',
                unread: (c.unread || 0) + incUnread,
              }
            })
            .sort((a, b) => (a.id === evt.chatId ? -1 : b.id === evt.chatId ? 1 : 0))
        })
        return
      }

      if (evt.type === 'chat:read' && evt.chatId) {
        setChats((prev) =>
          prev.map((c) =>
            c.id === evt.chatId
              ? {
                  ...c,
                  messages: c.messages.map((m) => (m.from === 'me' ? { ...m, status: 'read' } : m)),
                }
              : c,
          ),
        )
        return
      }

      if (evt.type === 'chat:typing' && evt.chatId) {
        setTypingByChat((prev) => ({ ...prev, [evt.chatId]: Boolean(evt.isTyping) }))
        return
      }

      if (evt.type === 'presence' && evt.userId) {
        setChats((prev) =>
          prev.map((c) =>
            c.peerUserId === evt.userId
              ? { ...c, online: Boolean(evt.online), seen: evt.online ? 'в сети' : 'был(а) только что' }
              : c,
          ),
        )
        return
      }

      if (evt.type === 'notification:new' && evt.notification) {
        const mapped = mapNotificationDto(evt.notification)
        setNotifications((prev) => (prev.some((n) => n.id === mapped.id) ? prev : [mapped, ...prev]))
        if (typeof evt.unreadCount === 'number') setNotifUnread(evt.unreadCount)
        return
      }

      if (evt.type === 'notification:read' && evt.id) {
        setNotifications((prev) => prev.map((n) => (n.id === evt.id ? { ...n, unread: false } : n)))
        if (typeof evt.unreadCount === 'number') setNotifUnread(evt.unreadCount)
        return
      }

      if (evt.type === 'notification:read_all') {
        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
        setNotifUnread(0)
      }
    })
    return () => stream.close()
  }, [onSessionRevoked, refreshChats])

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

  const onReadNotification = useCallback(async (id) => {
    setNotifications((all) => all.map((n) => (n.id === id ? { ...n, unread: false } : n)))
    setNotifUnread((c) => Math.max(0, c - 1))
    try {
      const res = await markNotificationRead(id)
      if (typeof res?.unreadCount === 'number') setNotifUnread(res.unreadCount)
    } catch {
    }
  }, [])

  const onReadAllNotifications = useCallback(async () => {
    setNotifications((all) => all.map((n) => ({ ...n, unread: false })))
    setNotifUnread(0)
    try {
      await markAllNotificationsRead()
    } catch {
    }
  }, [])

  const sendTyping = useCallback((chatId, isTyping) => {
    sendChatTyping(chatId, isTyping).catch(() => {})
  }, [])

  const requestLogout = useCallback(() => setLogoutOpen(true), [])
  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), [])
  const deleteAccount = useCallback(async () => {
    try {
      await deleteMyAccount()
      onLogout({ deleted: true, skipApi: true })
      toast('Аккаунт удалён')
    } catch (err) {
      toast(err.message || 'Не удалось удалить аккаунт')
    }
  }, [onLogout, toast])

  const store = useMemo(
    () => ({
      user,
      updateUser: onUpdateUser,
      logout: requestLogout,
      deleteAccount,
      liked,
      toggleLike,
      rentals,
      addRental,
      updateRental,
      myListings,
      setMyListings,
      myListingsReady,
      refreshMyListings,
      chats,
      setChats,
      refreshChats,
      typingByChat,
      sendTyping,
      settings,
      updateSettings,
      notifications,
      setNotifications,
      notifUnread,
      markNotificationRead: onReadNotification,
      markAllNotificationsRead: onReadAllNotifications,
    }),
    [
      user,
      onUpdateUser,
      requestLogout,
      deleteAccount,
      liked,
      toggleLike,
      rentals,
      addRental,
      updateRental,
      myListings,
      myListingsReady,
      refreshMyListings,
      chats,
      refreshChats,
      typingByChat,
      sendTyping,
      settings,
      updateSettings,
      notifications,
      notifUnread,
      onReadNotification,
      onReadAllNotifications,
    ],
  )

  return (
    <StoreContext.Provider value={store}>
      <ScrollManager />
      <AppHeader
        user={user}
        lang={lang}
        onLang={onLang}
        notifications={notifications}
        notifUnread={notifUnread}
        onReadNotif={onReadNotification}
        onReadAllNotifs={onReadAllNotifications}
        onOpenAi={() => openAi()}
        onLogout={requestLogout}
      />
      <Suspense fallback={<p role="status">Загружаем страницу…</p>}>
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
        <Route path="/moderation" element={['ADMIN', 'MODERATOR'].includes(currentRoleFromToken()) ? <ModerationPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <Footer lang={lang} onLang={onLang} />
      <LogoutModal
        key={String(logoutOpen)}
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={(all) => {
          setLogoutOpen(false)
          onLogout({ all })
        }}
      />
      {ai.open && <AiAgent open initialText={ai.text} onClose={() => setAi((a) => ({ ...a, open: false }))} />}
    </StoreContext.Provider>
  )
}
