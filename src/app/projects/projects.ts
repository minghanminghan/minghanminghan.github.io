// Add a project: one entry here. It shows in the side nav under "projects".
// A project with an href under /projects/ gets a page there, from content/projects/<slug>.md.
export type Project = { name: string; href: string }

export const projects: Project[] = [
  { name: "the birds", href: "/projects/the-birds" },
  { name: "jev demo", href: "/jev-demo" },
  { name: "visualizations", href: "/projects/visualizations" },
]

export const slugOf = (s: string) => s.split("/").pop()!.replaceAll(" ", "-")
