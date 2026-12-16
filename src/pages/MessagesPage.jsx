import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Archive, ArrowLeft, ArrowRight, Calendar, Camera, Check, CheckCheck, CreditCard, FileText, Flag, Building2, MapPin, MessageSquare,
  MoreHorizontal, Paperclip, Pencil, Phone, Search, Send, ShieldCheck, Trash2, ArchiveRestore,
} from 'lucide-react'
import Avatar from '../components/Avatar'
import { CornerOrnament } from '../components/Ornament'
import { useToast } from '../components/useToast'
import useClickOutside from '../components/useClickOutside'
import { formatPrice } from '../app/spaceFit'
import { useStore } from '../app/store'
import { details, getListing, tomorrowIso } from './rentalData'
import { fetchProtectedBlobUrl } from '../api/client'
import {
  archiveChat,
  deleteChat,
  markChatRead,
  openChat,
  reportChat,
  saveChatDraft,
  sendMessage,
} from '../api/chats'

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

function questionChips() {
  const [, m, d] = tomorrowIso().split('-').map(Number)
  return [`Свободно с ${d} ${MONTHS_GEN[m - 1]}?`, 'Можно посмотреть вживую?', 'Какие условия въезда?', 'Поместятся 8 коробок и велосипед?']
}

function preview(chat) {
  const last = [...(chat.messages || [])].reverse().find((m) => m.from !== 'system')
  if (!last) return 'Новый диалог'
  const text = last.text || (last.img ? 'Фото' : last.attachment ? `📎 ${last.attachment.name}` : 'Сообщение')
  return last.from === 'me' ? `Вы: ${text}` : text
}

