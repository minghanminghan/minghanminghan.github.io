import { readFile } from "node:fs/promises"
import path from "node:path"
import Markdown from "react-markdown"
import DemoBox, { DemoLink } from "./DemoBox"

// the browser fetches each markdown image only when it scrolls near it
function LazyImg({ node, ...props }: React.ComponentProps<"img"> & { node?: unknown }) {
  void node // react-markdown's AST node; not a DOM attribute
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img {...props} loading="lazy" decoding="async"/>
}

// `[text](/path "demo")` opens the page inside the box (DemoBox) instead of navigating
function Link({ node, title, href, ...props }: React.ComponentProps<"a"> & { node?: unknown }) {
  void node
  if (title === "demo" && href) return <DemoLink href={href}>{props.children}</DemoLink>
  return <a href={href} title={title} {...props}/>
}

// Renders content/<file> in the outlined box. Rendered on the server.
// The box sits in the middle of the free space and grows out from there; once it is
// full height it scrolls, and the page does not (md-page in globals.css).
export default async function MarkdownPage({ file }: { file: string }) {
  const src = await readFile(path.join(process.cwd(), "content", file), "utf8").catch(() => null)

  return (
    <div className="md-page w-full flex-1 min-h-0 px-8 md:px-16 flex justify-center items-center">
      {src !== null && (
        <DemoBox className="md w-full max-w-3xl max-h-full overflow-y-auto overscroll-contain border border-[var(--foreground)] bg-[var(--bubble-bg)] px-6 py-5 md:px-8 md:py-6">
          <Markdown components={{ img: LazyImg, a: Link }}>{src}</Markdown>
        </DemoBox>
      )}
    </div>
  )
}
