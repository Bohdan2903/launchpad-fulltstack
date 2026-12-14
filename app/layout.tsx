import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import '../public/style.css'

export const metadata: Metadata = {
  title: 'Launchpad · Доска релизов',
  description: 'Планируйте задачи, следите за релизом и работайте с командой.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  )
}
