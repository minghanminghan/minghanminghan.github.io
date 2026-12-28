"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { projects } from "../projects/projects"
import { useMovable } from "./MovableBox"

type Node = { name: string; href?: string; active?: boolean; children?: Node[] }

const contacts: Node[] = [
  { name: "github", href: "https://github.com/minghanminghan/" },
  { name: "linkedin", href: "https://www.linkedin.com/in/andrewminghanjiang/" },
]

const isExternal = (href: string) => !href.startsWith("/")
// Next routes get <Link>. Rewrites (/jev-demo) and static files get a plain <a>.
const isRoute = (href: string) => href === "/" || href.startsWith("/projects")

// One row: `indent` spaces, a 2-char star column ("* " when current), then the label.
// A row with no href toggles its children (`open`/`onToggle`). `compact` drops the star column:
// the star hangs left of the label instead (in the gap), so the label never moves.
function Row({ node, indent, open, onToggle, compact }: { node: Node; indent: number; open?: boolean; onToggle?: () => void; compact?: boolean }) {
  const { name, href, active } = node
  const body = <>
    {compact
      ? active && <span aria-hidden className="absolute right-full mr-[0.25ch] font-bold">*</span>
      : <span className="whitespace-pre font-bold">{" ".repeat(indent) + (active ? "* " : "  ")}</span>}
    <span className={`text-nowrap${indent === 0 ? " font-bold" : ""}`}>{name}</span>
  </>

  const cls = "relative flex [&:hover_span:last-child]:underline"
  if (!href) return (
    <button type="button" onClick={onToggle} aria-expanded={open} className={`${cls} cursor-pointer`}>{body}</button>
  )
  const current = active ? "page" : undefined
  if (isRoute(href)) return <Link href={href} aria-current={current} className={cls}>{body}</Link>
  const ext = isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {}
  return <a href={href} {...ext} aria-current={current} className={cls}>{body}</a>
}

// The nav: a row below lg, a column at lg+. A toggle item opens its children in a separate
// outlined box outside the nav: under the item in the row, right of the nav in the column.
// One box at a time; outside click or navigation closes it. The parent carries the star.
function DropNav({ tree, column, className }: { tree: Node[]; column?: boolean; className: string }) {
  const pathname = usePathname()
  const [openName, setOpenName] = useState<string | null>(null)
  const ref = useRef<HTMLUListElement>(null)
  useMovable(ref, { fit: true })

  useEffect(() => setOpenName(null), [pathname])
  useEffect(() => {
    if (!openName) return
    const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as globalThis.Node)) setOpenName(null) }
    document.addEventListener("pointerdown", close)
    return () => document.removeEventListener("pointerdown", close)
  }, [openName])

  // Pull the box left if it would run past the right edge (16px gutter).
  const fit = (box: HTMLDivElement | null) => {
    if (!box) return
    box.style.translate = ""
    const over = box.getBoundingClientRect().right - (window.innerWidth - 16)
    if (over > 0) box.style.translate = `${-over}px`
  }

  // Offsets clear the nav's padding + 1px border, then a 0.5rem gap, and line the box's text up with the item.
  const layout = column
    ? { list: "w-fit flex-col gap-2 px-4", box: "top-[calc(-0.75rem-1px)] left-[calc(100%+1rem+1px+0.5rem)] px-4" }
    // row: as wide as the content box below it, items centered. 2ch gaps leave room for the star.
    : { list: "w-full max-w-3xl mx-auto justify-center flex-wrap gap-x-[2ch] gap-y-2 px-[1ch]", box: "top-[calc(100%+0.75rem+1px+0.5rem)] left-[calc(-0.75rem-1px)] px-3" }

  return (
    <ul ref={ref} data-bg-avoid className={`${className} list-none ${layout.list} py-3 border border-[var(--foreground)] bg-[var(--bubble-bg)]`}>
      {tree.map(n => {
        const open = openName === n.name
        const node = n.href ? n : { ...n, active: n.children?.some(c => c.active) }
        return (
          <li key={n.name} className="relative">
            <Row node={node} indent={0} compact={!column} open={open}
              onToggle={() => setOpenName(o => o === n.name ? null : n.name)}/>
            {open && n.children && (
              <div ref={fit} data-bg-avoid className={`absolute ${layout.box} z-30 w-max py-3 border border-[var(--foreground)] bg-[var(--bubble-bg)]`}>
                <ul className="list-none flex flex-col gap-2">
                  {n.children.map(c => <li key={c.name}><Row node={{ ...c, active: false }} indent={0} compact/></li>)}
                </ul>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// The site nav. Children only mark which parent gets the star.
export default function SideNav() {
  const pathname = usePathname()

  const tree: Node[] = [
    { name: "readme", href: "/", active: pathname === "/" },
    {
      name: "projects",
      children: projects.map(p => ({ name: p.name, href: p.href, active: pathname === p.href })),
    },
    { name: "blog", href: "https://substack.com/@minghanminghan" },
    { name: "contact", children: contacts },
  ]

  return (
    // below lg: px matches the content pages' px-8 md:px-16, so the row lines up with the box under it
    <nav className="h-fit px-8 md:px-16 lg:px-6 lg:py-6 text-base md:text-lg">
      <DropNav tree={tree} className="flex lg:hidden text-xs sm:text-base md:text-lg"/>
      <DropNav tree={tree} column className="hidden lg:flex"/>
    </nav>
  )
}
