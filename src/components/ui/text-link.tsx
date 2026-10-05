import clsx from "clsx";
import Link from "next/link";

export function TextLink({ className, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={clsx(
        "font-medium text-brand-600 transition-colors hover:text-brand-500 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-400 dark:hover:text-brand-300",
        className,
      )}
    />
  );
}
