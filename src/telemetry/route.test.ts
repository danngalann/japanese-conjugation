import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../app/api/telemetry/route'

function request(body: string, ip = '203.0.113.10') {
  return new Request('http://localhost/api/telemetry', {
    method: 'POST', headers: { 'x-forwarded-for': ip, 'user-agent': 'Mozilla/5.0 Chrome/120.0', 'content-type': 'text/plain' }, body,
  })
}

describe('telemetry endpoint', () => {
  afterEach(() => vi.restoreAllMocks())

  it('logs validated page views without query strings', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const response = await POST(request(JSON.stringify({
      event: 'pageview', path: '/?secret=1', view: 'drill', referrer: 'https://example.com/a?q=secret', session: 'test',
    })))
    expect(response.status).toBe(204)
    expect(JSON.parse(log.mock.calls[0][0])).toMatchObject({
      type: 'telemetry', site: 'japanese-conjugation', event: 'pageview', path: '/',
      referrer: 'https://example.com/a', view: 'drill', ip: '203.0.113.10', browser: 'Chrome',
    })
  })

  it('accepts answer metadata but never logs the answer', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const response = await POST(request(JSON.stringify({
      event: 'answer', path: '/', correct: true, source: 'dictionary', target: 'te', verbClass: 'godan', answer: 'private',
    })))
    expect(response.status).toBe(204)
    const event = JSON.parse(log.mock.calls[0][0])
    expect(event).toMatchObject({ event: 'answer', correct: true, source: 'dictionary', target: 'te', verb_class: 'godan' })
    expect(event.answer).toBeUndefined()
  })

  it('rejects invalid events and oversized bodies', async () => {
    expect((await POST(request(JSON.stringify({ event: 'answer', path: '/', correct: true, source: 'bad' })))).status).toBe(400)
    expect((await POST(request('x'.repeat(4097)))).status).toBe(413)
  })

  it('accepts web vitals and rejects invalid numeric values', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const body = { event: 'web_vital', path: '/', name: 'LCP', value: 1200, rating: 'good' }
    expect((await POST(request(JSON.stringify(body)))).status).toBe(204)
    expect(JSON.parse(log.mock.calls[0][0])).toMatchObject(body)
    expect((await POST(request(JSON.stringify({ ...body, value: -1 })))).status).toBe(400)
    expect((await POST(request(JSON.stringify({ ...body, name: 'unknown' })))).status).toBe(400)
  })

  it('limits requests per IP', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const body = JSON.stringify({ event: 'tour', action: 'start', path: '/' })
    for (let i = 0; i < 120; i++) expect((await POST(request(body, '203.0.113.11'))).status).toBe(204)
    expect((await POST(request(body, '203.0.113.11'))).status).toBe(429)
  })
})
