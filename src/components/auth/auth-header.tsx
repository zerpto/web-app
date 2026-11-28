import clsx from "clsx";

type AuthHeaderProps = {
  title: string;
  description: React.ReactNode;
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  tone?: "brand" | "success" | "danger";
};

const tones = {
  brand:
    "bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20",
  success:
    "bg-accent-50 text-accent-600 ring-accent-100 dark:bg-accent-500/10 dark:text-accent-400 dark:ring-accent-500/20",
  danger:
    "bg-danger-50 text-danger-600 ring-danger-100 dark:bg-danger-500/10 dark:text-danger-400 dark:ring-danger-500/20",
};

export function AuthHeader({ title, description, icon: Icon, tone = "brand" }: AuthHeaderProps) {
  return (
    <div>
      {Icon && (
        <span
          className={clsx("mb-6 grid size-12 place-items-center rounded-xl ring-1", tones[tone])}
        >
          <Icon aria-hidden="true" className="size-6" />
        </span>
      )}
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
        {title}
      </h1>
      <p className="mt-2 text-sm/6 text-zinc-600 dark:text-zinc-400">{description}</p>
    </div>
  );
}
