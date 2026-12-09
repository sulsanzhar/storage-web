import {
  Box, Briefcase, Calendar, Eye, Home, Inbox, KeyRound, LayoutGrid, MapPin, Pencil,
  Scan, Search, ShieldCheck, Snowflake, Star, Sun, Truck, Wallet, Wrench,
} from 'lucide-react'

function Garage(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 21V8.5L12 4l9 4.5V21" />
      <path d="M7 21v-9h10v9" />
      <path d="M7 15h10M7 18h10" />
    </svg>
  )
}

function Room(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 21h18" />
      <path d="M6 21V4h12v17" />
      <path d="M10 21V8h4v13" />
    </svg>
  )
}

function Basement(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M7 17h3v-3h3v-3h4" />
      <path d="M14 7l3 0 0 3" />
    </svg>
  )
}

function Warehouse(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2.5" y="7" width="19" height="10" rx="1.5" />
      <path d="M7 7v10M11 7v10M15 7v10M19 7v10" />
    </svg>
  )
}

const MAP = {
  box: Box,
  briefcase: Briefcase,
  calendar: Calendar,
  eye: Eye,
  home: Home,
  inbox: Inbox,
  key: KeyRound,
  grid: LayoutGrid,
  pin: MapPin,
  pencil: Pencil,
  scan: Scan,
  search: Search,
  shield: ShieldCheck,
  snow: Snowflake,
  star: Star,
  sun: Sun,
  truck: Truck,
  wallet: Wallet,
  wrench: Wrench,
  garage: Garage,
  room: Room,
  basement: Basement,
  warehouse: Warehouse,
}

export default function Icon({ name, size = 20, ...rest }) {
  const Cmp = MAP[name] || Box
  return <Cmp width={size} height={size} aria-hidden="true" {...rest} />
}
