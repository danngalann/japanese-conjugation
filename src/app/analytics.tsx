'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { sendTelemetry } from '../telemetry/client'

const report: Parameters<typeof useReportWebVitals>[0] = (metric) => {
  sendTelemetry({
    event: 'web_vital', name: metric.name, value: metric.value,
    rating: metric.rating, navType: metric.navigationType,
  })
}

export default function Analytics() {
  useReportWebVitals(report)
  return null
}
