// The eyes (components/ThemeToggle.astro): pupils follow the mouse; click (or Enter/Space) switches
// light/dark. The theme is the class on <html>, set before first paint by the script in Base.astro.
// Mouse moves draw at most once per frame.
const box = document.getElementById("theme-toggle")!
const canvas = box.querySelector("canvas")!
const ctx = canvas.getContext("2d")!
const html = document.documentElement

const SIZE = 200
const EYE_R = 30
const PUPIL_R = 12
const EYES = [{ x: SIZE * 0.33, y: SIZE * 0.5 }, { x: SIZE * 0.67, y: SIZE * 0.5 }]
canvas.width = canvas.height = SIZE

let mx = innerWidth / 2, my = innerHeight / 2
let frame = 0

const draw = () => {
  frame = 0
  const dark = html.classList.contains("dark")
  const fg = dark ? "white" : "black", bg = dark ? "black" : "white"
  ctx.fillStyle = fg
  ctx.fillRect(0, 0, SIZE, SIZE)
  const rect = canvas.getBoundingClientRect()
  for (const eye of EYES) {
    ctx.beginPath()
    ctx.arc(eye.x, eye.y, EYE_R, 0, Math.PI * 2)
    ctx.fillStyle = bg
    ctx.fill()

    const dx = mx - (rect.left + eye.x)
    const dy = my - (rect.top + eye.y)
    const angle = Math.atan2(dy, dx)
    const dist = Math.min(EYE_R - PUPIL_R, Math.hypot(dx, dy) / 10)
    ctx.beginPath()
    ctx.arc(eye.x + Math.cos(angle) * dist, eye.y + Math.sin(angle) * dist, PUPIL_R, 0, Math.PI * 2)
    ctx.fillStyle = fg
    ctx.fill()
  }
}
const schedule = () => { if (!frame) frame = requestAnimationFrame(draw) }

const toggle = () => {
  const theme = html.classList.contains("dark") ? "light" : "dark"
  html.classList.remove("light", "dark")
  html.classList.add(theme)
  localStorage.setItem("theme", theme)
  schedule()
}

addEventListener("mousemove", e => { mx = e.clientX; my = e.clientY; schedule() }, { passive: true })
box.addEventListener("click", toggle)
box.addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return
  e.preventDefault()
  toggle()
})
draw()

export {} // a module, so these names stay out of the global scope
