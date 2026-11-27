'use client'

import {
  sections,
  allLessons,
  testQuestions,
  selfAssessmentRubric,
  leaderboardDemo,
  type Lesson,
  type LessonTask,
  type LessonPage,
  type Role,
} from '@/lib/course-data'
import { SECTION_TESTS, testQuestionCount, type SectionTest } from '@/lib/section-tests'
import type { AppUserView } from '@/lib/app-auth'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState, useCallback } from 'react'
import { AuthDialog } from './auth-dialog'
import { Icon } from './edu-icons'
import { Karyogram } from './karyo'
import { DnaMark, LogoMark, StudentArt, TeacherArt, trackSheen } from './glass-parts'
import {
  checkWithGemini,
  reviewTestWithGemini,
  serverAiAvailable,
  getStoredApiKey,
  setStoredApiKey,
  getTheme,
  setTheme,
  getFontScale,
  setFontScale,
  type ThemeMode,
  type FontScale,
  type AiCheckResult,
  type TestReview,
} from '@/lib/gemini'

type Screen =
  | { type: 'home' }
  | { type: 'list'; role: Role }
  | { type: 'lesson'; role: Role; lesson: Lesson }
  | { type: 'test'; role: Role }
  | { type: 'sectest'; role: Role; sectionId: string }
  | { type: 'self'; role: Role }
  | { type: 'rank'; role: Role }

function Flame({ days }: { days: number }) {
  return (
    <span className="inline-flex items-center gap-1" title={`${days} күн қатарынан`}>
      <Icon name="fire" size={18} className="text-orange-500" />
      <span className="text-xs font-semibold text-orange-600">{days}</span>
    </span>
  )
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
      <div
        className="h-full rounded-full bg-emerald-500 transition-all"
        style={{ width: `${Math.min(100, value)}%` }}
      />
    </div>
  )
}

