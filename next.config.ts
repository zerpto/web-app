import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  devIndicators: false,
  // @zerpto/ui ships TypeScript source.
  transpilePackages: ["@zerpto/ui"],
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
