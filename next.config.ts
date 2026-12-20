import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// TEMPORARY: while `@zerpto/ui` is `link:../web.ui` (see README), the linked source lives outside this
// project and has its own node_modules. Widen the Turbopack root to the monorepo and pin the packages
// that must exist once (React, Headless UI, Heroicons, clsx, React Aria, and react-pdf / pdf.js for
// `@zerpto/ui/attachments`) to this app's copies. Remove this block when package.json goes back to
// the released tag.
const shared = [
  "react",
  "react-dom",
  "@headlessui/react",
  "@heroicons/react",
  "clsx",
  "react-pdf",
  "pdfjs-dist",
  // `DateField` (React Aria): one copy, so its locale context is the app's own.
  "react-aria-components",
  "@internationalized/date",
];
const here = (name: string) => path.join(__dirname, "node_modules", name);
const alias = Object.fromEntries(shared.flatMap((name) => [[name, here(name)]]));
const subpathAlias = Object.fromEntries(shared.map((name) => [`${name}/*`, `${here(name)}/*`]));
// Turbopack reads an alias target as relative to the app directory (an absolute path is taken as
// relative to its root), so give it app-relative paths.
const turbopackAlias = Object.fromEntries(
  Object.entries({ ...alias, ...subpathAlias }).map(([key, target]) => [
    key,
    "./" + path.relative(__dirname, target).split(path.sep).join("/"),
  ]),
);

const nextConfig: NextConfig = {
  devIndicators: false,
  // @zerpto/ui ships TypeScript source.
  transpilePackages: ["@zerpto/ui"],
  // Same as the Turbopack root (Next wants them equal). In Docker this is /app, so the standalone
  // server is always at .next/standalone/web.app/server.js (see the Dockerfile).
  outputFileTracingRoot: path.join(__dirname, ".."),
  turbopack: {
    root: path.join(__dirname, ".."),
    resolveAlias: turbopackAlias,
  },
  webpack(config) {
    config.resolve.alias = { ...config.resolve.alias, ...alias };
    return config;
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
