'use client'

import type { AppUserView } from '@/lib/app-auth'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { AuthDialog } from './auth-dialog'
import { Icon } from './edu-icons'
import { DnaMark, HexCluster, LogoMark } from './glass-parts'
import { Karyogram } from './karyo'

export function LandingClient() {
  const [authOpen, setAuthOpen] = useState(false)
  const [user, setUser] = useState<AppUserView | null>(null)

  useEffect(() => {
    fetch('/api/app-session')
      .then((response) => response.json())
      .then((data) => setUser(data.user ?? null))
      .catch(() => undefined)
  }, [])

  const authenticated = useCallback((nextUser: AppUserView) => {
    setUser(nextUser)
    setAuthOpen(false)
  }, [])

  return (
    <main className="landing-font gl-first overflow-x-clip">
      <span className="gl-deco gl-deco-tl" aria-hidden="true" />
      {/* ───── Жүзетін шыны навигация ───── */}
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
          <a href="#about">Платформа туралы</a>
          <a href="#program">Бағдарлама</a>
          <a href="#roles">Кімге арналған?</a>
          <a href="#contact">Байланыс</a>
        </nav>
        <div className="gl-nav-tools">
          {user ? (
            <Link href="/platform" className="gl-user">
              <i>{user.name.charAt(0)}</i>
              <span className="hidden sm:inline">{user.name}</span>
            </Link>
          ) : (
            <button onClick={() => setAuthOpen(true)} className="gl-pill-btn">
              <Icon name="arrow" size={18} />
              Кіру
            </button>
          )}
        </div>
      </header>

      {/* ───── Hero ───── */}
      <section className="gl-hero gl-hero-first">
        <span className="gl-deco gl-deco-br" aria-hidden="true" />
        <HexCluster className="gl-hex-tr" variant="a" />
        <HexCluster className="gl-hex-bl" variant="b" />
        <div className="gl-wrap">
          <p className="gl-badge">
            <LogoMark size={26} /> BioQuest
          </p>
          <h1 className="gl-h1">Биотехнология және генетика негіздерін мәселеге бейімдеп оқыту</h1>

          <div className="gl-dna-rule" aria-hidden="true">
            <i />
            <DnaMark />
            <i />
          </div>

          <p className="gl-lead">Мұғалімдер мен оқушыларға арналған біртұтас цифрлық жүйе</p>

          <div className="gl-cta">
            <Link href="/platform" className="gl-btn-primary">
              Тегін бастау <Icon name="arrow" size={20} />
            </Link>
            <button onClick={() => setAuthOpen(true)} className="gl-btn-ghost">
              <Icon name="mail" size={22} className="text-emerald-800" />
              Gmail-мен тіркелу
            </button>
          </div>
          <p className="gl-free">
            <Icon name="check" size={20} /> Тегін қолжетімділік
          </p>

          <div className="gl-facts">
            <p>
              ИИ бағалау <b>0–10 балл</b>
            </p>
            <p>
              Бағдарлама <b>5 бөлім · 34 сабақ</b>
            </p>
          </div>
        </div>
      </section>

      {/* ───── Платформа туралы ───── */}
      <section id="about" className="gl-section">
        <div className="gl-wrap">
          <p className="gl-kicker">Платформа туралы</p>
          <h2 className="gl-h2 max-w-3xl">
            BioQuest – биотехнология және генетика негіздерін оқытуға арналған білім беру платформасы
          </h2>
          <p className="measure mt-8 text-lg font-medium leading-9 text-emerald-950">
            BioQuest – биотехнология және генетика негіздерін проблемалық оқыту әдісі арқылы меңгертуге бағытталған заманауи цифрлық білім беру платформасы.
          </p>
          <div className="gl-grid-gap gl-cols-2 mt-12">
            {[
              ['Платформа', 'Платформа оқушылар мен мұғалімдерге арналған. Оның басты ерекшелігі – теориялық білімді дайын күйінде ұсынумен шектелмей, оқушыларды нақты өмірлік жағдаяттар мен ғылыми мәселелерді талдауға, зерттеуге және олардың шешімін табуға бағыттауы.'],
              ['Оқушыларға', 'Оқушылар үшін платформа генетика мен биотехнологияның күрделі ұғымдарын түсінікті түрде меңгеруге, проблемалық тапсырмаларды орындауға, ғылыми болжам жасауға, логикалық және сыни ойлау дағдыларын дамытуға мүмкіндік береді.'],
              ['Мұғалімдерге', 'Мұғалімдер үшін платформа сабақ барысында проблемалық жағдаяттарды қолдануға, оқушылардың зерттеушілік қабілеттерін дамытуға, оқу материалдарын тиімді ұйымдастыруға және білімді тәжірибемен байланыстыруға көмектеседі.'],
              ['Мақсаты', 'Платформаның негізгі мақсаты – оқушылардың биотехнология және генетика саласындағы ғылыми сауаттылығын арттыру, проблемаларды өздігінен талдау және дәлелді шешім қабылдау дағдыларын қалыптастыру.'],
            ].map(([tag, copy]) => (
              <article key={tag} className="gl-panel p-7 sm:p-9">
                <p className="role-tag text-emerald-700">{tag}</p>
                <p className="gl-copy mt-3 text-[15px]">{copy}</p>
              </article>
            ))}
          </div>
          <blockquote className="gl-panel-dark mt-10 p-8 font-display text-2xl font-medium leading-snug tracking-[-0.02em] sm:p-12 sm:text-[2rem]">
            BioQuest – дайын жауапты жаттау емес, мәселені зерттеу арқылы білім алу!
          </blockquote>
        </div>
      </section>

      {/* ───── Бағдарлама ───── */}
      <section id="program" className="gl-section">
        <div className="gl-wrap">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="gl-kicker">Оқу бағдарламасы</p>
              <h2 className="gl-h2">5 бөлім. 34 сабақ.</h2>
            </div>
            <Link href="/platform" className="gl-link text-sm">
              Барлық сабақты ашу <Icon name="arrow" size={18} />
            </Link>
          </div>
          <div className="gl-panel mt-10 px-5 py-7 sm:px-10">
            <Karyogram completed={[]} />
          </div>
          <div className="gl-grid-gap gl-cols-3 mt-5">
            {[
              ['01', 'Генетика негіздері', 'Мендель заңдары, генотип және фенотип', '4 сабақ'],
              ['02', 'Молекулалық генетика', 'ДНҚ, репликация және ген экспрессиясы', '2 сабақ'],
              ['03', 'Биотехнология', 'Гендік инженерия, клондау, CRISPR', '2 сабақ'],
            ].map(([number, title, copy, count]) => (
              <article key={title} className="gl-panel p-7 sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-semibold tabular-nums text-emerald-700">{number}</span>
                  <span className="gl-tag">{count}</span>
                </div>
                <h3 className="mt-10 font-display text-xl font-semibold tracking-tight text-emerald-950">{title}</h3>
                <p className="gl-copy mt-3 text-[15px]">{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ───── Кімге арналған ───── */}
      <section id="roles" className="gl-section">
        <div className="gl-wrap gl-grid-gap gl-cols-2">
          <article className="gl-panel-dark p-8 sm:p-12">
            <span className="grid h-12 w-12 place-items-center rounded-md bg-white/10">
              <Icon name="user" size={24} />
            </span>
            <h2 className="mt-10 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Өз бетімен үйренемін</h2>
            <p className="mt-4 max-w-lg text-[15px] leading-7 text-emerald-100/85">
              Түсіндірмені оқы, иллюстрацияны қара, тапсырманы орында және өз біліміңді бағала. Әр
              сабақ өз қарқыныңмен өтуге ыңғайлы. Күнделікті кіріп, «от» жина.
            </p>
          </article>
          <article className="gl-panel p-8 sm:p-12">
            <span className="gl-chip">
              <Icon name="users" size={24} />
            </span>
            <h2 className="mt-10 font-display text-2xl font-semibold tracking-tight text-emerald-950 sm:text-3xl">Сабақта қолданамын</h2>
            <p className="gl-copy mt-4 max-w-lg text-[15px]">
              Сабақ жоспары, әдістемелік нұсқаулар және оқушылардың прогресін бақылау құралдары.
              Материалдарды сыныпта немесе қашықтан қолданыңыз.
            </p>
          </article>
        </div>
      </section>

      {/* ───── Байланыс ───── */}
      <section id="contact" className="gl-section">
        <div className="gl-wrap">
          <div className="max-w-2xl">
            <p className="gl-kicker">Бізбен байланысыңыз</p>
            <h2 className="gl-h2">Өтініштер немесе қажеттіліктер бар ма?</h2>
            <p className="gl-copy measure mt-4">
              Сұрақтарыңыз, ұсыныстарыңыз немесе платформаны жақсарту туралы ойларыңыз болса — бізге
              хабарласыңыз. Біз сізді тыңдаймыз.
            </p>
          </div>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-stretch">
            <a href="tel:+77056641130" className="gl-panel flex items-center gap-5 px-7 py-6 transition hover:-translate-y-0.5">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-900 text-white">
                <Icon name="phone" size={24} />
              </span>
              <div className="text-left">
                <p className="text-sm font-medium text-emerald-700">Телефон</p>
                <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-emerald-950">8705 664 1130</p>
              </div>
            </a>
            <div className="gl-panel flex flex-col justify-center px-7 py-6 text-[15px]">
              <p className="font-display text-base font-semibold text-emerald-900">Жұмыс уақыты</p>
              <p className="gl-copy mt-1">Дүйсенбі – Жұма · 09:00 – 18:00</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="gl-footer">
        <div className="gl-wrap flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <span className="scale-75">
              <LogoMark />
            </span>
            <span className="font-display text-sm font-bold text-emerald-950">BioQuest</span>
          </div>
          <p className="text-[13px] text-[#6a8075]">© 2026 BioQuest · Биотехнология және генетика</p>
        </div>
      </footer>

      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={authenticated} />}
    </main>
  )
}