export function PlatformClient() {
  const [user, setUser] = useState<AppUserView | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [screen, setScreen] = useState<Screen>({ type: 'home' })
  const [streak, setStreak] = useState(4)
  const [completed, setCompleted] = useState<string[]>([])
  const [testScores, setTestScores] = useState<Record<string, number>>({})
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setThemeState] = useState<ThemeMode>('light')
  const [fontScale, setFontScaleState] = useState<FontScale>('md')
  const [apiKey, setApiKey] = useState('')
  const [writtenAnswer, setWrittenAnswer] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiResult, setAiResult] = useState<AiCheckResult | null>(null)
  const [aiError, setAiError] = useState('')
  const [lessonSlide, setLessonSlide] = useState(0)
  const [presenting, setPresenting] = useState(false)
  const [reflection, setReflection] = useState('')
  const [taskAnswers, setTaskAnswers] = useState<Record<string, string>>({})
  const router = useRouter()
  const searchParams = useSearchParams()

  const go = useCallback(
    (next: Screen) => {
      setScreen(next)
      const params = new URLSearchParams()
      if (next.type === 'list') {
        params.set('view', 'list')
        params.set('role', next.role)
      } else if (next.type === 'lesson') {
        params.set('view', 'lesson')
        params.set('role', next.role)
        params.set('id', next.lesson.id)
      } else if (next.type === 'sectest') {
        params.set('view', 'sectest')
        params.set('role', next.role)
        params.set('id', next.sectionId)
      } else if (next.type === 'test' || next.type === 'self' || next.type === 'rank') {
        params.set('view', next.type)
        params.set('role', next.role)
      } else {
        params.set('view', 'home')
      }
      const q = params.toString()
      router.replace(q ? `/platform?${q}` : '/platform', { scroll: false })
    },
    [router],
  )

  // URL → screen (so refresh / direct link works)
  useEffect(() => {
    const view = searchParams.get('view') || 'home'
    const role = (searchParams.get('role') as Role) || 'student'
    const id = searchParams.get('id')
    if (view === 'list') {
      setScreen({ type: 'list', role })
    } else if (view === 'lesson' && id) {
      const lesson = allLessons.find((l) => l.id === id)
      if (lesson) setScreen({ type: 'lesson', role, lesson })
      else setScreen({ type: 'list', role })
    } else if (view === 'sectest' && id && SECTION_TESTS[id]) {
      setScreen({ type: 'sectest', role, sectionId: id })
    } else if (view === 'test' || view === 'self' || view === 'rank') {
      setScreen({ type: view, role })
    } else {
      setScreen({ type: 'home' })
    }
  }, [searchParams])

  useEffect(() => {
    fetch('/api/app-session')
      .then((r) => r.json())
      .then((d) => d.user && setUser(d.user))
      .catch(() => undefined)

    try {
      const key = 'bioquest-streak'
      const raw = localStorage.getItem(key)
      const today = new Date().toDateString()
      if (raw) {
        const p = JSON.parse(raw) as { days: number; last: string }
        if (p.last === today) setStreak(p.days)
        else {
          const y = new Date()
          y.setDate(y.getDate() - 1)
          if (p.last === y.toDateString()) {
            const n = p.days + 1
            setStreak(n)
            localStorage.setItem(key, JSON.stringify({ days: n, last: today }))
          } else {
            setStreak(1)
            localStorage.setItem(key, JSON.stringify({ days: 1, last: today }))
          }
        }
      } else {
        localStorage.setItem(key, JSON.stringify({ days: 4, last: today }))
      }
      const c = localStorage.getItem('bioquest-completed')
      if (c) setCompleted(JSON.parse(c))
      const ts = localStorage.getItem('bioquest-test-scores')
      if (ts) setTestScores(JSON.parse(ts))
      const t = getTheme()
      setThemeState(t)
      setTheme(t)
      const f = getFontScale()
      setFontScaleState(f)
      setFontScale(f)
      setApiKey(getStoredApiKey())
    } catch {
      /* ignore */
    }
  }, [])

  const markDone = (id: string) => {
    setCompleted((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      try {
        localStorage.setItem('bioquest-completed', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const saveTestScore = (sectionId: string, score: number) => {
    setTestScores((prev) => {
      const next = { ...prev, [sectionId]: Math.max(prev[sectionId] ?? 0, score) }
      try {
        localStorage.setItem('bioquest-test-scores', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const progress = Math.round((completed.length / allLessons.length) * 100)

  const filteredLessons = useMemo(() => {
    return allLessons.filter((l) => {
      const matchSearch =
        !search ||
        l.title.toLowerCase().includes(search.toLowerCase()) ||
        l.number.includes(search)
      const matchSection = sectionFilter === 'all' || l.sectionId === sectionFilter
      return matchSearch && matchSection
    })
  }, [search, sectionFilter])

  // ——— HOME: role selection ———
  if (screen.type === 'home') {
    return (
      <div className="min-h-screen bg-[#f2f4ef]">
        <header className="gl-nav">
          <Link href="/" className="gl-brand">
            <LogoMark />
            <span>
              <strong>BioQuest</strong>
              <small>Биотехнология және генетика</small>
            </span>
          </Link>
          <span className="gl-nav-sep hidden md:block" aria-hidden="true" />
          <nav className="gl-nav-links" aria-label="Негізгі мәзір">
            <Link href="/#about">Платформа туралы</Link>
            <Link href="/#program">Бағдарлама</Link>
            <Link href="/#roles">Кімге арналған?</Link>
            <Link href="/#contact">Байланыс</Link>
          </nav>
          <div className="gl-nav-tools">
            <span className="gl-streak" title={`${streak} күн қатарынан`}>
              <Icon name="fire" size={22} />
              {streak}
            </span>
            <button
              onClick={() => setSettingsOpen(true)}
              className="gl-icon-btn"
              title="Баптау · ИИ көмекшісі"
              aria-label="Баптау · ИИ көмекшісі"
            >
              <Icon name="spark" size={20} />
            </button>
            {user ? (
              <span className="gl-user" title={user.name}>
                <i>{user.name.charAt(0)}</i>
              </span>
            ) : (
              <button onClick={() => setAuthOpen(true)} className="gl-pill-btn">
                <Icon name="arrow" size={18} />
                Кіру
              </button>
            )}
          </div>
        </header>

        <main className="pb-16">
          <section className="gl-hero">
            <div className="gl-wrap">
              <p className="gl-eyebrow">
                <span>BioQuest · генетика платформасы</span>
              </p>
              <h1 className="gl-h1">Биотехнология және генетика негіздерін мәселеге бейімдеп оқыту</h1>
              <div className="gl-dna-rule" aria-hidden="true">
                <i />
                <DnaMark />
                <i />
              </div>
              <p className="gl-lead">34 сабақ · тәжірибелік тапсырмалар · ИИ көмекшісі · мұғалім ресурстары</p>

              <div className="gl-roles">
                <Link href="/platform?view=list&role=student" className="gl-card is-student" onPointerMove={trackSheen}>
                  <StudentArt />
                  <span className="gl-card-sep" aria-hidden="true" />
                  <div>
                    <p className="gl-card-tag">Оқушыға</p>
                    <h2>Өз бетімен үйренемін</h2>
                    <p className="gl-card-hint">
                      <Icon name="document" size={18} /> Тапсырма, көмек және өзіңді бағалау
                    </p>
                  </div>
                  <span className="gl-card-go" aria-hidden="true">
                    <Icon name="arrow" size={24} />
                  </span>
                </Link>
                <Link href="/platform?view=list&role=teacher" className="gl-card is-teacher" onPointerMove={trackSheen}>
                  <TeacherArt />
                  <span className="gl-card-sep" aria-hidden="true" />
                  <div>
                    <p className="gl-card-tag">Мұғалімге</p>
                    <h2>Сабақта қолданамын</h2>
                    <p className="gl-card-hint">
                      <Icon name="document" size={18} /> Түсіндірме, тапсырма
                    </p>
                  </div>
                  <span className="gl-card-go" aria-hidden="true">
                    <Icon name="arrow" size={24} />
                  </span>
                </Link>
              </div>

              <div className="gl-hexes">
                {sections.map((sec) => (
                  <div key={sec.id} className="gl-hex-wrap">
                    <button
                      type="button"
                      className="gl-hex"
                      aria-label={`${sec.number}. ${sec.title}`}
                      onClick={() => go({ type: 'list', role: 'student' })}
                    >
                      <span>{sec.number}</span>
                    </button>
                    <span className="gl-hex-label" role="tooltip">
                      {sec.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="gl-wrap">
          <section className="mt-16 rounded-xl border border-emerald-900/10 bg-white p-6 sm:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-700">Жалпы прогресс</p>
                <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-emerald-950">
                  {completed.length} / {allLessons.length} сабақ өтілді
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Flame days={streak} />
                <button
                  type="button"
                  onClick={() => go({ type: 'list', role: 'student' })}
                  className="rounded-md bg-emerald-900 px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-emerald-950"
                >
                  Жалғастыру →
                </button>
              </div>
            </div>
            <div className="mt-7">
              <Karyogram completed={completed} />
            </div>
            <div className="mt-4 max-w-md">
              <ProgressBar value={progress} />
            </div>
          </section>
          </div>
        </main>

        {authOpen && (
          <AuthDialog
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onAuthenticated={(u) => {
              setUser(u)
              setAuthOpen(false)
            }}
          />
        )}
        <SettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          fontScale={fontScale}
          apiKey={apiKey}
          user={user}
          onTheme={(t) => {
            setThemeState(t)
            setTheme(t)
          }}
          onFont={(f) => {
            setFontScaleState(f)
            setFontScale(f)
          }}
          onApiKey={setApiKey}
          onAuth={() => {
            setSettingsOpen(false)
            setAuthOpen(true)
          }}
        />
      </div>
    )
  }

  // ——— LIST ———
  if (screen.type === 'list') {
    const isTeacher = screen.role === 'teacher'
    const groups = sections
      .map((sec) => ({ sec, items: filteredLessons.filter((l) => l.sectionId === sec.id) }))
      .filter((g) => g.items.length > 0)
    return (
      <div className="min-h-screen bg-[#f2f4ef]">
        <header className="sticky top-0 z-20 border-b border-emerald-900/10 bg-[#f2f4ef]/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
            <button
              onClick={() => go({ type: 'home' })}
              className="flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
            >
              <Icon name="arrow" size={16} className="rotate-180" /> Артқа
            </button>
            <div className="flex items-center gap-2 sm:gap-3">
              <Flame days={streak} />
              <button
                onClick={() => go({ type: 'rank', role: screen.role })}
                className="h-9 rounded-md border border-amber-300/70 bg-amber-50 px-3 text-[13px] font-semibold text-amber-900 hover:bg-amber-100"
              >
                Топ
              </button>
              <button
                onClick={() => setSettingsOpen(true)}
                className="grid h-9 w-9 place-items-center rounded-md border border-emerald-900/15 bg-white text-emerald-800 hover:bg-emerald-50"
                title="Баптау"
              >
                <Icon name="spark" size={16} />
              </button>
              <button
                onClick={() => setAuthOpen(true)}
                className="grid h-9 w-9 place-items-center rounded-md border border-emerald-900/15 bg-white hover:bg-emerald-50"
                title="Google"
              >
                <Icon name="google" size={16} />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
          {/* Рөл ауыстырғыш */}
          <div className="grid gap-px overflow-hidden rounded-xl border border-emerald-900/15 bg-emerald-900/15 sm:grid-cols-2">
            <button
              onClick={() => go({ type: 'list', role: 'student' })}
              className={`p-5 text-left transition sm:p-6 ${
                !isTeacher ? 'bg-emerald-900 text-white' : 'bg-white text-emerald-950 hover:bg-emerald-50'
              }`}
            >
              <p className={`role-tag ${!isTeacher ? 'text-emerald-200' : 'text-emerald-700'}`}>Оқушыға</p>
              <p className="mt-1 font-display text-lg font-semibold tracking-tight">Өз бетімен үйренемін</p>
            </button>
            <button
              onClick={() => go({ type: 'list', role: 'teacher' })}
              className={`p-5 text-left transition sm:p-6 ${
                isTeacher ? 'bg-emerald-900 text-white' : 'bg-white text-emerald-950 hover:bg-emerald-50'
              }`}
            >
              <p className={`role-tag ${isTeacher ? 'text-emerald-200' : 'text-emerald-700'}`}>Мұғалімге</p>
              <p className="mt-1 font-display text-lg font-semibold tracking-tight">Сабақта қолданамын</p>
            </button>
          </div>

          <div className="mt-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-emerald-950 sm:text-4xl">
              {isTeacher ? 'Мұғалімнің ресурстары' : 'Менің сабақтарым'}
            </h2>
            <div className="flex flex-1 flex-col gap-3 sm:flex-row lg:max-w-xl">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Сабақ атауы немесе нөмірі"
                className="h-11 flex-1 rounded-md border border-emerald-900/20 bg-white px-4 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-200"
              />
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="h-11 rounded-md border border-emerald-900/20 bg-white px-3 text-sm outline-none focus:border-emerald-700"
              >
                <option value="all">Барлық бөлім</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.number}. {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-8">
            <Karyogram completed={completed} compact />
          </div>

          <div className="mt-10 space-y-12">
            {groups.map(({ sec, items }) => (
              <section key={sec.id}>
                <div className="flex items-baseline gap-3 border-b border-emerald-900/20 pb-3">
                  <span className="font-display text-sm font-semibold text-emerald-700">{sec.number}</span>
                  <h3 className="font-display text-lg font-semibold tracking-tight text-emerald-950">{sec.title}</h3>
                </div>
                <div className="grid sm:grid-cols-2 sm:gap-x-12">
                  {items.map((lesson) => {
                    const done = completed.includes(lesson.id)
                    return (
                      <button
                        type="button"
                        key={lesson.id}
                        onClick={() => {
                          setWrittenAnswer('')
                          setAiResult(null)
                          setAiError('')
                          setLessonSlide(0)
                          go({ type: 'lesson', role: screen.role, lesson })
                        }}
                        className="group flex items-start gap-4 border-b border-emerald-900/10 py-5 text-left transition hover:bg-white/70 sm:-mx-3 sm:px-3"
                      >
                        <span
                          className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md font-display text-sm font-semibold tabular-nums ${
                            done ? 'bg-emerald-800 text-white' : 'border border-emerald-900/25 bg-white text-emerald-900'
                          }`}
                        >
                          {lesson.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-[16px] font-medium leading-snug tracking-tight text-emerald-950">
                            {lesson.title}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                            <span className="text-[#5b7266]">{lesson.duration}</span>
                            {done ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />✓ Өтілді
                              </span>
                            ) : lesson.full ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#8a5a00]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#E8A317]" />Дайын
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#7a8c82]">
                                <span className="h-1.5 w-1.5 rounded-full border border-[#9fb0a6]" />Қысқа
                              </span>
                            )}
                          </div>
                        </div>
                        <Icon name="arrow" size={18} className="mt-2 shrink-0 text-emerald-700 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </button>
                    )
                  })}
                </div>
                {SECTION_TESTS[sec.id] && !search && (
                  <button
                    type="button"
                    onClick={() => go({ type: 'sectest', role: screen.role, sectionId: sec.id })}
                    className="group mt-6 flex w-full items-center gap-4 rounded-xl border border-emerald-900/20 bg-white p-5 text-left transition hover:border-emerald-800 hover:shadow-md sm:p-6"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-[#E8A317] text-emerald-950">
                      <Icon name="check" size={22} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-semibold tracking-tight text-emerald-950">
                        {sec.number}-бөлім тесті
                      </span>
                      <span className="mt-0.5 block text-[13px] text-[#5b7266]">
                        {testQuestionCount(SECTION_TESTS[sec.id])} сұрақ
                      </span>
                    </span>
                    {testScores[sec.id] !== undefined && (
                      <span className="rounded-md border border-emerald-900/20 px-3 py-1.5 font-display text-sm font-semibold tabular-nums text-emerald-900">
                        {testScores[sec.id]}/{testQuestionCount(SECTION_TESTS[sec.id])}
                      </span>
                    )}
                    <Icon name="arrow" size={18} className="shrink-0 text-emerald-700 transition group-hover:translate-x-0.5" />
                  </button>
                )}
              </section>
            ))}
          </div>

          <div className="mt-14 flex flex-wrap gap-3">
            {/* Тест енді әр бөлімнің соңында тұр (SECTION_TESTS); бұрынғы жалпы «Қорытынды тест» түймесі жасырылды */}
            <button
              onClick={() => go({ type: 'self', role: screen.role })}
              className="h-11 rounded-md border border-emerald-900/25 bg-white px-6 text-sm font-semibold text-emerald-950 hover:bg-emerald-50"
            >
              Өзін-өзі бағалау
            </button>
          </div>
        </main>

        {authOpen && (
          <AuthDialog
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onAuthenticated={(u) => {
              setUser(u)
              setAuthOpen(false)
            }}
          />
        )}
        <SettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          fontScale={fontScale}
          apiKey={apiKey}
          user={user}
          onTheme={(t) => {
            setThemeState(t)
            setTheme(t)
          }}
          onFont={(f) => {
            setFontScaleState(f)
            setFontScale(f)
          }}
          onApiKey={setApiKey}
          onAuth={() => {
            setSettingsOpen(false)
            setAuthOpen(true)
          }}
        />
      </div>
    )
  }

  // ——— LESSON ———

  if (screen.type === 'lesson') {
    const { lesson, role } = screen
    const isTeacher = role === 'teacher'
    const done = completed.includes(lesson.id)

    const H = 'mt-3 font-display text-2xl font-bold text-[#0a2a1f]'
    const tasks = lessonTasks(lesson)
    const media = lessonImages(lesson)
    const hasMedia = media.length > 0 || !!lesson.videoUrl
    const chunks = chunkText(lesson.content, lesson.slideSize)
    const totalPoints = tasks.reduce((n, tk) => n + (tk.points ?? 0), 0)

    // ——— Оқушы: түсіндірме → 1, 2, 3-тапсырма (әрқайсысы бөлек бет) → тексеру беті ———
    const steps = [
      { key: 'explain', label: 'Түсіндірме' },
      ...tasks.map((_, t) => ({ key: `t${t}`, label: tasks.length === 1 ? 'Жұмыс парағы' : `${t + 1}-тапсырма` })),
      { key: 'check', label: 'Тексеру' },
    ]
    const step = Math.min(lessonSlide, steps.length - 1)
    const goStep = (n: number) => {
      setLessonSlide(Math.max(0, Math.min(steps.length - 1, n)))
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    const ansKey = (t: number, i: number) => `${lesson.id}:${t}:${i}`
    const ans = (t: number, i: number) => taskAnswers[ansKey(t, i)] ?? ''
    const setAns = (t: number, i: number, v: string) => {
      setTaskAnswers((prev) => ({ ...prev, [ansKey(t, i)]: v }))
      setAiResult(null)
      setAiError('')
    }
    const taskDone = (t: number) => itemsOf(tasks[t]).some((_, i) => ans(t, i).trim())
    const answeredCount = tasks.filter((_, t) => taskDone(t)).length

    const runAi = async () => {
      setAiError('')
      setAiResult(null)
      setAiLoading(true)
      try {
        const key = getStoredApiKey() || apiKey
        const taskText = tasks
          .map((tk, t) =>
            [
              `${t + 1}-тапсырма. ${tk.title}`,
              tk.instruction,
              tk.context,
              tk.table ? tk.table.rows.map((r) => r.join(' — ')).join('; ') : '',
              ...itemsOf(tk).filter(Boolean).map((q, i) => `${i + 1}) ${q}`),
              tk.rubric ? `Бағалау: ${tk.rubric}` : '',
            ]
              .filter(Boolean)
              .join('\n')
              .replace(/\*\*/g, ''),
          )
          .join('\n\n')
        const answerText = tasks
          .map(
            (tk, t) =>
              `${t + 1}-тапсырма:\n` +
              itemsOf(tk)
                .map((_, i) => `${i + 1}) ${ans(t, i).trim() || '(жауап жоқ)'}`)
                .join('\n'),
          )
          .join('\n\n')
        setAiResult(await checkWithGemini({ apiKey: key, lessonTitle: lesson.title, task: taskText, studentAnswer: answerText }))
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'Қате')
      } finally {
        setAiLoading(false)
      }
    }

    // ——— Мұғалім: тек 4 бөлім — мақсат, проблемалық сұрақ, түсіндірме материалдар, жағдаяттық тапсырма ———
    const blocks: Block[] = []
    if (isTeacher) {
      blocks.push({
        label: 'Сабақ мақсаты',
        skipInDeck: true,
        node: (
          <div>
            <Label>Сабақ мақсаты</Label>
            <p className="mt-3 text-base leading-8 text-slate-700">{lesson.goal}</p>
          </div>
        ),
      })
      blocks.push({
        label: 'Проблемалық сұрақ',
        node: (
          <div>
            <Label>Проблемалық сұрақ</Label>
            <div className="mt-3 rounded-xl border border-emerald-900/10 bg-emerald-50 p-6">
              <p className="text-xl font-bold leading-8 text-[#0a2a1f]">{lesson.question}</p>
            </div>
            {lesson.problemImage && (
              <img src={lesson.problemImage} alt="" className="mt-4 max-h-[26rem] w-full rounded-xl border border-emerald-900/10 bg-white object-contain" />
            )}
          </div>
        ),
      })
      chunks.forEach((c, k) =>
        blocks.push({
          label: 'Түсіндірме',
          node: (
            <div>
              {k === 0 && <Label>Түсіндірме материалдар</Label>}
              <div className={`${k === 0 ? 'mt-3 ' : ''}whitespace-pre-line text-base leading-8 text-slate-700`}>
                <RichBody text={c} />
              </div>
            </div>
          ),
        }),
      )
      if (hasMedia)
        blocks.push({
          label: 'Көрнекілік',
          node: (
            <div>
              <Label>Мұғалімнің түсіндіруі</Label>
              <LessonMedia lesson={lesson} compact />
            </div>
          ),
        })
      blocks.push({
        label: 'Жағдаят',
        node: (
          <div>
            <Label>Жағдаяттық тапсырма</Label>
            {lesson.situationTitle && <h3 className="mt-3 font-display text-xl font-bold text-[#0a2a1f]">{lesson.situationTitle}</h3>}
            <p className="mt-3 whitespace-pre-line text-base leading-8 text-slate-700">
              <Rich text={lesson.situation} />
            </p>
            {lesson.caseTask && (
              <div className="mt-4 whitespace-pre-line rounded-xl bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                <Rich text={lesson.caseTask} />
              </div>
            )}
            {lesson.caseTable && <SimpleTable table={lesson.caseTable} />}
          </div>
        ),
      })
    }

    const goBtn = 'rounded-md border border-emerald-900/25 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 disabled:opacity-35'
    const nextBtn = 'rounded-md bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-950 disabled:opacity-35'

    const studentStage = (
      <div>
        {/* Қадамдар */}
        <ol className="-mx-6 flex gap-1 overflow-x-auto border-b border-emerald-900/15 px-6 sm:-mx-10 sm:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {steps.map((st, k) => {
            const isTask = st.key.startsWith('t')
            const filled = isTask && taskDone(Number(st.key.slice(1)))
            return (
              <li key={st.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => goStep(k)}
                  aria-current={k === step ? 'step' : undefined}
                  className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-3 text-[13px] font-semibold transition ${
                    k === step
                      ? 'border-emerald-800 text-emerald-950'
                      : filled
                        ? 'border-transparent text-emerald-700'
                        : 'border-transparent text-[#5b7266] hover:text-emerald-900'
                  }`}
                >
                  {filled && k !== step ? '✓ ' : ''}
                  {st.label}
                </button>
              </li>
            )
          })}
        </ol>

        <div className="mt-8">
          {steps[step].key === 'explain' && (
            <div>
              <Label>Түсіндірме</Label>
              <h2 className={H}>{lesson.title}</h2>
              <div className="mt-5 whitespace-pre-line text-base leading-8 text-slate-700">
                <RichBody text={lesson.content ?? lesson.summary} />
              </div>
              {hasMedia && <LessonMedia lesson={lesson} />}
            </div>
          )}

          {steps[step].key.startsWith('t') && (
            <TaskPage
              index={Number(steps[step].key.slice(1))}
              task={tasks[Number(steps[step].key.slice(1))]}
              worksheetTitle={lesson.worksheetTitle}
              worksheetGoal={Number(steps[step].key.slice(1)) === 0 ? lesson.worksheetGoal : undefined}
              printUrl={lesson.worksheetImage}
              single={tasks.length === 1}
              getAns={ans}
              setAns={setAns}
            />
          )}

          {steps[step].key === 'check' && (
            <div>
              <Label>Тексеру</Label>
              <h2 className={H}>Жауаптарыңды тексер</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Толтырылған тапсырма: {answeredCount} / {tasks.length}
                {totalPoints > 0 && <> · Жалпы бағалау: {totalPoints} ұпай (0–10 шкала)</>}
              </p>
              <div className="mt-5 space-y-4">
                {tasks.map((tk, t) => (
                  <div key={t} className="rounded-xl border border-emerald-900/10 bg-[#f2f4ef] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-[#0a2a1f]">{t + 1}-тапсырма. {tk.title}</p>
                      <button type="button" onClick={() => goStep(t + 1)} className="shrink-0 text-xs font-bold text-emerald-700 hover:underline">
                        Өзгерту
                      </button>
                    </div>
                    <ol className="mt-3 space-y-1.5 text-sm leading-6 text-slate-700">
                      {itemsOf(tk).map((_, i) => (
                        <li key={i}>
                          <span className="font-bold text-emerald-700">{itemsOf(tk).length > 1 ? `${i + 1}) ` : ''}</span>
                          {ans(t, i).trim() || <span className="text-slate-400">— жауап жоқ —</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={aiLoading || answeredCount === 0}
                onClick={runAi}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#155842] px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Icon name="spark" size={14} />
                {aiLoading ? 'Тексерілуде...' : 'ИИ-ге жіберу · 0–10 баға'}
              </button>
              {aiError && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{aiError}</p>}
              {aiResult && (
                <div className="mt-4 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <p className="text-lg font-bold text-emerald-900">Баға: {Math.round(aiResult.score / 10)} / 10</p>
                  <p className="text-sm leading-6 text-slate-700">{aiResult.feedback.replace(/```json/gi, '').replace(/```/g, '').trim()}</p>
                  {aiResult.strengths.length > 0 && <ul className="list-inside list-disc text-xs text-slate-600">{aiResult.strengths.map((x) => <li key={x}>{x}</li>)}</ul>}
                  {aiResult.improvements.length > 0 && <ul className="list-inside list-disc text-xs text-slate-600">{aiResult.improvements.map((x) => <li key={x}>{x}</li>)}</ul>}
                </div>
              )}
              <div className="mt-6">
                {done ? (
                  <span className="rounded-xl bg-emerald-100 px-4 py-2.5 text-xs font-semibold text-emerald-800">✓ Өтілді</span>
                ) : (
                  <button type="button" onClick={() => markDone(lesson.id)} className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                    Сабақты аяқтау
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-10 flex items-center justify-between gap-3 border-t border-emerald-900/10 pt-5">
          <button type="button" disabled={step === 0} onClick={() => goStep(step - 1)} className={goBtn}>
            ← Алдыңғы
          </button>
          <p className="text-xs font-bold text-[#3d5348]">{step + 1} / {steps.length}</p>
          <button type="button" disabled={step === steps.length - 1} onClick={() => goStep(step + 1)} className={nextBtn}>
            Келесі →
          </button>
        </div>
      </div>
    )


    // ——— 6 беттік формат (pages бар сабақтар): мұғалім де, оқушы да бет-бет ———
    const pgs: LessonPage[] = lesson.pages ? (isTeacher ? lesson.pages.teacher : lesson.pages.student) : []
    const pstep = Math.min(lessonSlide, Math.max(pgs.length - 1, 0))
    const goP = (n: number) => {
      setLessonSlide(Math.max(0, Math.min(pgs.length - 1, n)))
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    const pageKeyBase = `${lesson.id}:${isTeacher ? 't' : 's'}`
    const pageBlocks: Block[] = pgs.map((pg, k) => ({
      label: pg.label,
      node: (
        <PageView
          page={pg}
          lesson={lesson}
          keyBase={`${pageKeyBase}:p${k}`}
          answers={taskAnswers}
          onAnswer={(key, v) => setTaskAnswers((prev) => ({ ...prev, [key]: v }))}
        />
      ),
    }))
    const pagedStage = (
      <div>
        <div className="-mx-6 -mt-6 mb-5 h-1 overflow-hidden rounded-t-xl bg-emerald-100 sm:-mx-10 sm:-mt-10 sm:mb-6" aria-hidden>
          <div className="h-full bg-emerald-700 transition-all duration-300" style={{ width: `${((pstep + 1) / Math.max(pgs.length, 1)) * 100}%` }} />
        </div>
        <ol className="-mx-6 flex gap-1 overflow-x-auto border-b border-emerald-900/15 px-6 sm:-mx-10 sm:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {pgs.map((pg, k) => (
            <li key={pg.label} className="shrink-0">
              <button
                type="button"
                onClick={() => goP(k)}
                aria-current={k === pstep ? 'step' : undefined}
                className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-3 text-[13px] font-semibold transition ${
                  k === pstep
                    ? 'border-emerald-800 text-emerald-950'
                    : 'border-transparent text-[#5b7266] hover:text-emerald-900'
                }`}
              >
                {k + 1}. {pg.label}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-9">{pageBlocks[pstep]?.node}</div>
        {!isTeacher && pstep === pgs.length - 1 && (
          <AiCheckCard
            key={lesson.id}
            lesson={lesson}
            pages={pgs}
            keyBase={pageKeyBase}
            answers={taskAnswers}
            apiKey={apiKey}
            onApiKey={setApiKey}
          />
        )}
        {pstep === pgs.length - 1 && (
          <div className="mt-8">
            {done ? (
              <span className="rounded-xl bg-emerald-100 px-4 py-2.5 text-xs font-semibold text-emerald-800">✓ Өтілді</span>
            ) : (
              <button type="button" onClick={() => markDone(lesson.id)} className="rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                Сабақты аяқтау
              </button>
            )}
          </div>
        )}
        {pstep === pgs.length - 1 && (() => {
          const sec = sections.find((x) => x.id === lesson.sectionId)
          const isLast = sec && sec.lessons[sec.lessons.length - 1]?.id === lesson.id
          if (!sec || !isLast || !SECTION_TESTS[sec.id]) return null
          return (
            <button
              type="button"
              onClick={() => go({ type: 'sectest', role: screen.role, sectionId: sec.id })}
              className="group mt-6 flex w-full items-center gap-4 rounded-xl border border-emerald-900/20 bg-white p-5 text-left transition hover:border-emerald-800 hover:shadow-md"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-[#E8A317] text-emerald-950">
                <Icon name="check" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-base font-semibold tracking-tight text-emerald-950">{sec.number}-бөлім тесті</span>
                <span className="mt-0.5 block text-[13px] text-[#5b7266]">{testQuestionCount(SECTION_TESTS[sec.id])} сұрақ</span>
              </span>
              <Icon name="arrow" size={18} className="shrink-0 text-emerald-700 transition group-hover:translate-x-0.5" />
            </button>
          )
        })()}
        <div className="mt-10 flex items-center justify-between gap-3 border-t border-emerald-900/10 pt-5">
          <button type="button" disabled={pstep === 0} onClick={() => goP(pstep - 1)} className={goBtn}>
            ← Алдыңғы
          </button>
          <p className="text-xs font-bold text-[#3d5348]">{pstep + 1} / {pgs.length}</p>
          <button type="button" disabled={pstep === pgs.length - 1} onClick={() => goP(pstep + 1)} className={nextBtn}>
            Келесі →
          </button>
        </div>
      </div>
    )


    return (
      <div className="min-h-screen bg-[#f2f4ef]">
        <header className="sticky top-0 z-20 border-b border-emerald-900/10 bg-[#f2f4ef]/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-1 sm:gap-3">
              <button
                type="button"
                onClick={() => go({ type: 'list', role })}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Icon name="arrow" size={16} className="rotate-180" />
                <span className="hidden sm:inline">Сабақтар</span>
              </button>
              <span className="text-emerald-200">|</span>
              <button
                type="button"
                onClick={() => go({ type: 'home' })}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Icon name="home" size={16} />
                <span className="hidden sm:inline">Басты бет</span>
              </button>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Flame days={streak} />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                title="Баптау"
              >
                <Icon name="spark" size={16} />
              </button>
              {user ? (
                <div className="flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white py-1 pl-1 pr-2.5 shadow-sm">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                    {user.name.charAt(0)}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                >
                  <Icon name="google" size={16} />
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:pt-12">
          <p className="text-sm font-semibold text-emerald-700">
            {lesson.sectionTitle} · Сабақ {lesson.number}
          </p>
          <h1 className="mt-2 max-w-3xl font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-emerald-950 sm:text-4xl">
            {lesson.title}
          </h1>
          <p className="mt-3 text-sm text-[#5b7266]">{lesson.duration}</p>
          {isTeacher && (
            <button
              type="button"
              onClick={() => setPresenting(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-950"
            >
              ▶ Сабақты слайд ретінде ашу
            </button>
          )}
          {isTeacher && lesson.materials && lesson.materials.length > 0 && (
            <section className="mt-6 rounded-xl border border-emerald-900/15 bg-emerald-50/60 p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">Мұғалімге арналған материалдар</p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {lesson.materials.map((m) => (
                  <li key={m.pdf} className="flex flex-col justify-between gap-3 rounded-lg border border-emerald-900/10 bg-white p-4">
                    <div>
                      <p className="font-semibold text-emerald-950">{m.title}</p>
                      {m.note && <p className="mt-1 text-sm text-[#5b7266]">{m.note}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={m.pdf}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-950"
                      >
                        Ашу / басып шығару (PDF)
                      </a>
                      {(m.docx || m.image) && (
                        <a
                          href={m.docx ?? m.image}
                          download
                          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                        >
                          {m.docx ? 'Word жүктеу' : 'Сурет жүктеу'}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {isTeacher && presenting && (
            <LessonDeck lesson={lesson} isTeacher={isTeacher} pages={lesson.pages ? pageBlocks : blocks} noCover={!!lesson.pages} onClose={() => setPresenting(false)} />
          )}


          {/* Slide stage */}
          <div className="mt-8 rounded-xl border border-emerald-900/15 bg-white p-6 sm:p-10 [&>div+div]:mt-10 [&>div+div]:border-t [&>div+div]:border-emerald-900/10 [&>div+div]:pt-10">
            {lesson.pages ? pagedStage : isTeacher ? blocks.map((b, k) => <div key={k}>{b.node}</div>) : studentStage}
          </div>

        </main>

        {authOpen && (
          <AuthDialog
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onAuthenticated={(u) => {
              setUser(u)
              setAuthOpen(false)
            }}
          />
        )}
        <SettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          fontScale={fontScale}
          apiKey={apiKey}
          user={user}
          onTheme={(th) => {
            setThemeState(th)
            setTheme(th)
          }}
          onFont={(f) => {
            setFontScaleState(f)
            setFontScale(f)
          }}
          onApiKey={setApiKey}
          onAuth={() => {
            setSettingsOpen(false)
            setAuthOpen(true)
          }}
        />
      </div>
    )
  }

  // ——— TEST ———
  // ——— TEST ———
  if (screen.type === 'test') {
    return (
      <TestScreen
        role={screen.role}
        onBack={() => go({ type: 'list', role: screen.role })}
      />
    )
  }

  // ——— SECTION TEST ———
  if (screen.type === 'sectest') {
    const sec = sections.find((x) => x.id === screen.sectionId)
    const test = SECTION_TESTS[screen.sectionId]
    if (sec && test)
      return (
        <SectionTestScreen
          key={sec.id}
          test={test}
          sectionNumber={sec.number}
          onBack={() => go({ type: 'list', role: screen.role })}
          onScore={(n) => saveTestScore(sec.id, n)}
        />
      )
  }

  // ——— SELF ———
  if (screen.type === 'self') {
    return (
      <SelfScreen
        role={screen.role}
        onBack={() => go({ type: 'list', role: screen.role })}
      />
    )
  }

  // ——— RANK ———
  if (screen.type === 'rank') {
    const top3 = leaderboardDemo.slice(0, 3)
    const rest = leaderboardDemo.slice(3)
    return (
      <div className="min-h-screen bg-[#f2f4ef]">
        <header className="border-b border-emerald-900/10 bg-white/80 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
            <button
              type="button"
              onClick={() => go({ type: 'list', role: screen.role })}
              className="flex items-center gap-2 text-sm font-bold text-emerald-800"
            >
              <Icon name="arrow" size={16} className="rotate-180" /> Артқа
            </button>
            <span className="text-xs font-semibold text-emerald-700">Осы апта көшбасшылары</span>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-8">
          <h1 className="font-display text-3xl font-bold text-[#0a2a1f]">Топ оқушылар</h1>
          <p className="mt-1 text-sm text-[#3d5348]">
            Ұпай · күнделікті «от» · бейдж. Нақты прогресс бойынша.
          </p>

          {/* Podium */}
          <div className="mt-8 grid grid-cols-3 items-end gap-3">
            {[top3[1], top3[0], top3[2]].map((row, idx) => {
              if (!row) return null
              const place = idx === 1 ? 1 : idx === 0 ? 2 : 3
              const h = place === 1 ? 'h-36' : place === 2 ? 'h-28' : 'h-24'
              const medal = place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉'
              return (
                <div key={row.name} className="text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white text-lg font-bold shadow ring-2 ring-emerald-100">
                    {row.avatar}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#0a2a1f]">{medal} {row.name.split(' ')[0]}</p>
                  <p className="text-[10px] text-slate-500">{row.score} ұпай</p>
                  <div className={`mx-auto mt-2 ${h} rounded-t-2xl bg-gradient-to-t from-[#155842] to-emerald-500`} />
                </div>
              )
            })}
          </div>

          <div className="mt-8 space-y-2">
            {rest.map((row, i) => (
              <div
                key={row.name}
                className={`flex items-center gap-3 rounded-xl border p-4 ${
                  row.isYou ? 'border-[#F5A623] bg-[#FFF8EB]' : 'border-emerald-900/10 bg-white'
                }`}
              >
                <span className="w-7 text-center text-sm font-bold text-emerald-800">{i + 4}</span>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-900">
                  {row.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#0a2a1f]">
                    {row.name} {row.isYou ? '· сен' : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {(row as { city?: string }).city || ''} · {row.score} ұпай
                    {(row as { badge?: string }).badge ? ` · ${(row as { badge?: string }).badge}` : ''}
                  </p>
                </div>
                <Flame days={row.streak} />
              </div>
            ))}
          </div>
        </main>
      </div>
    )
  }

  return null
}


function SettingsPanel({
  open,
  onClose,
  theme,
  fontScale,
  apiKey,
  user,
  onTheme,
  onFont,
  onApiKey,
  onAuth,
}: {
  open: boolean
  onClose: () => void
  theme: ThemeMode
  fontScale: FontScale
  apiKey: string
  user: AppUserView | null
  onTheme: (t: ThemeMode) => void
  onFont: (f: FontScale) => void
  onApiKey: (k: string) => void
  onAuth: () => void
}) {
  const [localKey, setLocalKey] = useState(apiKey)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setLocalKey(apiKey)
  }, [apiKey, open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="gl-modal max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-emerald-950">Баптау</h2>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100">
            <Icon name="close" size={18} />
          </button>
        </div>

        <section className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Режим</p>
          <div className="mt-2 flex gap-2">
            {(['light', 'dark'] as ThemeMode[]).map((m) => (
              <button
                key={m}
                onClick={() => onTheme(m)}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-bold ${
                  theme === m ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200'
                }`}
              >
                {m === 'light' ? 'Ақ' : 'Қара'}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Қаріп өлшемі</p>
          <div className="mt-2 flex gap-2">
            {([
              ['sm', 'Кіші'],
              ['md', 'Орта'],
              ['lg', 'Үлкен'],
            ] as [FontScale, string][]).map(([id, label]) => (
              <button
                key={id}
                onClick={() => onFont(id)}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-bold ${
                  fontScale === id ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-xl border border-emerald-900/10 bg-emerald-50/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Аккаунт</p>
          {user ? (
            <p className="mt-2 text-sm font-bold text-emerald-950">
              {user.name} {user.email ? `· ${user.email}` : ''}
            </p>
          ) : (
            <button
              onClick={onAuth}
              className="mt-2 flex items-center gap-2 text-sm font-bold text-emerald-800"
            >
              <Icon name="google" size={16} /> Google-мен кіру
            </button>
          )}
        </section>

        <section className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Gemini API кілті (ИИ тексеру)
          </p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            Кілт браузерде сақталады. Google AI Studio-дан алыңыз. Оқушы жауабын тексеру үшін қажет.
          </p>
          <input
            type="password"
            value={localKey}
            onChange={(e) => {
              setLocalKey(e.target.value)
              setSaved(false)
            }}
            placeholder="AIza..."
            className="mt-3 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
          />
          <button
            onClick={() => {
              setStoredApiKey(localKey.trim())
              onApiKey(localKey.trim())
              setSaved(true)
            }}
            className="mt-3 w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {saved ? 'Сақталды ✓' : 'Кілтті сақтау'}
          </button>
        </section>
      </div>
    </div>
  )
}

function TestScreen({ role, onBack }: { role: Role; onBack: () => void }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    testQuestions.map(() => null),
  )
  const [submitted, setSubmitted] = useState(false)
  const score = submitted
    ? answers.reduce<number>((a, v, i) => a + (v === testQuestions[i].answer ? 1 : 0), 0)
    : 0

  return (
    <div className="min-h-screen bg-[#f2f4ef]">
      <header className="border-b border-emerald-900/10">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4">
          <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-emerald-800">
            <Icon name="arrow" size={16} className="rotate-180" /> Артқа
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <h1 className="font-display text-2xl font-bold text-emerald-950">Қорытынды тест</h1>
        {testQuestions.map((q, qi) => (
          <div key={qi} className="rounded-xl border border-emerald-900/10 bg-white p-5">
            <p className="text-sm font-bold text-emerald-950">
              {qi + 1}. {q.question}
            </p>
            <div className="mt-3 space-y-2">
              {q.options.map((opt, oi) => {
                const sel = answers[qi] === oi
                const ok = submitted && oi === q.answer
                const bad = submitted && sel && oi !== q.answer
                return (
                  <button
                    key={oi}
                    disabled={submitted}
                    onClick={() =>
                      setAnswers((p) => p.map((v, i) => (i === qi ? oi : v)))
                    }
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm ${
                      ok
                        ? 'border-emerald-400 bg-emerald-50'
                        : bad
                          ? 'border-red-300 bg-red-50'
                          : sel
                            ? 'border-emerald-300 bg-emerald-50'
                            : 'border-slate-200'
                    }`}
                  >
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-100 text-[10px] font-bold">
                      {String.fromCharCode(65 + oi)}
                    </span>
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {!submitted ? (
          <button
            onClick={() => setSubmitted(true)}
            disabled={answers.some((a) => a === null)}
            className="primary-button w-full justify-center disabled:opacity-40"
          >
            Нәтижені көру
          </button>
        ) : (
          <div className="rounded-xl bg-emerald-800 p-6 text-center text-white">
            <p className="text-sm opacity-80">Нәтиже</p>
            <p className="mt-1 font-display text-4xl font-bold">
              {score}/{testQuestions.length}
            </p>
            <button
              onClick={() => {
                setAnswers(testQuestions.map(() => null))
                setSubmitted(false)
              }}
              className="mt-4 rounded-xl bg-white/20 px-4 py-2 text-sm font-bold"
            >
              Қайта тапсыру
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

function SectionTestScreen({
  test,
  sectionNumber,
  onBack,
  onScore,
}: {
  test: SectionTest
  sectionNumber: string
  onBack: () => void
  onScore: (n: number) => void
}) {
  const all = test.groups.flatMap((g) => g.questions)
  const total = all.length
  const [answers, setAnswers] = useState<(number | null)[]>(() => all.map(() => null))
  const [submitted, setSubmitted] = useState(false)
  const [openAnswer, setOpenAnswer] = useState('')
  const [review, setReview] = useState<TestReview | null>(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const answered = answers.filter((a) => a !== null).length
  const score = submitted ? answers.reduce<number>((a, v, i) => a + (v === all[i].answer ? 1 : 0), 0) : 0
  const openTask = `«${test.title}» бөлімінен ең маңызды ұғымды өз сөзіңмен түсіндіріп, бір өмірлік мысал келтір.`
  let counter = 0

  const runReview = async (finalAnswers: (number | null)[]) => {
    setReviewError('')
    setReview(null)
    setReviewLoading(true)
    try {
      const result = await reviewTestWithGemini({
        apiKey: getStoredApiKey(),
        sectionTitle: test.title,
        items: all.map((q, i) => ({
          n: i + 1,
          question: q.question,
          options: q.options,
          chosen: finalAnswers[i],
          correct: q.answer,
        })),
        openTask,
        openAnswer,
      })
      setReview(result)
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'ИИ талдауы орындалмады')
    } finally {
      setReviewLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f2f4ef]">
      <header className="sticky top-0 z-20 border-b border-emerald-900/10 bg-[#f2f4ef]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950">
            <Icon name="arrow" size={16} className="rotate-180" /> Артқа
          </button>
          <span className="font-display text-sm font-semibold tabular-nums text-emerald-900">
            {submitted ? `${score}/${total}` : `${answered}/${total}`}
          </span>
        </div>
        <div className="h-1 bg-emerald-100">
          <div className="h-full bg-emerald-700 transition-all duration-300" style={{ width: `${(answered / total) * 100}%` }} />
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-10 px-4 pb-24 pt-8 sm:pt-12">
        <div>
          <p className="text-sm font-semibold text-emerald-700">{test.title}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-emerald-950 sm:text-4xl">
            {sectionNumber}-бөлім тесті
          </h1>
        </div>
        {test.groups.map((g) => (
          <section key={g.heading} className="space-y-4">
            <h2 className="border-b border-emerald-900/20 pb-3 font-display text-lg font-semibold tracking-tight text-emerald-950">
              {g.heading}
            </h2>
            {g.questions.map((q) => {
              const qi = counter++
              const mistake = review?.mistakes.find((m) => m.n === qi + 1)
              return (
                <div key={qi} className="rounded-xl border border-emerald-900/15 bg-white p-5 sm:p-6">
                  <p className="measure text-[15px] font-semibold leading-7 text-emerald-950">
                    {qi + 1}. {q.question}
                  </p>
                  <div className="mt-4 space-y-2">
                    {q.options.map((opt, oi) => {
                      const sel = answers[qi] === oi
                      const ok = submitted && oi === q.answer
                      const bad = submitted && sel && oi !== q.answer
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((p) => p.map((v, i) => (i === qi ? oi : v)))}
                          className={`flex w-full items-start gap-3 rounded-md border px-3.5 py-3 text-left text-sm leading-6 transition ${
                            ok
                              ? 'border-emerald-600 bg-emerald-50'
                              : bad
                                ? 'border-red-300 bg-red-50'
                                : sel
                                  ? 'border-emerald-700 bg-emerald-50'
                                  : 'border-emerald-900/15 hover:border-emerald-700/60 hover:bg-emerald-50/50'
                          }`}
                        >
                          <span
                            className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12px] font-semibold ${
                              ok ? 'bg-emerald-700 text-white' : sel ? 'bg-emerald-900 text-white' : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {String.fromCharCode(65 + oi)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      )
                    })}
                  </div>
                  {mistake && (
                    <p className="mt-4 flex gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
                      <Icon name="spark" size={16} className="mt-1 shrink-0" />
                      <span>
                        <b className="font-semibold">ИИ түсіндірмесі: </b>
                        {mistake.why}
                      </span>
                    </p>
                  )}
                </div>
              )
            })}
          </section>
        ))}

        <section className="space-y-3">
          <h2 className="border-b border-emerald-900/20 pb-3 font-display text-lg font-semibold tracking-tight text-emerald-950">
            Ашық сұрақ (ИИ бағалайды)
          </h2>
          <div className="rounded-xl border border-emerald-900/15 bg-white p-5 sm:p-6">
            <p className="measure text-[15px] font-semibold leading-7 text-emerald-950">{openTask}</p>
            <textarea
              value={openAnswer}
              onChange={(e) => setOpenAnswer(e.target.value)}
              disabled={submitted}
              rows={4}
              placeholder="Жауабыңды осында жаз (міндетті емес, бірақ ИИ бағалап, пікір береді)"
              className="auth-input mt-4 resize-y"
            />
          </div>
        </section>

        {!submitted ? (
          <button
            type="button"
            onClick={() => {
              setSubmitted(true)
              onScore(answers.reduce<number>((a, v, i) => a + (v === all[i].answer ? 1 : 0), 0))
              void runReview(answers)
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            disabled={answers.some((a) => a === null)}
            className="primary-button w-full justify-center disabled:opacity-40"
          >
            Тексеру: нәтиже + ИИ талдауы
          </button>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl bg-emerald-900 p-8 text-center text-white">
              <p className="text-sm text-emerald-200">Нәтиже</p>
              <p className="mt-1 font-display text-5xl font-semibold tabular-nums">
                {score}/{total}
              </p>
              <button
                type="button"
                onClick={() => {
                  setAnswers(all.map(() => null))
                  setSubmitted(false)
                  setReview(null)
                  setReviewError('')
                  setOpenAnswer('')
                  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="mt-5 rounded-md bg-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/25"
              >
                Қайта тапсыру
              </button>
            </div>

            <div className="rounded-xl border border-emerald-900/15 bg-white p-6">
              <p className="flex items-center gap-2 font-display text-lg font-semibold text-emerald-950">
                <Icon name="spark" size={18} /> ИИ талдауы
              </p>
              {reviewLoading && <p className="mt-3 text-sm text-emerald-800">ИИ жауаптарыңды тексеріп жатыр…</p>}
              {reviewError && (
                <div className="mt-3 text-sm text-red-700">
                  <p>{reviewError}</p>
                  <button
                    type="button"
                    onClick={() => void runReview(answers)}
                    className="mt-3 rounded-md border border-emerald-900/25 bg-white px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-50"
                  >
                    Қайталау
                  </button>
                </div>
              )}
              {review && (
                <div className="mt-3 space-y-4 text-sm leading-6 text-[#3d5348]">
                  <p>{review.summary}</p>
                  {review.open && (
                    <div className="rounded-xl bg-emerald-50 px-4 py-3">
                      <p className="font-semibold text-emerald-900">Ашық сұрақ: {review.open.score}/10</p>
                      <p className="mt-1">{review.open.feedback}</p>
                    </div>
                  )}
                  {review.mistakes.length > 0 && (
                    <p className="text-emerald-900">Қате жауап берілген сұрақтардың түсіндірмесі жоғарыда, әр сұрақтың астында.</p>
                  )}
                  {review.advice.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5">
                      {review.advice.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function SelfScreen({ role, onBack }: { role: Role; onBack: () => void }) {
  const [scores, setScores] = useState<Record<string, number>>({})
  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  const max = selfAssessmentRubric.length * 4
  const pct = max ? Math.round((total / max) * 100) : 0

  return (
    <div className="min-h-screen bg-[#f2f4ef]">
      <header className="border-b border-emerald-900/10">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4">
          <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-emerald-800">
            <Icon name="arrow" size={16} className="rotate-180" /> Артқа
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <h1 className="font-display text-2xl font-bold text-emerald-950">Өзін-өзі бағалау</h1>
        {selfAssessmentRubric.map((r) => (
          <div key={r.id} className="rounded-xl border border-emerald-900/10 bg-white p-5">
            <h3 className="font-display text-lg font-bold">{r.title}</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {r.levels.map((lv) => (
                <button
                  key={lv.score}
                  onClick={() => setScores((s) => ({ ...s, [r.id]: lv.score }))}
                  className={`rounded-xl border p-3 text-left text-xs ${
                    scores[r.id] === lv.score
                      ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-100'
                      : 'border-slate-100'
                  }`}
                >
                  <span className="font-semibold text-emerald-700">
                    {lv.score} · {lv.label}
                  </span>
                  <p className="mt-1 text-slate-500">{lv.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ))}
        {Object.keys(scores).length === selfAssessmentRubric.length && (
          <div className="rounded-xl bg-emerald-800 p-6 text-white">
            <p className="text-sm opacity-80">Жалпы</p>
            <p className="font-display text-3xl font-bold">
              {total}/{max} · {pct}%
            </p>
          </div>
        )}
      </main>
    </div>
  )
}


function Label({ children, tone = 'emerald' }: { children: React.ReactNode; tone?: 'emerald' | 'indigo' }) {
  return (
    <p className={`text-[13px] font-semibold ${tone === 'indigo' ? 'text-indigo-700' : 'text-emerald-700'}`}>
      {children}
    </p>
  )
}

function lessonImages(l: Lesson): string[] {
  if (l.explainImages?.length) return l.explainImages
  return l.images?.length ? l.images : l.imageUrl ? [l.imageUrl] : []
}

function LessonMedia({ lesson, big = false, compact = false }: { lesson: Lesson; big?: boolean; compact?: boolean }) {
  const imgs = lessonImages(lesson)
  if (!imgs.length && !lesson.videoUrl) return null
  return (
    <div className={`${compact ? '' : 'mt-6 '}space-y-4`}>
      {imgs.length > 0 && (
        <div className={`grid gap-4 ${imgs.length > 1 && !compact ? 'sm:grid-cols-2' : ''}`}>
          {imgs.map((src) => (
            <img
              key={src}
              src={src}
              alt=""
              className={`w-full rounded-xl border border-emerald-900/10 bg-white object-contain ${big ? 'max-h-[60vh]' : 'max-h-72'}`}
            />
          ))}
        </div>
      )}
      {lesson.videoUrl && /\.(mp4|webm|mov)(\?|$)/i.test(lesson.videoUrl) ? (
        <video
          src={lesson.videoUrl}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full rounded-xl border border-emerald-900/10 bg-black"
        />
      ) : lesson.videoUrl ? (
        <div className="aspect-video overflow-hidden rounded-xl border border-emerald-900/10">
          <iframe
            src={lesson.videoUrl}
            title="Видео"
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : null}
    </div>
  )
}

type Block = { label: string; node: React.ReactNode; skipInDeck?: boolean }

function chunkText(content?: string, size?: number): string[] {
  const paras = (content ?? '').split(/\n\n+/).filter(Boolean)
  const total = paras.reduce((n, p) => n + p.length, 0)
  const out: string[] = []
  if (size) {
    // Түсіндірме беттерге барынша сыяды: ~size таңбаға дейін бір бетке жинаймыз.
    // Тақырып жолы келесі абзацтан бөлек қалмайды, кесте мен тізім бөлінбейді.
    const isHeading = (p: string) => /^\*\*[^*\n]+\*\*$/.test(p.trim())
    const units: string[] = []
    for (let k = 0; k < paras.length; k++) {
      if (isHeading(paras[k]) && k + 1 < paras.length) {
        units.push(`${paras[k]}\n${paras[k + 1]}`)
        k++
      } else units.push(paras[k])
    }
    let cur = ''
    for (const u of units) {
      if (cur && cur.length + u.length > size) {
        out.push(cur)
        cur = u
      } else cur = cur ? `${cur}\n\n${u}` : u
    }
    if (cur) out.push(cur)
    return out
  }
  if (total > 1800) {
    // Ұзын түсіндірме — слайдтарға ~550 таңбадан бөлеміз
    let cur = ''
    for (const p of paras) {
      if (cur && cur.length + p.length > 550) {
        out.push(cur)
        cur = p
      } else cur = cur ? `${cur}\n\n${p}` : p
    }
    if (cur) out.push(cur)
    return out
  }
  const step = Math.max(1, Math.ceil(paras.length / 3))
  for (let k = 0; k < paras.length; k += step) out.push(paras.slice(k, k + step).join('\n\n'))
  return out
}

/** Мәтін + «| а | б |» түріндегі кестелер. */
function RichBody({ text }: { text: string }) {
  const lines = text.split('\n')
  const segs: { table: boolean; lines: string[] }[] = []
  for (const l of lines) {
    const isRow = l.trim().startsWith('|')
    const last = segs[segs.length - 1]
    if (last && last.table === isRow) last.lines.push(l)
    else segs.push({ table: isRow, lines: [l] })
  }
  return (
    <>
      {segs.map((sg, i) => {
        if (!sg.table) return <Rich key={i} text={sg.lines.join('\n')} />
        const rows = sg.lines
          .map((l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()))
          .filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)))
        const [head, ...body] = rows
        return <SimpleTable key={i} table={{ headers: head, rows: body }} />
      })}
    </>
  )
}

function LessonQuiz({ quiz }: { quiz: NonNullable<Lesson['quiz']> }) {
  const [sel, setSel] = useState<number[]>([])
  const [sent, setSent] = useState(false)
  const score = quiz.filter((q, i) => sel[i] === q.answer).length
  return (
    <div className="mt-4 space-y-6">
      {quiz.map((q, i) => (
        <div key={q.question}>
          <p className="text-base font-bold leading-7 text-[#0a2a1f]">{i + 1}. {q.question}</p>
          <div className="mt-2 space-y-2">
            {q.options.map((o, j) => {
              const picked = sel[i] === j
              const tone = sent
                ? j === q.answer ? 'border-emerald-500 bg-emerald-50' : picked ? 'border-red-300 bg-red-50' : 'border-emerald-900/10 bg-white'
                : picked ? 'border-emerald-500 bg-emerald-50' : 'border-emerald-900/10 bg-white hover:bg-emerald-50/50'
              return (
                <button key={o} type="button" disabled={sent} onClick={() => setSel((v) => { const n = [...v]; n[i] = j; return n })} className={`block w-full rounded-xl border px-4 py-2.5 text-left text-sm text-slate-700 ${tone}`}>
                  {o}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {!sent ? (
        <button type="button" disabled={sel.filter((v) => v !== undefined).length < quiz.length} onClick={() => setSent(true)} className="rounded-xl bg-[#155842] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
          Тестті тексеру
        </button>
      ) : (
        <p className="text-lg font-bold text-emerald-900">Нәтиже: {score} / {quiz.length}</p>
      )}
    </div>
  )
}

function LessonDeck({ lesson, isTeacher, pages, noCover, onClose }: { lesson: Lesson; isTeacher: boolean; pages: Block[]; noCover?: boolean; onClose: () => void }) {
  const [i, setI] = useState(0)
  const all: Block[] = [
    ...(noCover ? [] : [{
      label: 'Тақырып',
      node: (
        <div>
          <Label>{lesson.sectionTitle} · Сабақ {lesson.number} · {lesson.duration}</Label>
          <h1 className="mt-3 font-display text-4xl font-bold text-[#0a2a1f] sm:text-5xl">{lesson.title}</h1>
          <div className="mt-8 rounded-xl bg-emerald-50 p-6">
            <Label>Сабақ мақсаты</Label>
            <p className="mt-3 text-xl leading-9 text-slate-800">{lesson.goal}</p>
          </div>
          {!isTeacher && lesson.question && (
            <p className="mt-6 text-2xl font-bold leading-snug text-[#0a2a1f]">{lesson.question}</p>
          )}
        </div>
      ),
    }]),
    ...pages.filter((b) => !b.skipInDeck),
  ]
  const last = all.length - 1
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowRight') setI((v) => Math.min(last, v + 1))
      else if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1))
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [last, onClose])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#f2f4ef]">
      <div className="flex items-center justify-between border-b border-emerald-900/10 px-4 py-3">
        <p className="truncate text-sm font-semibold text-emerald-800">{lesson.title}</p>
        <button type="button" onClick={onClose} className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-sm font-bold text-emerald-900">✕ Жабу</button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-10">
        <div className="mx-auto max-w-5xl [&_.text-sm]:!text-base sm:[&_.text-sm]:!text-lg">{all[i].node}</div>
      </div>
      <div className="flex items-center justify-between border-t border-emerald-900/10 px-4 py-3">
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="rounded-xl border border-emerald-200 bg-white px-5 py-2.5 text-sm font-bold text-emerald-900 disabled:opacity-40">← Алдыңғы</button>
        <p className="text-xs font-bold text-[#3d5348]">{all[i].label} · {i + 1} / {all.length}</p>
        <button type="button" disabled={i === last} onClick={() => setI(i + 1)} className="rounded-xl bg-[#155842] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">Келесі →</button>
      </div>
    </div>
  )
}


// ——— Жұмыс парағы көмекшілері ———

function itemsOf(t: LessonTask): string[] {
  return t.items?.length ? t.items : ['']
}

/** Тапсырмалар құрылымдалған болса — соны, әйтпесе жұмыс парағы мәтінінен «N-тапсырма» бойынша бөледі. */
function lessonTasks(l: Lesson): LessonTask[] {
  if (l.tasks?.length) return l.tasks
  const ws = (l.worksheet ?? '').trim()
  if (ws) {
    const found = ws
      .split(/\n(?=\s*\d+-тапсырма)/)
      .map((x) => x.trim())
      .filter((x) => /^\d+-тапсырма/.test(x))
    if (found.length)
      return found.map((x) => {
        const [first, ...rest] = x.split('\n')
        return { title: first.replace(/^\d+-тапсырма\.?\s*/, '').trim() || 'Тапсырма', context: rest.join('\n').trim() }
      })
    return [{ title: l.worksheetTitle ?? 'Жұмыс парағы', context: ws }]
  }
  const body = [l.situation, l.caseTask].filter(Boolean).join('\n\n')
  return [{ title: 'Орында · жаз', context: body }]
}

/** **қалың** белгісін <strong> етіп көрсетеді. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*\n]*\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={i} className="font-semibold text-[#0a2a1f]">
            {part.slice(2, -2)}
          </strong>
        ) : part.length > 2 && part.startsWith('*') && part.endsWith('*') ? (
          <em key={i}>{part.slice(1, -1)}</em>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

function SimpleTable({ table }: { table: { headers: string[]; rows: string[][] } }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-emerald-900/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-emerald-50 text-xs font-semibold uppercase tracking-wider text-emerald-800">
          <tr>
            {table.headers.map((h) => (
              <th key={h} className="px-4 py-2.5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-emerald-100 bg-white">
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} className="px-4 py-2.5 leading-6 text-slate-700">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TaskPage({
  index,
  task,
  worksheetTitle,
  worksheetGoal,
  printUrl,
  single,
  getAns,
  setAns,
}: {
  index: number
  task: LessonTask
  worksheetTitle?: string
  worksheetGoal?: string
  printUrl?: string
  single: boolean
  getAns: (t: number, i: number) => string
  setAns: (t: number, i: number, v: string) => void
}) {
  const hasItems = !!task.items?.length
  const title = task.title.replace(/^\s*\d+-тапсырма\.?\s*/i, '')
  const field = 'w-full rounded-xl border border-emerald-900/10 bg-emerald-50/30 px-4 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100'
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>{worksheetTitle ? `Жұмыс парағы · ${worksheetTitle}` : 'Жұмыс парағы'}</Label>
        {printUrl && (
          <a href={printUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-700 hover:underline">
            Баспаға арналған нұсқа ↗
          </a>
        )}
      </div>
      {worksheetGoal && (
        <p className="mt-4 rounded-xl border border-emerald-900/10 bg-emerald-50 px-4 py-3 text-sm leading-7 text-slate-700">
          <span className="font-semibold text-emerald-800">Сабақ мақсаты: </span>
          {worksheetGoal}
        </p>
      )}
      <h2 className="mt-4 font-display text-2xl font-bold text-[#0a2a1f]">{single ? title : `${index + 1}-тапсырма. ${title}`}</h2>

      {task.terms && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold text-[#0a2a1f]">Терминдер:</span>
          {task.terms.map((term) => (
            <span key={term} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
              {term}
            </span>
          ))}
        </p>
      )}
      {task.instruction && (
        <p className="mt-3 text-base leading-8 text-slate-700">
          <Rich text={task.instruction} />
        </p>
      )}
      {task.context && (
        <div className="mt-3 whitespace-pre-line text-base leading-8 text-slate-700">
          <Rich text={task.context} />
        </div>
      )}
      {task.table && <SimpleTable table={task.table} />}

      {hasItems ? (
        <ol className="mt-6 space-y-5">
          {itemsOf(task).map((q, i) => (
            <li key={i}>
              <p className="text-sm font-semibold leading-7 text-[#0a2a1f]">
                <span className="mr-1.5 font-semibold text-emerald-700">{i + 1}.</span>
                <Rich text={q} />
              </p>
              {task.short ? (
                <input
                  type="text"
                  value={getAns(index, i)}
                  onChange={(e) => setAns(index, i, e.target.value)}
                  className={`mt-2 ${field}`}
                  placeholder="Жауабың..."
                />
              ) : (
                <textarea
                  value={getAns(index, i)}
                  onChange={(e) => setAns(index, i, e.target.value)}
                  rows={3}
                  className={`mt-2 resize-none ${field}`}
                  placeholder="Жауабыңды осында жаз..."
                />
              )}
            </li>
          ))}
        </ol>
      ) : (
        <textarea
          value={getAns(index, 0)}
          onChange={(e) => setAns(index, 0, e.target.value)}
          rows={8}
          className={`mt-6 resize-none ${field}`}
          placeholder="Жауабыңды осында жаз..."
        />
      )}

      {(task.rubric || task.points) && (
        <p className="mt-6 text-xs font-bold leading-6 text-emerald-800">
          Бағалау: {task.rubric}
          {task.points ? ` · ${task.points} ұпай` : ''}
        </p>
      )}
    </div>
  )
}


// ——— 6 беттік форматтың бір беті ———

/** Оқушының 4–6 беттегі жауаптарын жинап, тапсырма мәтінін құрады (ИИ тексеруге). */
function collectStudentWork(lesson: Lesson, pages: LessonPage[], keyBase: string, answers: Record<string, string>) {
  const clean = (t: string) => t.replace(/\*\*/g, '').replace(/\*/g, '')
  const taskParts: string[] = []
  const ansParts: string[] = []
  let filled = 0
  pages.forEach((pg, k) => {
    if (k < 2) return // тақырып пен еске түсіру бетін өткіземіз
    pg.sections.forEach((sec, si) => {
      if (sec.heading) taskParts.push(`## ${sec.heading}`)
      if (sec.text) taskParts.push(clean(sec.text))
      if (sec.frame) taskParts.push(`Үлгі: ${clean(sec.frame)}`)
      if (sec.table) {
        taskParts.push(sec.table.headers.join(' | '))
        sec.table.rows.forEach((r) => taskParts.push(r.map(clean).join(' | ')))
      }
      if (sec.note) taskParts.push(clean(sec.note))
      sec.inputs?.forEach((label, ii) => {
        const v = (answers[`${keyBase}:p${k}:${si}:${ii}`] ?? '').trim()
        taskParts.push(`Сұрақ/тапсырма: ${clean(label)}`)
        ansParts.push(`${clean(label)}\n→ ${v || '(жауап жоқ)'}`)
        if (v) filled++
      })
      if (sec.grid) {
        for (let r = 1; r <= sec.grid.rows; r++) {
          const cells: string[] = []
          for (let c = 0; c <= sec.grid.cols; c++) cells.push((answers[`${keyBase}:p${k}:${si}:g${r}c${c}`] ?? '').trim())
          if (cells.some(Boolean)) {
            ansParts.push(`Кесте, ${r}-қатар: ${cells.join(' | ')}`)
            filled++
          }
        }
      }
      if (sec.fillTable) {
        for (let r = 0; r < sec.fillTable.rows; r++) {
          const cells: string[] = []
          const nCols = sec.fillTable.headers.length - (sec.fillTable.rowLabels ? 1 : 0)
          for (let c = 0; c < nCols; c++) cells.push((answers[`${keyBase}:p${k}:${si}:r${r}c${c}`] ?? '').trim())
          if (cells.some(Boolean)) {
            ansParts.push(`Толтырылатын кесте, ${sec.fillTable.rowLabels?.[r] ?? r + 1}: ${cells.join(' | ')}`)
            filled++
          }
        }
      }
    })
  })
  const task = [`Сабақтың мақсаты: ${lesson.goal}`, `Проблемалық сұрақ: ${lesson.question}`, ...taskParts].join('\n')
  return { task, answerText: ansParts.join('\n\n'), filled }
}

function AiCheckCard({
  lesson,
  pages,
  keyBase,
  answers,
  apiKey,
  onApiKey,
}: {
  lesson: Lesson
  pages: LessonPage[]
  keyBase: string
  answers: Record<string, string>
  apiKey: string
  onApiKey: (k: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [keyInput, setKeyInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AiCheckResult | null>(null)
  const [serverAi, setServerAi] = useState(false)
  useEffect(() => {
    serverAiAvailable().then(setServerAi)
  }, [])
  const hasKey = !!(apiKey || getStoredApiKey()) || serverAi
  const { task, answerText, filled } = collectStudentWork(lesson, pages, keyBase, answers)

  const run = async () => {
    setError('')
    setResult(null)
    setLoading(true)
    try {
      setResult(
        await checkWithGemini({
          apiKey: getStoredApiKey() || apiKey,
          lessonTitle: lesson.title,
          task,
          studentAnswer: answerText,
          extra: 'Жауаптарды тапсырмадағы кестелік деректермен салыстырып тексер: есептеулер мен қорытынды деректерге сәйкес пе? Қате болса, дұрыс жауапты тікелей айтпай, қай жерді қайта қарау керегін көрсет.',
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Қате')
    } finally {
      setLoading(false)
    }
  }

  const saveKey = () => {
    const k = keyInput.trim()
    if (!k) return
    setStoredApiKey(k)
    onApiKey(k)
    setKeyInput('')
    setEditing(false)
  }

  return (
    <section className="mt-10 rounded-xl border border-emerald-900/15 bg-white p-5 sm:p-6">
      <Label>ИИ-мен тексеру</Label>
      <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-[#0a2a1f]">Жауаптарыңды ИИ-ге тексерт</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        4–6 беттегі жауаптарыңды жазып болған соң, ИИ оларды деректермен салыстырып, 0–10 баға мен кеңес береді.
      </p>

      {(!hasKey || editing) ? (
        <div className="mt-4 rounded-lg bg-[#f2f4ef] p-4">
          <label className="text-sm font-bold text-[#0a2a1f]" htmlFor="ai-key">Gemini API кілті</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="ai-key"
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveKey()}
              placeholder="AIza..."
              autoComplete="off"
              className="min-w-0 flex-1 rounded-md border border-emerald-900/25 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-200"
            />
            <button type="button" onClick={saveKey} disabled={!keyInput.trim()} className="rounded-md bg-[#155842] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
              Кілтті сақтау
            </button>
            {editing && (
              <button type="button" onClick={() => { setEditing(false); setKeyInput('') }} className="rounded-md border border-emerald-900/25 bg-white px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-50">
                Бас тарту
              </button>
            )}
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Кілт тек осы браузерде сақталады. Тегін кілтті{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline">Google AI Studio</a>
            {' '}сайтынан алуға болады.
          </p>
        </div>
      ) : (
        <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="font-semibold text-emerald-800">✓ API кілті сақталған</span>
          <button type="button" onClick={() => setEditing(true)} className="text-xs font-bold text-emerald-700 hover:underline">Өзгерту</button>
        </p>
      )}

      <button
        type="button"
        disabled={loading || !hasKey || filled === 0}
        onClick={run}
        className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#155842] px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        <Icon name="spark" size={14} />
        {loading ? 'Тексерілуде...' : 'ИИ-мен тексеру'}
      </button>
      {hasKey && filled === 0 && <p className="mt-2 text-xs text-slate-500">Алдымен 4–6 беттегі жауап жолдарын толтыр.</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {result && (
        <div className="mt-4 space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="font-display text-2xl font-bold text-emerald-900">{Math.round(result.score / 10)} / 10</p>
          <p className="text-sm leading-6 text-slate-700">{result.feedback.replace(/```json/gi, '').replace(/```/g, '').trim()}</p>
          {result.strengths.length > 0 && (
            <div>
              <p className="text-xs font-bold text-emerald-800">Жақсы шықты</p>
              <ul className="mt-1 list-inside list-disc text-sm leading-6 text-slate-700">{result.strengths.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {result.improvements.length > 0 && (
            <div>
              <p className="text-xs font-bold text-emerald-800">Қайта қара</p>
              <ul className="mt-1 list-inside list-disc text-sm leading-6 text-slate-700">{result.improvements.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function PageView({
  page,
  lesson,
  keyBase,
  answers,
  onAnswer,
}: {
  page: LessonPage
  lesson: Lesson
  keyBase: string
  answers: Record<string, string>
  onAnswer: (key: string, value: string) => void
}) {
  const textCls = page.compact ? 'text-[15px] leading-7' : 'text-base leading-8'
  const area = 'mt-2 w-full resize-y rounded-md border border-emerald-900/25 bg-[#fbfcfa] px-3 py-2 text-sm leading-6 text-slate-800 outline-none focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-200'
  return (
    <div className="space-y-6">
      {page.sections.map((sec, si) => (
        <div key={si}>
          {sec.heading && <Label>{sec.heading}</Label>}
          {sec.text && sec.big && <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-[#0a2a1f] sm:text-4xl">{sec.text}</h2>}
          {sec.text && !sec.big && sec.callout && (
            <div className="mt-3 rounded-lg border-l-4 border-emerald-700 bg-emerald-50 p-6">
              <p className="font-display text-xl font-medium leading-8 tracking-tight text-[#0a2a1f]">{sec.text}</p>
            </div>
          )}
          {sec.text && !sec.big && !sec.callout && (
            <div className={`measure mt-3 whitespace-pre-line text-[#1d3329] ${textCls}`}>
              <RichBody text={sec.text} />
            </div>
          )}
          {sec.frame && <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm italic leading-7 text-slate-600">{sec.frame}</p>}
          {sec.table && <SimpleTable table={sec.table} />}
          {sec.note && (
            <p className="measure mt-4 whitespace-pre-line text-base leading-8 text-[#1d3329]">
              <Rich text={sec.note} />
            </p>
          )}
          {sec.image && <img src={sec.image} alt={sec.alt ?? ''} className="w-full rounded-xl border border-emerald-900/10 bg-white object-contain" />}
          {sec.video && lesson.videoUrl && <LessonMedia lesson={{ ...lesson, explainImages: [], images: [], imageUrl: undefined }} compact />}
          {sec.grid && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-emerald-900/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-emerald-50">
                  <tr>
                    <th className="px-3 py-2.5 text-[13px] font-semibold text-emerald-900">{sec.grid.corner}</th>
                    {Array.from({ length: sec.grid.cols }).map((_, c) => (
                      <th key={c} className="p-2">
                        <input
                          className={area.replace('mt-2 ', '')}
                          value={answers[`${keyBase}:${si}:g0c${c}`] ?? ''}
                          onChange={(e) => onAnswer(`${keyBase}:${si}:g0c${c}`, e.target.value)}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10 bg-white">
                  {Array.from({ length: sec.grid.rows }).map((_, r) => (
                    <tr key={r}>
                      <th className="bg-emerald-50 p-2">
                        <input
                          className={area.replace('mt-2 ', '')}
                          value={answers[`${keyBase}:${si}:g${r + 1}c0`] ?? ''}
                          onChange={(e) => onAnswer(`${keyBase}:${si}:g${r + 1}c0`, e.target.value)}
                        />
                      </th>
                      {Array.from({ length: sec.grid!.cols }).map((_, c) => (
                        <td key={c} className="p-2 align-top">
                          <textarea
                            rows={2}
                            className={area.replace('mt-2 ', '')}
                            value={answers[`${keyBase}:${si}:g${r + 1}c${c + 1}`] ?? ''}
                            onChange={(e) => onAnswer(`${keyBase}:${si}:g${r + 1}c${c + 1}`, e.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {sec.inputs?.map((label, ii) => (
            <div key={ii} className="mt-4">
              <p className="text-sm font-bold leading-6 text-[#0a2a1f]"><Rich text={label} /></p>
              <textarea
                rows={sec.inputRows ?? 2}
                className={area}
                value={answers[`${keyBase}:${si}:${ii}`] ?? ''}
                onChange={(e) => onAnswer(`${keyBase}:${si}:${ii}`, e.target.value)}
              />
            </div>
          ))}
          {sec.fillTable && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-emerald-900/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-emerald-50 text-[13px] font-semibold text-emerald-900">
                  <tr>
                    {sec.fillTable.headers.map((h) => (
                      <th key={h} className="px-4 py-2.5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10 bg-white">
                  {Array.from({ length: sec.fillTable.rows }).map((_, r) => (
                    <tr key={r}>
                      {sec.fillTable!.rowLabels && (
                        <th className="bg-emerald-50 px-3 py-2 align-top text-sm font-bold leading-6 text-[#0a2a1f]">{sec.fillTable!.rowLabels[r]}</th>
                      )}
                      {sec.fillTable!.headers.slice(sec.fillTable!.rowLabels ? 1 : 0).map((_h, c) => (
                        <td key={c} className="p-2 align-top">
                          <textarea
                            rows={3}
                            className={area.replace('mt-2 ', '')}
                            value={answers[`${keyBase}:${si}:r${r}c${c}`] ?? ''}
                            onChange={(e) => onAnswer(`${keyBase}:${si}:r${r}c${c}`, e.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
