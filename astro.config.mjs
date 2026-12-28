import { defineConfig } from "astro/config"
import tailwindcss from "@tailwindcss/vite"
import { satteri } from "@astrojs/markdown-satteri"

// Demos that are their own Vercel projects, served in place at these paths (vercel.json rewrites in
// production, this proxy in `astro dev`). Each one sets a basePath equal to its path here.
const DEMOS = {
  "/jev-demo": "https://jev-demo-mu.vercel.app",
  "/crow": "https://crow-phi-pink.vercel.app",
  "/sparrow": "https://sparrow-khaki.vercel.app",
  "/budgie": "https://budgie-sepia.vercel.app",
}

// Markdown HTML: images load lazily; `[text](/path "demo")` becomes data-demo (opens in the box);
// links to other apps on this domain get data-astro-reload, so the client router does a full load.
const route = href => href === "/" || href.startsWith("/projects/")
const sitePlugin = {
  name: "site",
  element: {
    filter: ["img", "a"],
    visit(node, ctx) {
      const p = node.properties
      if (node.tagName === "img") {
        ctx.setProperty(node, "loading", "lazy")
        ctx.setProperty(node, "decoding", "async")
        return
      }
      if (p.title === "demo") {
        ctx.setProperty(node, "title", null)
        ctx.setProperty(node, "dataDemo", "")
      }
      if (typeof p.href === "string" && p.href.startsWith("/") && !route(p.href)) ctx.setProperty(node, "dataAstroReload", "")
    },
  },
}

export default defineConfig({
  server: { port: 3000 }, // same port as before the move to Astro
  trailingSlash: "never",
  build: { format: "file" },
  markdown: { processor: satteri({ hastPlugins: [sitePlugin] }) },
  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: Object.fromEntries(Object.entries(DEMOS).map(([path, target]) => [path, { target, changeOrigin: true }])),
    },
  },
})