function ProtectedImage({ src, alt, onLoad }) {
  const [loaded, setLoaded] = useState(null)
  const protectedSrc = src?.startsWith('/api/v1/media/') ? src : null
  const blobUrl = protectedSrc ? (loaded?.src === src ? loaded.url : null) : src

  useEffect(() => {
    if (!protectedSrc) return
    let active = true
    let created = null
    fetchProtectedBlobUrl(protectedSrc)
      .then((u) => {
        created = u
        if (active) setLoaded({ src: protectedSrc, url: u })
        else URL.revokeObjectURL(u)
      })
      .catch(() => {})
    return () => {
      active = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [protectedSrc])

  if (!blobUrl) return null
  return <img src={blobUrl} alt={alt} onLoad={onLoad} />
}

function ChatList({ chats, activeId, onOpen, onCompose }) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const unreadTotal = chats.filter((c) => !c.archived).reduce((n, c) => n + (c.unread || 0), 0)
  const unreadChats = chats.filter((c) => !c.archived && c.unread > 0).length

  const list = chats.filter((c) => {
    if (tab === 'archive' ? !c.archived : c.archived) return false
    if (tab === 'unread' && !c.unread) return false
    if (!q.trim()) return true
    const hay = `${c.name} ${c.title || ''} ${c.subtitle || ''} ${(c.messages || []).map((m) => m.text || '').join(' ')}`.toLowerCase()
    return hay.includes(q.trim().toLowerCase())
  })

  return (
    <aside className="chats">
      <div className="chats__head">
        <h1>Сообщения {unreadTotal > 0 && <span className="pmenu__badge">{unreadTotal}</span>}</h1>
        <button className="icon-btn" aria-label="Новое сообщение" onClick={onCompose}><Pencil size={17} /></button>
      </div>
      <label className="chats__search">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по сообщениям и людям" />
      </label>
      <div className="chats__tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-active' : ''} onClick={() => setTab('all')}>Все</button>
        <button role="tab" aria-selected={tab === 'unread'} className={tab === 'unread' ? 'is-active' : ''} onClick={() => setTab('unread')}>Непрочитанные <span>{unreadChats}</span></button>
        <button role="tab" aria-selected={tab === 'archive'} className={tab === 'archive' ? 'is-active' : ''} onClick={() => setTab('archive')}>Архив</button>
      </div>
      <ul className="chats__list">
        {list.length === 0 && <li className="chats__empty">{q ? 'Ничего не найдено' : tab === 'archive' ? 'В архиве пусто' : 'Нет диалогов'}</li>}
        {list.map((c) => (
          <li key={c.id}>
            <button className={`citem ${c.id === activeId ? 'is-active' : ''} ${c.unread ? 'is-unread' : ''}`} onClick={() => onOpen(c.id)}>
              <span className="citem__avatar">
                <Avatar name={c.name} photo={c.photo} tone={c.tone} />
                {c.online && <i className="online-dot" />}
              </span>
              <span className="citem__body">
                <span className="citem__top"><b>{c.name}</b><time>{c.time}</time></span>
                <span className="citem__listing">{c.title || c.subtitle}</span>
                <span className="citem__bottom">
                  <span className="citem__text">{c.draft ? `Черновик: ${c.draft}` : preview(c)}</span>
                  {c.unread > 0 && <span className="citem__badge">{c.unread}</span>}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

function MessageBubble({ m, onImgLoad }) {
  if (m.from === 'system') {
    const Icon = m.kind === 'ok' ? Check : m.kind === 'pay' ? CreditCard : m.kind === 'info' ? Building2 : Calendar
    return <div className={`sysmsg sysmsg--${m.kind}`}><Icon size={15} /> {m.text}</div>
  }
  const mine = m.from === 'me'
  const fileAttachment = m.attachment && !m.attachment.isImage ? m.attachment : null

  const openFile = async () => {
    if (!fileAttachment?.url) return
    try {
      const url = await fetchProtectedBlobUrl(fileAttachment.url)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch {
    }
  }

  return (
    <div className={`bubble ${mine ? 'bubble--me' : 'bubble--them'} ${m.img ? 'bubble--img' : ''}`}>
      {m.img && <ProtectedImage src={m.img} alt={mine ? 'Ваше фото' : 'Фото от собеседника'} onLoad={onImgLoad} />}
      {fileAttachment && (
        <button
          type="button"
          onClick={openFile}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'none',
            border: 0,
            padding: 0,
            color: 'inherit',
            textDecoration: 'underline',
            cursor: 'pointer',
            marginBottom: m.text ? 4 : 0,
          }}
        >
          <FileText size={15} /> {fileAttachment.name}
        </button>
      )}
      {m.text && <p>{m.text}</p>}
      <span className="bubble__meta">
        {m.time}
        {mine && (m.status === 'read' ? <CheckCheck size={14} /> : <Check size={14} />)}
      </span>
    </div>
  )
}

function ChatMenu({ chat, onArchive, onDelete, onReport }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useClickOutside(ref, open, () => setOpen(false))
  const go = (fn) => () => { setOpen(false); fn() }
  return (
    <div className="more" ref={ref}>
      <button className="icon-btn" aria-label="Ещё действия" aria-expanded={open} onClick={() => setOpen(!open)}><MoreHorizontal size={18} /></button>
      {open && (
        <div className="pop pop--more" role="menu">
          <button role="menuitem" onClick={go(onArchive)}>{chat.archived ? <><ArchiveRestore size={16} /> Вернуть из архива</> : <><Archive size={16} /> В архив</>}</button>
          {!chat.support && <button role="menuitem" onClick={go(onReport)}><Flag size={16} /> Пожаловаться</button>}
          <button role="menuitem" className="pop__danger" onClick={go(onDelete)}><Trash2 size={16} /> Удалить диалог</button>
        </div>
      )}
    </div>
  )
}

function ChatWindow({ chat, onBack }) {
  const { setChats, typingByChat, sendTyping } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(chat.draft || '')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef(null)
  const fileRef = useRef(null)
  const draftTimerRef = useRef(null)
  const typingTimerRef = useRef(null)
  const lastTypingSentRef = useRef(0)
  const rawListing = chat.listingId && !Number.isNaN(Number(chat.listingId)) ? getListing(Number(chat.listingId)) : null
  const listing = rawListing ? details(rawListing) : null
  const isNew = !(chat.messages || []).some((m) => m.from !== 'system')
  const peerTyping = Boolean(typingByChat?.[chat.id])

  const toBottom = (smooth = true) =>
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  const firstRender = useRef(true)
  useEffect(() => {
    toBottom(!firstRender.current)
    firstRender.current = false
  }, [chat.messages.length, peerTyping])

  useEffect(() => {
    return () => {
      clearTimeout(draftTimerRef.current)
      clearTimeout(typingTimerRef.current)
      sendTyping?.(chat.id, false)
    }
  }, [chat.id, sendTyping])

  const patch = (fn) => setChats((all) => all.map((c) => (c.id === chat.id ? fn(c) : c)))

  const handleDraftChange = (val) => {
    setDraft(val)
    patch((c) => ({ ...c, draft: val }))

    const hasText = val.trim().length > 0
    if (hasText) {
      const now = Date.now()
      if (now - lastTypingSentRef.current >= 1500) {
        lastTypingSentRef.current = now
        sendTyping?.(chat.id, true)
      }
      clearTimeout(typingTimerRef.current)
      typingTimerRef.current = setTimeout(() => {
        lastTypingSentRef.current = 0
        sendTyping?.(chat.id, false)
      }, 2200)
    } else {
      clearTimeout(typingTimerRef.current)
      if (lastTypingSentRef.current > 0) {
        lastTypingSentRef.current = 0
        sendTyping?.(chat.id, false)
      }
    }

    clearTimeout(draftTimerRef.current)
    draftTimerRef.current = setTimeout(() => {
      saveChatDraft(chat.id, val).catch(() => {})
    }, 500)
  }

  const send = async (payload) => {
    const text = (payload?.text ?? draft).trim()
    const file = payload?.file || null
    if (!text && !file) return
    if (sending) return

    setSending(true)
    lastTypingSentRef.current = 0
    sendTyping?.(chat.id, false)
    clearTimeout(draftTimerRef.current)

    try {
      const saved = await sendMessage(chat.id, { text, file })
      setChats((all) =>
        all
          .map((c) => {
            if (c.id !== chat.id) return c
            const exists = c.messages.some((m) => m.id === saved.id)
            return {
              ...c,
              messages: exists ? c.messages : [...c.messages, saved],
              time: saved.time || 'сейчас',
              draft: file ? c.draft : '',
            }
          })
          .sort((a, b) => (a.id === chat.id ? -1 : b.id === chat.id ? 1 : 0)),
      )
      if (!file) setDraft('')
    } catch (err) {
      toast(err.message || 'Не удалось отправить сообщение')
    } finally {
      setSending(false)
    }
  }

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  const attach = (files) => {
    const file = files?.[0]
    if (!file) return
    if (file.size > 20 * 1024 * 1024) return toast('Файл больше 20 МБ')
    send({ file, text: '' })
  }

  const toggleArchive = async () => {
    const nextArchived = !chat.archived
    try {
      await archiveChat(chat.id, nextArchived)
      patch((c) => ({ ...c, archived: nextArchived }))
      toast(nextArchived ? 'Диалог перенесён в архив' : 'Диалог возвращён из архива')
    } catch (err) {
      toast(err.message || 'Не удалось обновить архив')
    }
  }

  const reportDialog = async () => {
    try {
      await reportChat(chat.id, 'Жалоба на собеседника')
      toast('Жалоба отправлена модераторам')
    } catch (err) {
      toast(err.message || 'Не удалось отправить жалобу')
    }
  }

  const deleteDialog = async () => {
    try {
      await deleteChat(chat.id)
      setChats((all) => all.filter((c) => c.id !== chat.id))
      onBack()
      toast('Диалог удалён для вас')
    } catch (err) {
      toast(err.message || 'Не удалось удалить диалог')
    }
  }

  const status = chat.online ? `${chat.role} · в сети` : `${chat.role} · ${chat.seen || 'не в сети'}`

  return (
    <section className="chat">
      <header className="chat__head">
        <button className="icon-btn chat__back" onClick={onBack} aria-label="К списку диалогов"><ArrowLeft size={18} /></button>
        <span className="citem__avatar">
          <Avatar name={chat.name} photo={chat.photo} tone={chat.tone} />
          {chat.online && <i className="online-dot" />}
        </span>
        <div className="chat__who">
          <b>{chat.name}</b>
          <small className={chat.online ? 'is-online' : ''}>{chat.online && <i />} {peerTyping ? 'печатает…' : status}</small>
        </div>
        {chat.phone && <span className="chat__phone"><Phone size={16} /> {chat.phone}</span>}
        {chat.tel && <a className="btn btn--outline btn--sm chat__call" href={`tel:${chat.tel}`}><Phone size={16} /> <span>Позвонить</span></a>}
        <ChatMenu chat={chat} onArchive={toggleArchive} onReport={reportDialog} onDelete={deleteDialog} />
      </header>

      {chat.title && (
        <div className="chat__listing">
          {(chat.img || listing?.img) && <img src={chat.img || listing?.img} alt="" />}
          <div className="chat__listing-info">
            <p><b>{chat.title}</b> <span><MapPin size={14} /> {chat.address}</span></p>
            <p><strong>{chat.price}</strong> <span>{chat.booking ? chat.booking.period : 'мин. срок 1 месяц'}</span></p>
          </div>
          {chat.booking ? (
            <span className={`chat__state ${chat.booking.done ? 'is-muted' : ''}`}><Check size={14} /> {chat.booking.label}</span>
          ) : (
            <span className="chat__state is-muted"><MessageSquare size={14} /> Без брони · обсуждение</span>
          )}
          {chat.listingId && (chat.booking ? (
            <Link to={`/listing/${chat.listingId}`} className="btn btn--outline btn--sm"><ArrowRight size={16} /> Открыть объявление</Link>
          ) : (
            <button className="btn btn--primary btn--sm" onClick={() => navigate(`/listing/${chat.listingId}`)}><Calendar size={16} /> Забронировать</button>
          ))}
        </div>
      )}

      {!chat.support && (
        <div className="safe-deal">
          <ShieldCheck size={20} />
          <div>
            <b>Безопасная сделка</b>
            <p>В целях вашей безопасности не переводите оплату вне платформы. Платформа гарантирует возврат средств только при бронировании через сервис.</p>
          </div>
        </div>
      )}

      <div className="chat__scroll" ref={scrollRef}>
        {chat.messages.map((m) => <MessageBubble key={m.id} m={m} onImgLoad={() => toBottom(false)} />)}
        {isNew && (
          <div className="chat__start">
            <span className="chat__start-icon"><MessageSquare size={24} /></span>
            <h2>Задайте вопрос собеседнику</h2>
            <p>Обычно владелец отвечает в течение 15 минут</p>
            <div className="chat__chips">
              {questionChips().map((q) => <button key={q} onClick={() => handleDraftChange(`Здравствуйте! ${q}`)}>{q}</button>)}
            </div>
          </div>
        )}
        {peerTyping && <div className="typing" aria-label="Собеседник печатает"><i /><i /><i /></div>}
      </div>

      <footer className="chat__compose">
        <div className="chat__row">
          <button className="icon-btn icon-btn--lg" aria-label="Прикрепить файл" onClick={() => { fileRef.current.accept = '*/*'; fileRef.current.click() }}><Paperclip size={19} /></button>
          <button className="icon-btn icon-btn--lg" aria-label="Отправить фото" onClick={() => { fileRef.current.accept = 'image/*'; fileRef.current.click() }}><Camera size={19} /></button>
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={onKey}
            placeholder="Напишите сообщение…"
            aria-label="Сообщение"
          />
          <button className="send-btn" aria-label="Отправить" disabled={!draft.trim() || sending} onClick={() => send()}><Send size={19} /></button>
          <input ref={fileRef} type="file" hidden onChange={(e) => { attach(e.target.files); e.target.value = '' }} />
        </div>
        <small>Enter — отправить · Shift + Enter — новая строка · фото и документы до 20 МБ</small>
      </footer>
    </section>
  )
}

export default function MessagesPage() {
  const { chats, setChats } = useStore()
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const activeId = params.get('chat')

  const listingParam = params.get('listing')
  const booked = params.get('booked') === '1'
  const handled = useRef(null)

  useEffect(() => {
    if (!listingParam) {
      handled.current = null
      return
    }
    const key = `${listingParam}:${booked}`
    if (handled.current === key) return
    handled.current = key

    const numId = Number(listingParam)
    const l = !Number.isNaN(numId) ? getListing(numId) : null
    const d = l ? details(l) : null
    const snapshot = d
      ? { title: d.title, address: d.address, price: `${formatPrice(d.price)} ₸ / мес` }
      : undefined

    openChat({
      kind: 'LISTING',
      listingId: String(listingParam),
      ...(snapshot ? { listingSnapshot: snapshot } : {}),
    })
      .then((chat) => {
        setChats((all) => {
          const exists = all.some((c) => c.id === chat.id)
          return exists ? all.map((c) => (c.id === chat.id ? chat : c)) : [chat, ...all]
        })
        setParams({ chat: chat.id }, { replace: true })
      })
      .catch((err) => {
        toast(err.message || 'Не удалось открыть диалог')
        setParams({}, { replace: true })
      })
  }, [listingParam, booked, setChats, setParams, toast])

  const active = useMemo(() => chats.find((c) => c.id === activeId), [chats, activeId])

  useEffect(() => {
    if (!active) return
    if (active.unread > 0) {
      setChats((all) => all.map((c) => (c.id === active.id ? { ...c, unread: 0 } : c)))
      markChatRead(active.id).catch(() => {})
    }
  }, [active, setChats])

  const open = (id) => setParams({ chat: id })

  return (
    <div className="page page--chat pattern-bg">
      <CornerOrnament className="page-corner page-corner--left" />
      <CornerOrnament className="page-corner page-corner--right" />
      <div className="container page__inner">
        <div className={`messenger ${active ? 'has-active' : ''}`}>
          <ChatList
            chats={chats}
            activeId={activeId}
            onOpen={open}
            onCompose={() => { toast('Новый диалог начинается со страницы объявления — нажмите «Написать владельцу»'); navigate('/search') }}
          />
          {active ? (
            <ChatWindow key={active.id} chat={active} onBack={() => setParams({})} />
          ) : (
            <section className="chat chat--empty">
              <span className="pempty__icon"><span><MessageSquare size={28} /></span></span>
              <h2>Выберите диалог из списка слева</h2>
              <p>Здесь появится переписка с владельцем или арендатором: габариты вещей, время заезда, пропуск и ключи.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
