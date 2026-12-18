"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * A list item that shows `label` in a tooltip to its right on hover and on keyboard focus, for
 * the collapsed sidebar, where items are icons only. The tooltip is rendered on <body> with fixed
 * positioning, so the sidebar's scrolling and rounded clipping don't cut it off, and it sits above
 * docked panels. It is `aria-hidden`: the item's own (visually hidden) text is what assistive tech
 * reads. With `label` null it is a plain <li>.
 */
export function RailTooltipItem({
  label,
  className,
  children,
}: {
  label: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const show = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setAt({ top: rect.top + rect.height / 2, left: rect.right + 16 });
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setAt(null);
  };

  // A scroll (of the menu or the page) moves the item away from its tooltip: hide it.
  useEffect(() => {
    if (!at) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [at]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!label) return <li className={className}>{children}</li>;

  return (
    <li
      className={className}
      onMouseEnter={(event) => {
        const el = event.currentTarget;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => show(el), 120);
      }}
      onMouseLeave={hide}
      onFocus={(event) => {
        if ((event.target as HTMLElement).matches(":focus-visible")) show(event.currentTarget);
      }}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {at &&
        createPortal(
          <span
            aria-hidden="true"
            style={{ top: at.top, left: at.left }}
            className="pointer-events-none fixed z-[60] -translate-y-1/2 rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
          >
            {/* A small arrow on the left edge, pointing back at the item. */}
            <span className="absolute top-1/2 -left-1 size-2 -translate-y-1/2 rotate-45 rounded-[1px] bg-inherit" />
            <span className="relative">{label}</span>
          </span>,
          document.body,
        )}
    </li>
  );
}
