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
