import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  devIndicators: false,
  // @zerpto/ui ships TypeScript source.
  transpilePackages: ["@zerpto/ui"],
  // The root lets Turbopack resolve the linked packages (../web.sdk, ../web.ui).
  turbopack: {
    root: path.join(__dirname, ".."),
    // The linked package has its own node_modules; without this its imports would load a second
    // copy of Headless UI (separate contexts and dialog stack).
    resolveAlias: {
      "@headlessui/react": "./node_modules/@headlessui/react",
      "@heroicons/react/*": "./node_modules/@heroicons/react/*",
      clsx: "./node_modules/clsx",
    },
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
