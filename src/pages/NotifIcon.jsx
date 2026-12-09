import { AlertTriangle, Check, Clock, Inbox, MessageSquare, Send, Star } from 'lucide-react'

const ICONS = {
  request: { Icon: Inbox, tone: 'blue' },
  message: { Icon: MessageSquare, tone: 'violet' },
  published: { Icon: Check, tone: 'green' },
  moderation: { Icon: Send, tone: 'blue' },
  rent: { Icon: Clock, tone: 'amber' },
  rejected: { Icon: AlertTriangle, tone: 'red' },
  review: { Icon: Star, tone: 'amber' },
}

export default function NotifIcon({ kind }) {
  const { Icon, tone } = ICONS[kind] || ICONS.request
  return <span className={`nicon nicon--${tone}`}><Icon size={19} /></span>
}
