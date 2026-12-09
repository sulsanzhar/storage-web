const initials = (name) => name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

export default function Avatar({ name, photo, className = '', tone }) {
  return (
    <span className={`avatar ${tone ? `avatar--${tone}` : ''} ${className}`}>
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </span>
  )
}
