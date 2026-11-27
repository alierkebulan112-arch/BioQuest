import { checkWithGemini, reviewTestWithGemini, type TestReviewItem } from '@/lib/gemini'
import { NextResponse, type NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Ортақ ИИ кілті сервер ортасында (GEMINI_API_KEY) сақталады — оқушыға өз кілтін қою керек емес.
 * Кілтті теріс пайдаланудан қорғау үшін: IP бойынша жиілік шектеуі + кіріс мәтін ұзындығының шегі.
 */
const WINDOW_MS = 10 * 60 * 1000
const MAX_CALLS = 40
const hits = new Map<string, number[]>()

function limited(ip: string) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (list.length >= MAX_CALLS) {
    hits.set(ip, list)
    return true
  }
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) hits.clear()
  return false
}

const clip = (v: unknown, n: number) => String(v ?? '').slice(0, n)

export async function GET() {
  return NextResponse.json({ server: !!process.env.GEMINI_API_KEY?.trim() })
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Сервердегі ИИ кілті қосылмаған. Баптаудан өз Gemini кілтіңізді енгізіңіз.' },
      { status: 503 },
    )
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (limited(ip)) {
    return NextResponse.json({ error: 'Сұраныс тым көп. 10 минуттан кейін қайталаңыз.' }, { status: 429 })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Қате сұраныс.' }, { status: 400 })
  }

  try {
    if (body.kind === 'task') {
      const result = await checkWithGemini({
        apiKey,
        lessonTitle: clip(body.lessonTitle, 300),
        task: clip(body.task, 8000),
        studentAnswer: clip(body.studentAnswer, 8000),
        extra: body.extra ? clip(body.extra, 600) : undefined,
      })
      return NextResponse.json({ result })
    }
    if (body.kind === 'test') {
      const rawItems = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]).slice(0, 60) : []
      const items: TestReviewItem[] = rawItems.map((x) => ({
        n: Number(x.n) || 0,
        question: clip(x.question, 500),
        options: Array.isArray(x.options) ? x.options.slice(0, 6).map((o) => clip(o, 300)) : [],
        chosen: x.chosen === null || x.chosen === undefined ? null : Number(x.chosen),
        correct: Number(x.correct) || 0,
      }))
      const result = await reviewTestWithGemini({
        apiKey,
        sectionTitle: clip(body.sectionTitle, 300),
        items,
        openTask: body.openTask ? clip(body.openTask, 500) : undefined,
        openAnswer: body.openAnswer ? clip(body.openAnswer, 4000) : undefined,
      })
      return NextResponse.json({ result })
    }
    return NextResponse.json({ error: 'Белгісіз сұраныс түрі.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'ИИ қатесі' }, { status: 502 })
  }
}
