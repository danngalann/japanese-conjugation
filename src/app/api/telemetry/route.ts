import { CONJUGATION_FORMS, VERB_CLASSES } from '../../../conjugation/types'
import { emitTelemetry, requestContext } from '../../../telemetry/server'

const maxBytes = 4096
const hits = new Map<string, { count: number; reset: number }>()
const views = new Set(['drill', 'learn', 'review'])
const vitals = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB'])
const ratings = new Set(['good', 'needs-improvement', 'poor'])
const forms = new Set<string>(CONJUGATION_FORMS)
const classes = new Set<string>(VERB_CLASSES)
const tourActions = new Set(['start', 'complete', 'skip'])

function limited(ip: string): boolean {
  const now = Date.now()
  if (hits.size > 5000) for (const [key, entry] of hits) if (entry.reset < now) hits.delete(key)
  const entry = hits.get(ip)
  if (!entry || entry.reset < now) {
    if (hits.size >= 10000) return true
    hits.set(ip, { count: 1, reset: now + 60_000 })
    return false
  }
  return ++entry.count > 120
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length ? value.slice(0, max) : undefined
}

function pathOnly(value: unknown, max: number): string | undefined {
  return text(value, 500)?.split(/[?#]/)[0].slice(0, max)
}

async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) { void reader.cancel(); return null }
    chunks.push(value)
  }
  const joined = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength }
  return new TextDecoder().decode(joined)
}

export async function POST(request: Request) {
  try {
    const context = requestContext(request.headers)
    if (limited(context.ip)) return new Response(null, { status: 429 })
    if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return new Response(null, { status: 413 })
    const raw = await readBody(request)
    if (raw === null) return new Response(null, { status: 413 })
    let body: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return new Response(null, { status: 400 })
      body = parsed as Record<string, unknown>
    } catch { return new Response(null, { status: 400 }) }
    const path = pathOnly(body.path, 200)
    if (!path?.startsWith('/')) return new Response(null, { status: 400 })
    const common = { ...context, path, session: text(body.session, 40) }
    let event: Record<string, unknown>
    if (body.event === 'pageview' && typeof body.view === 'string' && views.has(body.view)) {
      event = {
        event: 'pageview', view: body.view, referrer: pathOnly(body.referrer, 200),
        lang: text(body.lang, 16), tz: text(body.tz, 64), viewport: text(body.viewport, 16),
        screen: text(body.screen, 16), dpr: typeof body.dpr === 'number' && Number.isFinite(body.dpr) && body.dpr >= 0 && body.dpr <= 10 ? body.dpr : undefined,
        connection: text(body.connection, 16),
      }
    } else if (body.event === 'web_vital' && typeof body.name === 'string' && vitals.has(body.name) &&
      typeof body.value === 'number' && Number.isFinite(body.value) && body.value >= 0 && body.value <= 1_000_000) {
      event = { event: 'web_vital', name: body.name, value: body.value,
        rating: typeof body.rating === 'string' && ratings.has(body.rating) ? body.rating : undefined, nav_type: text(body.navType, 24) }
    } else if (body.event === 'answer' && typeof body.correct === 'boolean' &&
      typeof body.source === 'string' && forms.has(body.source) && typeof body.target === 'string' && forms.has(body.target) &&
      typeof body.verbClass === 'string' && classes.has(body.verbClass)) {
      event = { event: 'answer', correct: body.correct, source: body.source, target: body.target, verb_class: body.verbClass }
    } else if (body.event === 'tour' && typeof body.action === 'string' && tourActions.has(body.action)) {
      event = { event: 'tour', action: body.action }
    } else return new Response(null, { status: 400 })
    emitTelemetry({ ...common, ...event })
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 400 })
  }
}
