"use client"

import { useEffect, useRef, type RefObject } from "react"

// Drag and resize for the outlined boxes, with a mouse or pen (touch keeps its scroll).
// Drag from anywhere in a box but a form field or frame; a link pressed and dragged moves the box and
// does not open. Resize from the band just inside the border.
// Double-click that band to put the box back. Changes are inline styles: React sets no `style` on
// these boxes, so a render keeps them. Each change fires BOX_MOVED, so the background flows around
// the new place (a translate fires no ResizeObserver).
export const BOX_MOVED = "box-moved"

export const EDGE = 8 // px band inside the border that resizes
const CORNER = 16  // px from a corner that resizes both ways
const MOVE_AT = 3  // px of travel before a press becomes a drag; less is a click
const MIN_W = 192
const MIN_H = 64
const MARGIN = 8   // px a box keeps clear of the window edge when it grows
const SKIP = "input, textarea, select, iframe, [contenteditable]"
const PROPS = ["translate", "width", "height", "maxWidth", "maxHeight", "minWidth", "minHeight", "flexShrink"] as const

type Edges = { l: boolean; r: boolean; t: boolean; b: boolean }
type Drag = { id: number; x: number; y: number; sy: number; docH: number; rect: DOMRect; tx: number; ty: number; edges: Edges | null; live: boolean }

let front: HTMLElement | null = null // the last box pressed paints over the others

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

const edgesAt = (el: HTMLElement, x: number, y: number): Edges | null => {
  const k = el.getBoundingClientRect()
  const dl = x - k.left, dr = k.right - x, dt = y - k.top, db = k.bottom - y
  let l = dl < EDGE, r = dr < EDGE, t = dt < EDGE, b = db < EDGE
  if (l || r) { t ||= dt < CORNER; b ||= db < CORNER }
  if (t || b) { l ||= dl < CORNER; r ||= dr < CORNER }
  return l || r || t || b ? { l, r, t, b } : null
}

const cursorFor = (e: Edges | null) =>
  !e ? "move"
  : (e.l && e.t) || (e.r && e.b) ? "nwse-resize"
  : (e.r && e.t) || (e.l && e.b) ? "nesw-resize"
  : e.l || e.r ? "ew-resize" : "ns-resize"

// `fit`: the box never gets smaller than its content (min-content), so text never spills out.
export function useMovable(ref: RefObject<HTMLElement | null>, { fit = false } = {}) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const html = document.documentElement
    let tx = 0, ty = 0
    let drag: Drag | null = null

    const moved = () => window.dispatchEvent(new Event(BOX_MOVED))
    const setT = () => { el.style.translate = `${tx}px ${ty}px` }

    const raise = () => {
      if (front === el) return
      if (front) front.style.zIndex = ""
      front = el
      if (getComputedStyle(el).position === "static") el.style.position = "relative"
      el.style.zIndex = "1"
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0) return
      raise()
      const edges = edgesAt(el, e.clientX, e.clientY)
      if (!edges && (e.target as Element).closest(SKIP)) return
      e.preventDefault()
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sy: scrollY, docH: html.scrollHeight,
        rect: el.getBoundingClientRect(), tx, ty, edges, live: false }
      // a border press keeps the pointer at once: an iframe under it would take the moves
      if (edges) el.setPointerCapture(e.pointerId)
    }

    const resize = (d: Drag, dx: number, dy: number) => {
      const { l, r, t, b } = d.edges!
      const k = d.rect
      if (l || r) {
        el.style.width = `${clamp(k.width + (r ? dx : -dx), MIN_W, html.clientWidth - 2 * MARGIN)}px`
        el.style.maxWidth = "none"
      }
      if (t || b) {
        el.style.height = `${clamp(k.height + (b ? dy : -dy), MIN_H, innerHeight - 2 * MARGIN)}px`
        el.style.maxHeight = "none"
      }
      el.style.flexShrink = "0" // a flex parent would squeeze it back to its own width
      if (fit) el.style.minWidth = el.style.minHeight = "min-content"
      // the page lays the box out again (often centered), so pin the edge across from the one dragged
      const n = el.getBoundingClientRect()
      tx += l ? k.right - n.right : k.left - n.left
      ty += t ? k.bottom - n.bottom : k.top - n.top
      setT()
    }

    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      if (!drag.live) {
        if (Math.hypot(dx, dy) < MOVE_AT) return
        drag.live = true
        if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
        getSelection()?.removeAllRanges()
        html.style.userSelect = "none"
        html.style.cursor = cursorFor(drag.edges)
      }
      if (drag.edges) resize(drag, dx, dy)
      else {
        // stay on the page: inside the window across, inside the document down
        const k = drag.rect
        tx = drag.tx + clamp(dx, -k.left, html.clientWidth - k.right)
        ty = drag.ty + clamp(dy, -(k.top + drag.sy), drag.docH - (k.bottom + drag.sy))
        setT()
      }
      moved()
    }

    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
      html.style.userSelect = html.style.cursor = ""
      if (drag.live) {
        // a drag is not a click: the click after it (same task) does not reach the link
        const eat = (c: MouseEvent) => { c.preventDefault(); c.stopPropagation() }
        el.addEventListener("click", eat, { capture: true, once: true })
        setTimeout(() => el.removeEventListener("click", eat, { capture: true }))
      }
      drag = null
    }

    const hover = (e: PointerEvent) => {
      if (drag || e.pointerType === "touch") return
      const edges = edgesAt(el, e.clientX, e.clientY)
      el.style.cursor = !edges && (e.target as Element).closest(SKIP) ? "" : cursorFor(edges)
    }

    const reset = (e: MouseEvent) => {
      if (!edgesAt(el, e.clientX, e.clientY)) return
      PROPS.forEach(p => { el.style[p] = "" })
      tx = ty = 0
      getSelection()?.removeAllRanges()
      moved()
    }

    const noDrag = (e: DragEvent) => { if (drag) e.preventDefault() } // no native image drag

    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", hover)
    el.addEventListener("dblclick", reset)
    el.addEventListener("dragstart", noDrag)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", hover)
      el.removeEventListener("dblclick", reset)
      el.removeEventListener("dragstart", noDrag)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      html.style.userSelect = html.style.cursor = ""
      if (front === el) front = null
    }
  }, [ref, fit])
}

// A movable outlined box for server pages. The background flows around it (data-bg-avoid).
export default function MovableBox({ className, fit = true, children }: { className: string; fit?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useMovable(ref, { fit })
  return <div ref={ref} data-bg-avoid className={className}>{children}</div>
}
