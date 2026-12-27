import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/bodoni-moda/standard.css'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/dm-sans'
import '@fontsource/patrick-hand'
import '@fontsource-variable/vazirmatn'
import '@fontsource-variable/noto-naskh-arabic'
import '@fontsource-variable/noto-sans-sc'
import '@fontsource-variable/noto-sans-jp'
import 'katex/dist/katex.min.css'
import './globals.css'
export const metadata: Metadata = { title: 'Planner', description: 'A paper-like planner that works offline', manifest: '/manifest.webmanifest', icons: { icon: '/icon-192.png', apple: '/icon-192.png' }, robots: { index: false } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#602334' }
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><body>{children}</body></html> }
