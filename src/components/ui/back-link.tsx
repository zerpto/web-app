import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import Link from "next/link";

/**
 * `onNavigate` replaces the link's own navigation (e.g. stepping back in history); the `href`
 * still serves as the target for middle-click, copy-link and no-JS.
 */
export function BackLink({
  href,
  children,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={
        onNavigate
          ? (event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
              event.preventDefault();
              onNavigate();
            }
          : undefined
      }
      className="focus-visible:outline-brand-600 inline-flex items-center gap-1.5 rounded text-sm font-medium text-zinc-500 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:text-white"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}
