"use client"

import { useEffect, useRef } from "react"
import { DIFFUSION_TEXT } from "./diffusionText"

const MASK = "[mask]"
const BLOCK = 24     // tokens per block
const STEPS = 8      // denoise steps per block
const TICK = 135    // ms per step
const HOLD = 60000   // ms to show the full page before it masks again
const PAUSE = 5000   // ms to wait after the last word of the text decodes, before the text loops
const MIN_SEG = 8    // free runs narrower than this (in chars) stay empty; fits "[mask]" with room
const GAP = 2        // min clear space (in chars) on every side of an obstacle
const JUSTIFY_MAX = 2 // most extra space (in chars) justify adds per gap; past it the run stays ragged
const AVOID = "[data-bg-avoid]"

type Tok = { el: HTMLSpanElement; text: string; x: number; y: number }
type Seg = { y: number; x0: number; x1: number; justify: boolean } // free run on one line, in px

// Block diffusion decode as a page background. The page starts as [mask] tokens. One block at a
// time is highlighted, and each step unmasks a random part of it, until the block is all text.
// After the last block it holds as done (new space fills with text, not masks), then masks again
// and goes on from where the text stopped.
//
// Layout is our own: the font is monospace, so every token is a known width. Each line is cut into
// free runs around every [data-bg-avoid] element (GAP chars clear on all sides), and tokens flow
// through the runs left to right, top to bottom. The layer scrolls with the page; fixed obstacles
// (the eye toggle) move against it, so scroll also re-flows. Lines above them never change.
// Spans are made once and changed in place: a React render per step would redo hundreds of nodes.
export default function DiffusionBackground() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    const words = DIFFUSION_TEXT.split(/\s+/).filter(Boolean)
    if (!root || !words.length) return
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches

    let cw = 0
    let segs: Seg[] = []
    const toks: Tok[] = []
    const after: { seg: number; x: number }[] = [] // flow cursor after each token
    let visible = 0
    let offset = 0 // word index of token 0; moves on each loop so the text continues
    let start = 0 // current block is toks[start, end)
    let end = 0
    let step = 0
    let masked: number[] = []
    let done = false
    let timer = 0

    const wordAt = (i: number) => words[(offset + i) % words.length]
    const toLast = (i: number) => words.length - 1 - (offset + i) % words.length // tokens from i to the text's last word

    const setText = (t: Tok, text: string) => { t.text = text; t.el.textContent = text }

    const newTok = (i: number): Tok => {
      const el = document.createElement("span")
      const t = { el, text: "", x: -1, y: -1 }
      setText(t, reduce || done ? wordAt(i) : MASK)
      root.append(el)
      return t
    }

    const move = (t: Tok, x: number, y: number) => {
      if (t.x !== x) { t.el.style.left = `${x}px`; t.x = x }
      if (t.y !== y) { t.el.style.top = `${y}px`; t.y = y }
      t.el.hidden = false
    }

    // Draw one run's tokens. A run that ends at an obstacle is justified, so its last token ends
    // exactly GAP from the obstacle, the same as the run that starts on the obstacle's far side.
    const layRun = (s: Seg, run: number[]) => {
      if (!run.length) return
      const widths = run.map(j => toks[j].text.length * cw)
      const natural = widths.reduce((a, b) => a + b, 0) + (run.length - 1) * cw
      const spread = run.length > 1 ? (s.x1 - s.x0 - natural) / (run.length - 1) : 0
      const extra = s.justify && spread <= JUSTIFY_MAX * cw ? spread : 0
      let x = s.x0
      run.forEach((j, k) => { move(toks[j], x, s.y); x += widths[k] + cw + extra })
    }

    // Flow tokens from index `from` on, adding tokens until the free space is full.
    const place = (from: number) => {
      // a refresh can leave fewer tokens than the current block's start: flow on from the last one
      from = Math.min(from, visible)
      // back up to the start of from's run: a justified run is laid out whole
      if (from < visible) while (from > 0 && after[from - 1].seg === after[from].seg) from--
      let seg = from ? after[from - 1].seg : 0
      let x = from ? after[from - 1].x : segs[0]?.x0 ?? 0
      let run: number[] = []
      const next = () => { layRun(segs[seg], run); run = []; x = segs[++seg]?.x0 ?? 0 }
      let i = from
      for (; ; i++) {
        if (seg >= segs.length) break
        if (i >= toks.length) toks.push(newTok(i))
        const w = toks[i].text.length * cw
        while (seg < segs.length && x + w > segs[seg].x1 + 0.5) next()
        if (seg >= segs.length) break
        run.push(i)
        x += w + cw
        after[i] = { seg, x }
      }
      if (seg < segs.length) layRun(segs[seg], run)
      visible = i
      for (; i < toks.length; i++) toks[i].el.hidden = true
    }

    const trim = () => {
      toks.splice(visible).forEach(t => t.el.remove())
      after.length = visible
    }

    // Measure lines and obstacles, then flow everything again. Decode state is kept.
    const refresh = () => {
      const probe = document.createElement("span")
      probe.textContent = "0".repeat(20)
      root.append(probe)
      cw = probe.getBoundingClientRect().width / 20
      probe.remove()
      const style = getComputedStyle(root)
      const lh = parseFloat(style.lineHeight)
      const pad = parseFloat(style.paddingLeft)
      const box = root.getBoundingClientRect()
      const gap = GAP * cw
      const rows = Math.floor((box.height - 2 * pad) / lh)

      const rects = [...document.querySelectorAll(AVOID)].map(e => e.getBoundingClientRect())
        .filter(r => r.width && r.height)
        .map(r => ({
          top: r.top - box.top - gap, bottom: r.bottom - box.top + gap,
          left: r.left - box.left - gap, right: r.right - box.left + gap,
        }))

      segs = []
      for (let row = 0; row < rows; row++) {
        const y = pad + row * lh
        const blocked = rects.filter(r => y + lh > r.top && y < r.bottom).sort((a, b) => a.left - b.left)
        let x0 = pad
        for (const r of [...blocked, { left: box.width - pad, right: box.width }]) {
          const x1 = Math.min(r.left, box.width - pad)
          if (x1 - x0 >= MIN_SEG * cw) segs.push({ y, x0, x1, justify: x1 < box.width - pad })
          x0 = Math.max(x0, r.right)
        }
      }
      place(0)
      trim()
    }

    const range = () => toks.slice(start, Math.min(end, visible))

    const startBlock = () => {
      if (!visible) { // no layout yet (page not sized): try again soon, not after HOLD
        timer = window.setTimeout(startBlock, 250)
        return
      }
      if (start >= visible) {
        // done: decode anything left (hidden tokens too), so the hold never shows a mask
        done = true
        toks.forEach((t, i) => { if (t.text === MASK) setText(t, wordAt(i)) })
        place(0)
        timer = window.setTimeout(restart, HOLD)
        return
      }
      // a block never runs past the text's last word, so the text ends cleanly before it loops
      end = Math.min(start + BLOCK, visible, start + toLast(start) + 1)
      range().forEach(t => t.el.classList.add("blk"))
      masked = range().map((_, j) => start + j)
      step = 0
      timer = window.setTimeout(tick, TICK)
    }

    const tick = () => {
      const k = Math.ceil(masked.length / (STEPS - step++))
      for (let n = 0; n < k; n++) {
        const i = masked.splice(Math.floor(Math.random() * masked.length), 1)[0]
        const t = toks[i]
        if (!t) continue // trimmed by a refresh
        setText(t, wordAt(i))
        t.el.classList.add("new") // plays the flash once; restart removes it
      }
      place(start)
      if (masked.length) {
        timer = window.setTimeout(tick, TICK)
        return
      }
      toks.forEach(t => t.el.classList.remove("blk"))
      // a block that ends on the text's last word ends a full pass: wait before it loops
      const pause = toLast(end - 1) === 0
      start = end
      timer = window.setTimeout(startBlock, pause ? PAUSE : TICK)
    }

    const restart = () => {
      done = false
      offset = (offset + visible) % words.length
      toks.forEach(t => { setText(t, MASK); t.el.classList.remove("new") })
      place(0)
      trim()
      start = 0
      startBlock()
    }

    // Refresh once per frame at most: on scroll, and on any size change of the layer or an obstacle.
    let frame = 0
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(refresh) }
    const ro = new ResizeObserver(schedule)
    const observe = () => {
      ro.disconnect()
      ro.observe(root)
      document.querySelectorAll(AVOID).forEach(e => ro.observe(e))
    }
    // New pages and opened menus add or remove obstacles. Our own span edits are skipped.
    let pending = 0
    const mo = new MutationObserver(records => {
      if (records.every(r => root.contains(r.target))) return
      clearTimeout(pending)
      pending = window.setTimeout(observe, 50)
    })

    refresh()
    observe()
    mo.observe(document.body, { childList: true, subtree: true })
    window.addEventListener("scroll", schedule, { passive: true })
    document.fonts.ready.then(schedule)
    if (!reduce) startBlock()

    return () => {
      clearTimeout(timer)
      clearTimeout(pending)
      cancelAnimationFrame(frame)
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener("scroll", schedule)
      root.replaceChildren()
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden
      className="diffusion-bg absolute inset-0 -z-10 overflow-hidden pointer-events-none select-none p-2 text-xs md:text-sm leading-relaxed"
    />
  )
}
