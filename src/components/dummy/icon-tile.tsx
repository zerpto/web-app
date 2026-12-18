// A small square with an icon in it, in front of a name in a list or a picker: what kind of thing
// the row is, at the size of a logo. Presentational: the caller picks the icon and the tone.

import clsx from "clsx";

const TONES = {
  neutral: "bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-300",
  brand: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  accent: "bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-300",
} as const;

export function IconTile({
  icon: Icon,
  tone = "neutral",
  size = "sm",
  className,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  tone?: keyof typeof TONES;
  /** `sm` sits in a table row (20px), `md` beside a page title (36px). */
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "grid shrink-0 place-items-center",
        size === "sm" ? "size-5 rounded-[5px]" : "size-9 rounded-lg",
        TONES[tone],
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-3" : "size-5"} />
    </span>
  );
}
