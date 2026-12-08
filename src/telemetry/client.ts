'use client'

export function sendTelemetry(payload: Record<string, unknown>): void {
  try {
    let session: string | undefined
    try {
      session = sessionStorage.getItem('telemetry-session') ?? undefined
      if (!session) {
        session = crypto.randomUUID()
        sessionStorage.setItem('telemetry-session', session)
      }
    } catch { /* Continue without a session identifier. */ }
    const body = JSON.stringify({ ...payload, session, path: window.location.pathname })
    if (navigator.sendBeacon?.('/api/telemetry', body)) return
    void fetch('/api/telemetry', { method: 'POST', body, keepalive: true }).catch(() => {})
  } catch {
    // Analytics must not interrupt practice.
  }
}
