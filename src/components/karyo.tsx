import { sections, allLessons } from '@/lib/course-data'

/**
 * BioQuest-тің басты бейнесі — кариограмма.
 * Әр сабақ — бір хромосома. Өтілген сабақ толтырылады, келесі сабақ сары нүктемен белгіленеді.
 * Мәтін жоқ: тек бейне (title тек курсорға арналған қосымша).
 */

const GREEN = '#155842'
const GREEN_SOFT = '#c8dbcf'
const MARIGOLD = '#E8A317'

function barHeight(i: number) {
  // Шын кариограммадағы сияқты — қысқа/ұзын ауысып тұрады (детерминді)
  const pattern = [46, 40, 36, 44, 30, 38, 28, 42, 34, 26]
  return pattern[i % pattern.length]
}

export function Karyogram({
  completed,
  compact = false,
}: {
  completed: string[]
  compact?: boolean
}) {
  const nextId = allLessons.find((l) => !completed.includes(l.id))?.id
  const w = 9
  const gap = 5
  const groupGap = 14
  const h = compact ? 52 : 64
  let x = 2
  const items: { id: string; title: string; x: number; hh: number; sec: number }[] = []
  sections.forEach((s, si) => {
    s.lessons.forEach((l, li) => {
      items.push({ id: l.id, title: `${l.number}. ${l.title}`, x, hh: barHeight(items.length), sec: si })
      x += w + gap
      void li
    })
    x += groupGap - gap
  })
  const total = x

  return (
    <svg
      viewBox={`0 0 ${total} ${h + 6}`}
      className="block w-full"
      role="img"
      aria-label="Сабақтар кариограммасы"
      preserveAspectRatio="xMidYMid meet"
    >
      {items.map((it) => {
        const done = completed.includes(it.id)
        const next = it.id === nextId
        const top = h - it.hh
        const mid = top + it.hh * 0.42
        const fill = done ? GREEN : 'transparent'
        const stroke = done ? GREEN : GREEN_SOFT
        return (
          <g key={it.id}>
            <title>{it.title}</title>
            <rect x={it.x} y={top} width={w} height={it.hh} rx={w / 2} fill={fill} stroke={stroke} strokeWidth={1.4} />
            {/* центромера — қысыңқы бел */}
            <rect x={it.x - 0.5} y={mid - 1.2} width={w + 1} height={2.4} fill="#f2f4ef" />
            {/* G-жолақтар */}
            {done && (
              <>
                <rect x={it.x + 1.8} y={top + it.hh * 0.14} width={w - 3.6} height={2} fill="#2f815f" opacity={0.9} />
                <rect x={it.x + 1.8} y={top + it.hh * 0.62} width={w - 3.6} height={2.4} fill="#2f815f" opacity={0.9} />
              </>
            )}
            {next && <circle cx={it.x + w / 2} cy={top - 5} r={2.6} fill={MARIGOLD} />}
          </g>
        )
      })}
      <line x1={2} x2={total - 2} y1={h + 3} y2={h + 3} stroke={GREEN_SOFT} strokeWidth={1} />
    </svg>
  )
}

/** Үлкен X-хромосома: екі хроматида, жолақтар және ортасында сары центромера.
 *  Қиып-кесу (clipPath) қолданылмайды — шеттері тегіс (anti-aliased) болып көрінеді. */
export function ChromosomeHero({ className = '' }: { className?: string }) {
  const X = 124
  const W = 72
  const arm = (rot: number, base: string, dark: string, light: string) => (
    <g transform={`rotate(${rot} 160 210)`} shapeRendering="geometricPrecision">
      <rect x={X} y="14" width={W} height="392" rx="36" fill={base} />
      {[64, 108, 152, 268, 312, 356].map((y, i) => (
        <rect key={y} x={X + 1} y={y} width={W - 2} height={i % 2 ? 8 : 14} rx="4" fill={i % 2 ? light : dark} opacity={i % 2 ? 0.5 : 0.85} />
      ))}
      <rect x={X + 11} y="40" width="5" height="330" rx="2.5" fill="#fff" opacity="0.1" />
    </g>
  )
  return (
    <svg viewBox="0 0 320 420" className={className} role="img" aria-label="Хромосома" fill="none">
      <circle cx="160" cy="210" r="154" fill="#e3ede6" />
      {arm(-17, '#155842', '#0a3829', '#2f815f')}
      {arm(17, '#2f815f', '#0f4735', '#66a387')}
      <circle cx="160" cy="210" r="17" fill="#E8A317" stroke="#f2f4ef" strokeWidth="5" />
    </svg>
  )
}
