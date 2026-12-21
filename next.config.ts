import type { NextConfig } from "next";

// The crow, sparrow and budgie demos are their own Vercel projects, built with NEXT_PUBLIC_DEMO=1 and a
// basePath of /crow, /sparrow or /budgie. They keep all data in the visitor's browser.
const CROW_DEMO = process.env.CROW_DEMO_URL ?? "https://crow-phi-pink.vercel.app";
const SPARROW_DEMO = process.env.SPARROW_DEMO_URL ?? "https://sparrow-khaki.vercel.app";
const BUDGIE_DEMO = process.env.BUDGIE_DEMO_URL ?? "https://budgie-2khsiayn3-minghanminghans-projects.vercel.app";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname
  },
  // output: "export",
  // distDir: "out",
  images: { unoptimized: true },
  // The jev demo is its own Vercel project. This serves it in place at
  // /jev-demo instead of redirecting to its own host, so the demo lives on
  // this domain. The other project sets `basePath: "/jev-demo"`, which is what
  // keeps its /_next/* asset URLs inside this rule.
  async rewrites() {
    return [
      {
        source: "/jev-demo",
        destination: "https://jev-demo-mu.vercel.app/jev-demo"
      },
      {
        source: "/jev-demo/:path*",
        destination: "https://jev-demo-mu.vercel.app/jev-demo/:path*"
      },
      { source: "/crow", destination: `${CROW_DEMO}/crow` },
      { source: "/crow/:path*", destination: `${CROW_DEMO}/crow/:path*` },
      { source: "/sparrow", destination: `${SPARROW_DEMO}/sparrow` },
      { source: "/sparrow/:path*", destination: `${SPARROW_DEMO}/sparrow/:path*` },
      { source: "/budgie", destination: `${BUDGIE_DEMO}/budgie` },
      { source: "/budgie/:path*", destination: `${BUDGIE_DEMO}/budgie/:path*` }
    ];
  },
  async redirects() {
    return [
      // no projects index page; old links go home
      { source: "/projects", destination: "/", permanent: false },
      {
        source: "/projects/ascii-art",
        destination: "/ascii-art.html",
        permanent: true
      }
    ];
  }
};

export default nextConfig;
