import clsx from "clsx";

/** Grey placeholder block. Parents set `animate-pulse` and `aria-busy`. */
export function Bone({ className }: { className?: string }) {
  return <div className={clsx("rounded-md bg-zinc-200 dark:bg-white/10", className)} />;
}

function SkeletonCard({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div
      className={clsx(
        "rounded-2xl bg-white ring-1 ring-zinc-200 dark:bg-white/5 dark:ring-white/10",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Title + description row, like `PageHeader`. */
function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Bone className="h-7 w-48" />
      <Bone className="h-4 w-72 max-w-full" />
    </div>
  );
}

/**
 * Shown by `loading.tsx` while the next page loads, inside the app shell (so the sidebar
 * stays put). Generic on purpose: header plus a card and a list.
 */
export function PageSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-8">
      <HeaderSkeleton />
      <SkeletonCard className="space-y-4 p-6">
        <Bone className="h-4 w-32" />
        <Bone className="h-8 w-56" />
        <div className="grid gap-4 pt-2 sm:grid-cols-3">
          <Bone className="h-12" />
          <Bone className="h-12" />
          <Bone className="h-12" />
        </div>
      </SkeletonCard>
      <SkeletonCard className="divide-y divide-zinc-200 dark:divide-white/10">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4 px-6 py-4">
            <Bone className="size-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <Bone className="h-3.5 w-40" />
              <Bone className="h-3 w-56 max-w-full" />
            </div>
            <Bone className="h-5 w-16" />
          </div>
        ))}
      </SkeletonCard>
    </div>
  );
}

export function PlansSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-8">
      <Bone className="h-4 w-20" />
      <HeaderSkeleton />
      <div className="flex justify-center">
        <Bone className="h-11 w-60 rounded-full" />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} className="h-96" />
        ))}
      </div>
    </div>
  );
}

export function InvoiceSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-6">
      <Bone className="h-4 w-28" />
      <Bone className="h-8 w-64" />
      <SkeletonCard className="h-96" />
    </div>
  );
}

/** Auth pages: heading, a few fields and a button. */
export function AuthSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-6">
      <div className="space-y-2">
        <Bone className="h-8 w-56" />
        <Bone className="h-4 w-64 max-w-full" />
      </div>
      <Bone className="h-11" />
      <Bone className="h-11" />
      <Bone className="h-11" />
    </div>
  );
}
