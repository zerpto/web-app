import clsx from "clsx";
import Link from "next/link";

export function TextLink({ className, ...props }: React.ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={clsx(
        "text-brand-600 hover:text-brand-500 focus-visible:outline-brand-600 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2",
        className,
      )}
    />
  );
}
