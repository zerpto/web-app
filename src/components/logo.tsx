import clsx from "clsx";

/** Merah-putih mark: white "Z" on Indonesian red, with a green accent dot. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        "relative grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-600/30",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
        <path
          d="M7 7h10L7 17h10"
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-accent-500 ring-2 ring-white dark:ring-zinc-950"
      />
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">Zerpto</span>
    </span>
  );
}
