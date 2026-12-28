import { EDGE } from "./movable"

// The markdown box ([data-demo-box], components/MarkdownBox.astro). A link written
// `[text](/path "demo")` (data-demo) opens that page in the box; back (or Escape) brings the
// markdown back at the same scroll. Modified clicks still open the page as a link.
// The demo renders at the tab's own size, then is scaled down to fit the free space,
// so it has the tab's shape and shows the desktop or mobile layout this tab would get.
// Once the box is resized by hand (movable.ts), the frame fills the box instead: the page inside
// keeps the tab's width and scales with the box; a set height shows more or less of the page.
const OPEN = ["relative", "overflow-hidden!", "p-0!"]
const AUTO_W = ["w-auto!", "max-w-none!"] // dropped once the width is set by hand

let close: (() => void) | null = null

function open(box: HTMLElement, src: string) {
  const body = box.querySelector<HTMLElement>(".md-body")!
  const scroll = box.scrollTop
  const parent = box.parentElement!

  const wrap = document.createElement("div")
  wrap.className = "mt-0!"
  wrap.innerHTML = `
    <div class="px-4 py-1 border-b border-[var(--foreground)] text-sm">
      <button type="button" class="hover:underline cursor-pointer">← back</button>
    </div>
    <div class="relative overflow-hidden">
      <iframe class="absolute top-0 left-0 origin-top-left border-0 bg-white"></iframe>
    </div>`
  // the iframe would take presses on the border band, so these strips cover it there
  for (const at of ["top-0 inset-x-0", "bottom-0 inset-x-0", "left-0 inset-y-0", "right-0 inset-y-0"]) {
    const strip = document.createElement("div")
    strip.className = `absolute ${at}`
    strip.ariaHidden = "true"
    strip.style[at.includes("inset-x") ? "height" : "width"] = `${EDGE}px`
    wrap.append(strip)
  }
  const bar = wrap.firstElementChild as HTMLElement
  const frame = bar.nextElementSibling as HTMLElement
  const iframe = frame.querySelector("iframe")!
  iframe.src = src
  iframe.title = src.replace(/^\//, "")

  body.hidden = true
  box.classList.add(...OPEN)
  box.append(wrap)

  const measure = () => {
    const vw = innerWidth, vh = innerHeight
    const barH = bar.offsetHeight
    const free = Math.max(0, box.clientHeight - barH) // under the bar, inside the border
    const sw = !!box.style.width, sh = !!box.style.height
    box.classList.toggle(AUTO_W[0], !sw)
    box.classList.toggle(AUTO_W[1], !sw)
    let s: number, h = vh
    if (sw) {
      s = box.clientWidth / vw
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
    frame.style.width = `${vw * s}px`
    frame.style.height = `${h * s}px`
    iframe.style.width = `${vw}px`
    iframe.style.height = `${h}px`
    iframe.style.transform = `scale(${s})`
  }

  const ac = new AbortController()
  const ro = new ResizeObserver(measure)
  // a hand-set width can be held back by w-auto!, so watch the style too, not only the size
  const mo = new MutationObserver(measure)
  close = () => {
    ac.abort()
    ro.disconnect()
    mo.disconnect()
    wrap.remove()
    box.classList.remove(...OPEN, ...AUTO_W)
    body.hidden = false
    box.scrollTo({ top: scroll })
    close = null
  }
  measure()
  ro.observe(parent)
  ro.observe(box)
  mo.observe(box, { attributes: true, attributeFilter: ["style"] })
  addEventListener("resize", measure, { signal: ac.signal })
  addEventListener("keydown", e => { if (e.key === "Escape") close?.() }, { signal: ac.signal })
  bar.querySelector("button")!.addEventListener("click", () => close?.(), { signal: ac.signal })
}

document.addEventListener("click", e => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-demo]")
  const box = a?.closest<HTMLElement>("[data-demo-box]")
  if (!a || !box || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  close?.()
  open(box, a.getAttribute("href")!)
})

document.addEventListener("astro:before-swap", () => close?.())
