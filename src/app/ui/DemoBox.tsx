"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"

// The markdown box. A link written `[text](/path "demo")` opens that page in the box;
// back (or Escape) brings the markdown back at the same scroll.
// The demo renders at the tab's own size, then is scaled down to fit the free space,
// so it has the tab's shape and shows the desktop or mobile layout this tab would get.
type Demo = { src: string; title: string }
type Fit = { vw: number; vh: number; s: number }
const OpenDemo = createContext<(d: Demo) => void>(() => {})

export default function DemoBox({ className, children }: { className: string; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  const [demo, setDemo] = useState<Demo | null>(null)
  const [fit, setFit] = useState<Fit | null>(null)

  const open = (d: Demo) => {
    scroll.current = box.current?.scrollTop ?? 0
    setDemo(d)
  }

  useEffect(() => {
    if (!demo) {
      setFit(null)
      box.current?.scrollTo({ top: scroll.current })
      return
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDemo(null)
    window.addEventListener("keydown", onKey)

    // free space = the content box of the box's parent (md-page), less the box border and bar
    const parent = box.current?.parentElement
    const measure = () => {
      if (!parent) return
      const cs = getComputedStyle(parent)
      const w = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2
      const h = parent.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2
        - (bar.current?.offsetHeight ?? 0)
      const vw = window.innerWidth, vh = window.innerHeight
      setFit({ vw, vh, s: Math.max(0, Math.min(w / vw, h / vh)) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (parent) ro.observe(parent)
    window.addEventListener("resize", measure)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", measure)
      ro.disconnect()
    }
  }, [demo])

  return (
    <article ref={box} data-bg-avoid className={`${className} ${demo ? "w-auto! max-w-none! overflow-hidden! p-0!" : ""}`}>
      {/* kept mounted while a demo is open; md-body keeps the .md spacing rules */}
      <div className="md-body" hidden={!!demo}>
        <OpenDemo.Provider value={open}>{children}</OpenDemo.Provider>
      </div>
      {demo && (
        <div className="mt-0!">
          <div ref={bar} className="px-4 py-1 border-b border-[var(--foreground)] text-sm">
            <button onClick={() => setDemo(null)} className="hover:underline cursor-pointer">← back</button>
          </div>
          {fit && (
            <div className="relative overflow-hidden" style={{ width: fit.vw * fit.s, height: fit.vh * fit.s }}>
              <iframe
                src={demo.src}
                title={demo.title}
                className="absolute top-0 left-0 origin-top-left border-0 bg-white"
                style={{ width: fit.vw, height: fit.vh, transform: `scale(${fit.s})` }}
              />
            </div>
          )}
        </div>
      )}
    </article>
  )
}

// A plain click opens the demo in the box. Modified clicks still open the page as a link.
export function DemoLink({ href, children }: { href: string; children: React.ReactNode }) {
  const open = useContext(OpenDemo)
  const onClick = (e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    open({ src: href, title: href.replace(/^\//, "") })
  }
  return <a href={href} onClick={onClick}>{children}</a>
}
