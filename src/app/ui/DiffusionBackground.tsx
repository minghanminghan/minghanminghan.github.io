"use client"

import { useEffect, useRef } from "react"
import { MAX_TOK, type Token } from "./bpe"
import { BOX_MOVED } from "./MovableBox"

const MASK = "[mask]"
const BLOCK = 24     // tokens per block
const STEPS = 8      // denoise steps per block
const TICK = 135    // ms per step
const HOLD = 60000   // ms to show the full page before it masks again
const PAUSE = 5000   // ms to wait after the last token of the text decodes, before the text loops
const MIN_SEG = 8    // free runs narrower than this (in chars) stay empty; fits "[mask]" with room
const GAP = 2        // min clear space (in chars) on every side of an obstacle
const NARROW = 640   // px; below this, phones use MIN_SEG_NARROW and GAP_NARROW so text fits beside the boxes
const MIN_SEG_NARROW = MAX_TOK + 1 // the longest token plus "-"
const GAP_NARROW = 1
const JUSTIFY_MAX = 2 // most extra space (in chars) justify adds per gap; past it the run stays ragged
const AVOID = "[data-bg-avoid]"

// `hy`: the token ends its run mid-word, so it shows a trailing "-".
type Tok = { el: HTMLSpanElement; text: string; hy: boolean; x: number; y: number }
type Seg = { y: number; x0: number; x1: number; justify: boolean } // free run on one line, in px

// Flow order for phones. A band is a stack of lines that each have the same number (2+) of runs,
// every run under the one above it. Each column of a band is read top to bottom, then the next.
function byColumn(lines: Seg[][]): Seg[] {
  const out: Seg[] = []
  const under = (a: Seg, b: Seg) => a.x0 < b.x1 && a.x1 > b.x0
  for (let r = 0; r < lines.length;) {
    const n = lines[r].length
    let e = r + 1
    if (n > 1) while (e < lines.length && lines[e].length === n && lines[e].every((s, k) => under(s, lines[e - 1][k]))) e++
    for (let k = 0; k < n; k++) for (let j = r; j < e; j++) out.push(lines[j][k])
    r = e
  }
  return out
}

