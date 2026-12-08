import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { projects, slugOf } from "../projects"
import MarkdownPage from "../../ui/MarkdownPage"

type Props = { params: Promise<{ slug: string }> }

const pages = projects.filter(p => p.href.startsWith("/projects/"))
const find = (slug: string) => pages.find(p => slugOf(p.href) === slug)

export const dynamicParams = false
export const generateStaticParams = () => pages.map(p => ({ slug: slugOf(p.href) }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: find((await params).slug)?.name }
}

// Page content comes from content/projects/<slug>.md.
export default async function ProjectPage({ params }: Props) {
  const slug = (await params).slug
  if (!find(slug)) notFound()
  return <MarkdownPage file={`projects/${slug}.md`}/>
}
