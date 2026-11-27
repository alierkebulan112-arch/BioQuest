import type { PointerEvent } from 'react'

/** Лого белгісі: жапырақ ішінде ДНҚ баспалдағы */
export function LogoMark({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M9 40C8 20 20 7 42 6c1 22-11 34-33 34Z" stroke="#0f4735" strokeWidth="3" strokeLinejoin="round" />
      <path d="M5 44 22 27" stroke="#0f4735" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 30 29 20M24 35l10-10M29 40l8-8M24 24l8-9" stroke="#1f6b4d" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/** Алтын ДНҚ спиралі (бөлгіш ортасында) */
export function DnaMark() {
  return (
    <svg width="84" height="46" viewBox="0 0 80 44" fill="none" stroke="#d9a21f" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M2 22C14 2 26 2 40 22s26 20 38 0" />
      <path d="M2 22c12 20 24 20 38 0S66 2 78 22" />
      <path d="M13 9v26M27 6v32M53 6v32M67 9v26" strokeWidth="1.8" />
    </svg>
  )
}

export function StudentArt() {
  return (
    <svg className="gl-card-art" viewBox="0 0 150 120" fill="none" stroke="#1f7a56" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="16" y="12" width="98" height="72" rx="9" fill="rgba(255,255,255,0.6)" />
      <path d="M5 92h120v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5Z" fill="rgba(255,255,255,0.5)" />
      <path d="m29 34 5 5 9-11M29 60l5 5 9-11" />
      <path d="M54 33h46M54 42h30M54 59h46M54 68h30" strokeWidth="3" opacity="0.55" />
      <g transform="rotate(38 118 58)">
        <rect x="109" y="22" width="18" height="52" rx="3.5" fill="#e8a317" stroke="#c98a0b" />
        <path d="M109 74h18l-9 15Z" fill="#fff8e6" stroke="#c98a0b" />
      </g>
    </svg>
  )
}

export function TeacherArt() {
  return (
    <svg className="gl-card-art" viewBox="0 0 150 120" fill="none" stroke="#1f7a56" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="64" y="10" width="80" height="66" rx="8" fill="rgba(255,255,255,0.6)" />
      <path d="M92 76v18M116 76v18" opacity="0.7" />
      <g stroke="#d9a21f" strokeWidth="3">
        <path d="M94 22c0 10 20 14 20 24s-20 12-20 22M114 22c0 10-20 14-20 24s20 12 20 22" />
        <path d="M96 31h16M96 46h16M96 61h16" strokeWidth="2.4" />
      </g>
      <circle cx="30" cy="48" r="11" fill="rgba(255,255,255,0.6)" />
      <path d="M8 106c0-20 9-32 22-32s22 12 22 32Z" fill="rgba(255,255,255,0.5)" />
      <path d="M46 88 76 62" stroke="#d9a21f" strokeWidth="4" />
    </svg>
  )
}

/** Меңзерді қуалайтын жарық шағылысы (тек пайдаланушы әрекетіне жауап) */
export function trackSheen(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
}

/** Контурлы алтыбұрыш топтары (беттің бұрыштарындағы әшекей) */
export function HexCluster({ className, variant }: { className?: string; variant: 'a' | 'b' }) {
  const hex = (cx: number, cy: number, r: number) => {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`
    })
    return `M${pts.join('L')}Z`
  }
  const shapes =
    variant === 'a'
      ? [hex(100, 38, 36), hex(42, 84, 34), hex(112, 124, 32)]
      : [hex(46, 112, 46), hex(46 + 82, 106, 32), hex(40, 46, 28)]
  return (
    <svg className={className} viewBox="0 0 160 170" fill="none" stroke="#1f7a56" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
      {shapes.map((d, i) => (
        <path key={i} d={d} fill="rgba(255,255,255,0.28)" />
      ))}
    </svg>
  )
}