// Block diffusion decode as a page background. The page starts as [mask] tokens. One block at a
// time is highlighted, and each step unmasks a random part of it, until the block is all text.
// After the last block it holds as done (new space fills with text, not masks), then masks again
// and goes on from where the text stopped.
//
// Layout is our own: the font is monospace, so every token is a known width. Each line is cut into
// free runs around every [data-bg-avoid] element (GAP chars clear on all sides), and tokens flow
// through the runs left to right, top to bottom. On phones, side columns beside a box fill top to
// bottom, one column at a time (`byColumn`). Tokens are BPE subwords (`bpe.ts`): a word that does
// not fit its run or the next breaks between tokens, with a hyphen.
// The layer scrolls with the page; fixed obstacles (the eye toggle) move against it, so scroll
// also re-flows. Spans are made once and changed in place: a React render per step is too slow.
// `tokens`: the text as BPE tokens, made on the server (layout.tsx), so browsers never run the tokenizer.
export default function DiffusionBackground({ tokens }: { tokens: Token[] }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || !tokens.length) return
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches

    let cw = 0
    let segs: Seg[] = []
    const toks: Tok[] = []
    const after: { seg: number; x: number }[] = [] // flow cursor after each token
    const before: number[] = [] // run each token starts in
    let visible = 0
    let offset = 0 // index into `tokens` of token 0; moves on each loop so the text continues
    let start = 0 // current block is toks[start, end)
    let end = 0
    let step = 0
    let masked: number[] = []
    let done = false
    let timer = 0

    const info = (i: number) => tokens[(offset + i) % tokens.length]
    const textAt = (i: number) => info(i).text
    const toLast = (i: number) => tokens.length - 1 - (offset + i) % tokens.length // tokens from i to the text's last token

    const show = (t: Tok) => { t.el.textContent = t.hy ? t.text + "-" : t.text }
    const setText = (t: Tok, text: string) => { t.text = text; show(t) }
    const setHy = (t: Tok, hy: boolean) => { if (t.hy !== hy) { t.hy = hy; show(t) } }
    const len = (t: Tok) => t.text.length + (t.hy ? 1 : 0)
    // A decoded token inside a word may end a run, so it keeps room for its hyphen. The hyphen goes
    // only between two letters or digits ("gmail." breaks with none); masks never hyphenate.
    const alnum = /[\p{L}\p{N}]/u
    const reserve = (i: number) => {
      const t = toks[i].text
      return t !== MASK && !info(i).last && alnum.test(t.at(-1) ?? "") && alnum.test(info(i + 1).text[0]) ? 1 : 0
    }

    const newTok = (i: number): Tok => {
      const el = document.createElement("span")
      root.append(el)
      const t: Tok = { el, text: "", hy: false, x: -1, y: -1 }
      setText(t, reduce || done ? textAt(i) : MASK)
      return t
    }
    const tok = (i: number) => { while (toks.length <= i) toks.push(newTok(toks.length)); return toks[i] }

    const move = (t: Tok, x: number, y: number) => {
      if (t.x !== x) { t.el.style.left = `${x}px`; t.x = x }
      if (t.y !== y) { t.el.style.top = `${y}px`; t.y = y }
      t.el.hidden = false
    }

    // Draw one run's tokens; a space goes only before a token that starts a word. A run that ends
    // at an obstacle is justified, so its last token ends exactly GAP from the obstacle, the same
    // as the run that starts on the obstacle's far side.
    const layRun = (s: Seg, run: number[]) => {
      if (!run.length) return
      const gaps = run.filter((j, k) => k && info(j).first).length
      const natural = run.reduce((a, j) => a + len(toks[j]) * cw, 0) + gaps * cw
      const spread = gaps ? (s.x1 - s.x0 - natural) / gaps : 0
      const extra = s.justify && spread <= JUSTIFY_MAX * cw ? spread : 0
      let x = s.x0
      run.forEach((j, k) => {
        if (k && info(j).first) x += cw + extra
        move(toks[j], x, s.y)
        x += len(toks[j]) * cw
      })
    }

    // Flow tokens from index `from` on, adding tokens until the free space is full.
    const place = (from: number) => {
      // a refresh can leave fewer tokens than the current block's start: flow on from the last one
      from = Math.min(from, visible)
      // back up to the start of from's run: a justified run is laid out whole
      if (from < visible) while (from > 0 && after[from - 1].seg === before[from]) from--
      let seg = from ? after[from - 1].seg : 0
      let x = from ? after[from - 1].x : segs[0]?.x0 ?? 0
      let run: number[] = []
      const next = () => { layRun(segs[seg], run); run = []; x = segs[++seg]?.x0 ?? 0 }
      const used = () => x > segs[seg].x0 + 0.5
      let i = from
      for (; ; i++) {
        if (seg >= segs.length) break
        const t = tok(i)
        const { first } = info(i)
        let wrapped = false
        if (first && used()) {
          // a whole word that misses this run but fits the next one moves there whole
          let w = 0
          for (let j = i; ; j++) { w += tok(j).text.length * cw; if (info(j).last) break }
          const nextSeg = segs[seg + 1]
          if (x + cw + w > segs[seg].x1 + 0.5 && nextSeg && w <= nextSeg.x1 - nextSeg.x0 + 0.5) { next(); wrapped = true }
        }
        // otherwise go token by token: wrap between tokens when this one (and its hyphen) misses
        const gap = first && used() ? cw : 0
        if (used() && x + gap + (t.text.length + reserve(i)) * cw > segs[seg].x1 + 0.5) {
          if (!first && i > 0) setHy(toks[i - 1], reserve(i - 1) > 0)
          next()
          wrapped = true
        }
        if (seg >= segs.length) break
        if (!wrapped && !first && i > 0) setHy(toks[i - 1], false)
        setHy(t, false)
        before[i] = seg
        run.push(i)
        x += (used() && first ? cw : 0) + t.text.length * cw
        after[i] = { seg, x }
      }
      if (seg < segs.length) layRun(segs[seg], run)
      visible = i
      for (; i < toks.length; i++) toks[i].el.hidden = true
    }

    const trim = () => {
      toks.splice(visible).forEach(t => t.el.remove())
      after.length = visible
      before.length = visible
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
      const narrow = window.innerWidth < NARROW
      const gap = (narrow ? GAP_NARROW : GAP) * cw
      const minSeg = (narrow ? MIN_SEG_NARROW : MIN_SEG) * cw
      const rows = Math.floor((box.height - 2 * pad) / lh)

      const rects = [...document.querySelectorAll(AVOID)].map(e => e.getBoundingClientRect())
        .filter(r => r.width && r.height)
        .map(r => ({
          top: r.top - box.top - gap, bottom: r.bottom - box.top + gap,
          left: r.left - box.left - gap, right: r.right - box.left + gap,
        }))

      const lines: Seg[][] = []
      for (let row = 0; row < rows; row++) {
        const y = pad + row * lh
        const blocked = rects.filter(r => y + lh > r.top && y < r.bottom).sort((a, b) => a.left - b.left)
        const line: Seg[] = []
        let x0 = pad
        for (const r of [...blocked, { left: box.width - pad, right: box.width }]) {
          const x1 = Math.min(r.left, box.width - pad)
          if (x1 - x0 >= minSeg - 0.5) line.push({ y, x0, x1, justify: x1 < box.width - pad })
          x0 = Math.max(x0, r.right)
        }
        lines.push(line)
      }
      segs = narrow ? byColumn(lines) : lines.flat()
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
        toks.forEach((t, i) => { if (t.text === MASK) setText(t, textAt(i)) })
        place(0)
        timer = window.setTimeout(restart, HOLD)
        return
      }
      // a block never runs past the text's last token, so the text ends cleanly before it loops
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
        setText(t, textAt(i))
        t.el.classList.add("new") // plays the flash once; restart removes it
      }
      place(start)
      if (masked.length) {
        timer = window.setTimeout(tick, TICK)
        return
      }
      toks.forEach(t => t.el.classList.remove("blk"))
      // a block that ends on the text's last token ends a full pass: wait before it loops
      const pause = toLast(end - 1) === 0
      start = end
      timer = window.setTimeout(startBlock, pause ? PAUSE : TICK)
    }

    const restart = () => {
      done = false
      offset = (offset + visible) % tokens.length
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
    window.addEventListener(BOX_MOVED, schedule) // a dragged box moves without a size change
    document.fonts.ready.then(schedule)
    if (!reduce) startBlock()

    return () => {
      clearTimeout(timer)
      clearTimeout(pending)
      cancelAnimationFrame(frame)
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener(BOX_MOVED, schedule)
      root.replaceChildren()
    }
  }, [tokens])

  return (
    <div
      ref={ref}
      aria-hidden
      className="diffusion-bg absolute inset-0 -z-10 overflow-hidden pointer-events-none select-none p-1 sm:p-2 text-[10px] sm:text-xs md:text-sm leading-relaxed"
    />
  )
}
