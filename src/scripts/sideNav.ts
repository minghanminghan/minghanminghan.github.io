// The side nav's toggle items (components/SideNav.astro). A toggle opens the box after it; one box
// is open at a time. A press outside the nav, or a page swap, closes it. Listeners are on the
// document, so new pages need no setup.
let open: HTMLElement | null = null

const close = () => {
  if (!open) return
  open.hidden = true
  open.previousElementSibling?.setAttribute("aria-expanded", "false")
  open = null
}

document.addEventListener("click", e => {
  const toggle = (e.target as Element).closest<HTMLElement>("[data-nav-toggle]")
  if (!toggle) return
  const box = toggle.nextElementSibling as HTMLElement | null
  const was = open === box
  close()
  if (was || !box) return
  box.hidden = false
  toggle.setAttribute("aria-expanded", "true")
  open = box
  // Pull the box left if it would run past the right edge (16px gutter).
  box.style.translate = ""
  const over = box.getBoundingClientRect().right - (innerWidth - 16)
  if (over > 0) box.style.translate = `${-over}px`
})

document.addEventListener("pointerdown", e => {
  if (open && !open.closest("[data-nav]")?.contains(e.target as Node)) close()
})

document.addEventListener("astro:after-swap", () => { open = null })

export {} // a module, so these names stay out of the global scope
