import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Geist, Geist_Mono } from "next/font/google";
import { AppUiProvider } from "@/components/ui/ui-provider";
import { runtimeEnvScript } from "@/lib/runtime-env";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { template: "%s · Zerpto", default: "Zerpto" },
    description: t("description"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Render per request, so the settings below are the running server's, not the build's.
  await connection();
  const locale = await getLocale();

  return (
    // next-themes writes the theme class before hydration.
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Before anything runs in the browser: see `lib/runtime-env.ts`. */}
        <script dangerouslySetInnerHTML={{ __html: runtimeEnvScript() }} />
      </head>
      <body className="min-h-full">
        <NextIntlClientProvider>
          <Providers>
            <AppUiProvider>{children}</AppUiProvider>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
