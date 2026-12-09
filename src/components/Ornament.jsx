
const QUARTER = `
  <path d="M45 45L23 23" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M24 24L15 15" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="13" cy="20" rx="2.6" ry="6" transform="rotate(-45 13 20)"/>
  <ellipse cx="20" cy="13" rx="2.6" ry="6" transform="rotate(-45 20 13)"/>
  <path d="M15 15l-3.5-1 1-3.5z"/>
  <ellipse cx="45" cy="25" rx="2.8" ry="8.5"/>
  <circle cx="33.5" cy="21.5" r="5.6" fill="none" stroke-width="3.4"/>
  <circle cx="56.5" cy="21.5" r="5.6" fill="none" stroke-width="3.4"/>
  <circle cx="34.6" cy="22.4" r="1.6"/>
  <circle cx="55.4" cy="22.4" r="1.6"/>
`

function motif(color, opacity) {
  const groups = [0, 90, 180, 270]
    .map((deg) => `<g transform="rotate(${deg} 45 45)">${QUARTER}</g>`)
    .join('')
  const diamond = (x, y) => `<path d="M${x} ${y - 4.5}L${x + 4.5} ${y}L${x} ${y + 4.5}L${x - 4.5} ${y}z"/>`
  const diamonds = [diamond(0, 0), diamond(90, 0), diamond(0, 90), diamond(90, 90)].join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90"><g fill="${color}" stroke="${color}" opacity="${opacity}">${groups}<circle cx="45" cy="45" r="3.4"/>${diamonds}</g></svg>`
}

export function ornamentUrl(color, opacity = 1) {
  return `url("data:image/svg+xml,${encodeURIComponent(motif(color, opacity))}")`
}

export const ORNAMENT_VARS = {
  '--orn-soft': ornamentUrl('#DAE2F5', 0.72),
  '--orn-hero': ornamentUrl('#D3DDF5', 0.62),
  '--orn-light': ornamentUrl('#FFFFFF', 0.09),
  '--orn-dark': ornamentUrl('#FFFFFF', 0.035),
}

export function CornerOrnament({ className = '', color = 'currentColor' }) {
  return (
    <svg className={className} viewBox="0 0 220 220" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 18C24 60 4 120 12 206C80 200 140 202 210 210" />
      <path d="M24 196L104 116" />
      <path d="M104 116c-4 14-2 28 8 38M104 116c-14 4-28 2-38-8" />
      <path d="M86 134c-14 0-26 6-34 18M86 134c0-14-6-26-18-34" strokeWidth="6" />
      <path d="M14 70c18-6 30-24 22-40c-6-12-24-12-28 0c-3 8 4 14 10 10" />
      <path d="M12 136c20 4 36-10 34-28c-1-12-16-18-24-10c-6 6-2 14 4 13" />
      <path d="M60 204c-2-20 12-36 30-34c12 1 16 16 8 23c-6 5-14 1-12-5" />
      <path d="M130 206c0-18 16-30 32-26c11 3 13 17 4 22c-6 3-12-1-10-6" />
      <path d="M38 52c14 6 28 4 36-6" strokeWidth="6" />
      <path d="M150 196c8-12 22-18 36-14" strokeWidth="6" />
    </svg>
  )
}
