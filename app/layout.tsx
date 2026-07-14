import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import { Providers } from './providers'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })

export const metadata: Metadata = {
  title:       'GPUCloud | Rent GPU Compute',
  description: 'High-performance GPU rentals for AI, rendering, and video processing.'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${geist.variable} font-sans antialiased bg-[#0a0a0f] text-white`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
