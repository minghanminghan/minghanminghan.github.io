"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { projects } from "../projects/projects"

type Node = { name: string; href?: string; active?: boolean; startOpen?: boolean; children?: Node[] }

const contacts: Node[] = [
  { name: "github", href: "https://github.com/minghanminghan/" },
  { name: "linkedin", href: "https://www.linkedin.com/in/andrewminghanjiang/" },
]

const isExternal = (href: string) => !href.startsWith("/")
// Next routes get <Link>. Rewrites (/jev-demo) and static files get a plain <a>.
const isRoute = (href: string) => href === "/" || href.startsWith("/projects")

// One row: `indent` spaces, a 2-char star column ("* " when current), then the label.
// A row with no href toggles its children (`open`/`onToggle`).
function Row({ node, indent, open, onToggle }: { node: Node; indent: number; open?: boolean; onToggle?: () => void }) {
  const { name, href, active } = node
  const body = <>
    <span className="whitespace-pre font-bold">{" ".repeat(indent) + (active ? "* " : "  ")}</span>
    <span className={`text-nowrap${indent === 0 ? " font-bold" : ""}`}>{name}</span>
  </>

  const cls = "flex [&:hover_span:last-child]:underline"
  if (!href) return (
    <button type="button" onClick={onToggle} aria-expanded={open} className={`${cls} cursor-pointer`}>{body}</button>
  )
  const current = active ? "page" : undefined
  if (isRoute(href)) return <Link href={href} aria-current={current} className={cls}>{body}</Link>
  const ext = isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {}
  return <a href={href} {...ext} aria-current={current} className={cls}>{body}</a>
}

function Tree({ nodes, depth }: { nodes: Node[]; depth: number }) {
  return (
    <ul className="list-none flex flex-col gap-2">
      {nodes.map(n => <TreeItem key={n.name} node={n} depth={depth}/>)}
    </ul>
  )
}

// Linked rows always show their children; a toggle row (no href) starts closed unless `startOpen`.
function TreeItem({ node, depth }: { node: Node; depth: number }) {
  const [open, setOpen] = useState(!!node.startOpen)
  const shown = node.href ? node.children : open ? node.children : undefined
  return (
    <li className="flex flex-col gap-2">
      <Row node={node} indent={depth * 2} open={open} onToggle={() => setOpen(o => !o)}/>
      {shown && <Tree nodes={shown} depth={depth + 1}/>}
    </li>
  )
}

// The site nav as one tree. "projects" is a toggle; it starts open on a project page.
export default function SideNav() {
  const pathname = usePathname()

  const tree: Node[] = [
    { name: "readme", href: "/", active: pathname === "/" },
    {
      name: "projects",
      startOpen: pathname.startsWith("/projects/"),
      children: projects.map(p => ({ name: p.name, href: p.href, active: pathname === p.href })),
    },
    { name: "blog", href: "https://substack.com/@minghanminghan" },
    { name: "contact", children: contacts },
  ]

  return (
    <nav className="h-fit text-base md:text-lg lg:px-6 lg:py-6">
      <div data-bg-avoid className="w-fit border border-[var(--foreground)] bg-[var(--bubble-bg)] px-4 py-3">
        <Tree nodes={tree} depth={0}/>
      </div>
    </nav>
  )
}
