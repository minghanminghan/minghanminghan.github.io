import "./globals.css"
import type { Metadata } from "next"
import { IBM_Plex_Mono } from "next/font/google"
import { ThemeProvider } from "./context/ThemeContext"

import ThemeToggle from "./ui/ThemeToggle"
import SideNav from "./ui/SideNav"
import DiffusionBackground from "./ui/DiffusionBackground"
import { MAX_TOK, MERGES, tokenize } from "./ui/bpe"
import { DIFFUSION_TEXT } from "./ui/diffusionText"

// every page uses this tab title
export const metadata: Metadata = { title: "Andrew Jiang" }

// tokenized once on the server, not in every visitor's browser
const TOKENS = tokenize(DIFFUSION_TEXT, MERGES, MAX_TOK)

const plexMono = IBM_Plex_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  fallback: ["ui-monospace", "monospace"],
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* relative + min-h-screen: the background layer covers the whole page and scrolls with it */}
      <body className={`${plexMono.className} relative min-h-screen`}>
        <ThemeProvider>
          <DiffusionBackground tokens={TOKENS}/>
          {/* lg+: nav | content | empty spacer. Side columns match, so content stays centered. */}
          {/* `shell`: markdown pages lock it to the viewport (globals.css) */}
          <div className="shell px-6 pt-10 pb-3 lg:px-0 lg:pt-8 lg:pb-0 lg:min-h-screen flex flex-col gap-6 lg:grid lg:grid-cols-[var(--nav-w)_minmax(0,1fr)_var(--nav-w)] lg:gap-0">
            <SideNav/>
            <main className="min-w-0 min-h-0 flex-1 lg:py-6 flex flex-col items-center gap-6 md:gap-10 text-lg md:text-2xl">
              {children}
            </main>
            <div aria-hidden className="hidden lg:block"/>
          </div>
          <ThemeToggle/>
        </ThemeProvider>
      </body>
    </html>
  )
}
