"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import { EDGE, useMovable } from "./MovableBox"

// The markdown box. A link written `[text](/path "demo")` opens that page in the box;
// back (or Escape) brings the markdown back at the same scroll.
// The demo renders at the tab's own size, then is scaled down to fit the free space,
// so it has the tab's shape and shows the desktop or mobile layout this tab would get.
// Once the box is resized by hand (MovableBox), the frame fills the box instead: the page inside
// keeps the tab's width and scales with the box; a set height shows more or less of the page.
type Demo = { src: string; title: string }
type Fit = { vw: number; vh: number; s: number } // the page's own size, and its scale
const OpenDemo = createContext<(d: Demo) => void>(() => {})

export default function DemoBox({ className, children }: { className: string; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  const [demo, setDemo] = useState<Demo | null>(null)
  const [fit, setFit] = useState<Fit | null>(null)
  const [sizedW, setSizedW] = useState(false) // a hand-set width; the box then drops w-auto!
  useMovable(box)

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

    const b = box.current
    const parent = b?.parentElement
    const measure = () => {
      if (!b || !parent) return
      const vw = window.innerWidth, vh = window.innerHeight
      const barH = bar.current?.offsetHeight ?? 0
      const free = Math.max(0, b.clientHeight - barH) // under the bar, inside the border
      const sw = !!b.style.width, sh = !!b.style.height
      setSizedW(sw)
      let s: number, h = vh
      if (sw) {
        s = b.clientWidth / vw
        if (sh && s > 0) h = free / s
      } else if (sh) s = free / vh
      else {
        // free space = the content box of the box's parent (md-page), less the box border and bar
        const cs = getComputedStyle(parent)
        const w = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2
        const ph = parent.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2 - barH
        s = Math.min(w / vw, ph / vh)
      }
      s = Math.max(0, s)
      setFit(f => f && f.vw === vw && f.vh === h && f.s === s ? f : { vw, vh: h, s })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(parent!)
    ro.observe(b!)
    // a hand-set width can be held back by w-auto!, so watch the style too, not only the size
    const mo = new MutationObserver(measure)
    mo.observe(b!, { attributes: true, attributeFilter: ["style"] })
    window.addEventListener("resize", measure)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", measure)
      ro.disconnect()
      mo.disconnect()
    }
  }, [demo])

  return (
    <article ref={box} data-bg-avoid className={`${className} ${demo ? `relative overflow-hidden! p-0! ${sizedW ? "" : "w-auto! max-w-none!"}` : ""}`}>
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
          {/* the iframe would take presses on the border band, so these strips cover it there */}
          {(["top-0 inset-x-0", "bottom-0 inset-x-0", "left-0 inset-y-0", "right-0 inset-y-0"]).map(at => (
            <div key={at} aria-hidden className={`absolute ${at}`} style={at.includes("inset-x") ? { height: EDGE } : { width: EDGE }}/>
          ))}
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
