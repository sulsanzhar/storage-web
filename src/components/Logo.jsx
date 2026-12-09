import { Link } from 'react-router-dom'
import Icon from './Icon'

export default function Logo({ dark = false }) {
  return (
    <Link to="/" className={`logo ${dark ? 'logo--dark' : ''}`} aria-label="Storage Spaces — на главную">
      <span className="logo__mark">
        <Icon name="garage" size={20} />
      </span>
      <span className="logo__text">
        <span>Storage</span>
        <span className="logo__accent">Spaces</span>
      </span>
    </Link>
  )
}
