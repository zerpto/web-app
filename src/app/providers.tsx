"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import NextTopLoader from "nextjs-toploader";
import { useState } from "react";
import { Toaster } from "sonner";

function AppToaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      position="top-center"
      richColors
      closeButton
      theme={resolvedTheme === "dark" ? "dark" : "light"}
    />
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Auth failures are handled by the API client (refresh + redirect), so one retry is enough.
          queries: { staleTime: 60_000, retry: 1 },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        {/* Starts on click, before the server answers, so slow navigations never feel dead. */}
        <NextTopLoader
          color="var(--color-brand-600)"
          height={3}
          showSpinner={false}
          shadow={false}
          crawlSpeed={150}
          zIndex={100}
        />
        {children}
        <AppToaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
