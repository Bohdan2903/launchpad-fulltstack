import '../public/style.css'

export const metadata = {
  title: 'Launchpad · Доска релизов',
  description: 'Планируйте задачи, следите за релизом и работайте с командой.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  )
}
