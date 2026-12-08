import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../index.css'
import '../App.css'
import Analytics from './analytics'

// eslint-disable-next-line react/only-export-components
export const metadata: Metadata = {
  title: 'Kotoba · Japanese Verb Practice',
  description: 'Learn Japanese verb conjugation through visual rules and focused practice.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Analytics />{children}</body></html>
}
