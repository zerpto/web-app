import clsx from "clsx";
import { Section } from "./detail";
import { PageContainer, TableSkeleton } from "./page";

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

/** Title row spaced like `PageHeader` (`my-6`), so the page doesn't jump when it loads. */
function PageHeaderSkeleton() {
  return (
    <div className="my-6 flex items-center gap-6">
      <Bone className="h-8 w-48" />
      <Bone className="hidden h-4 w-72 lg:block" />
    </div>
  );
}

/** Title + description row, for the pages that still use cards (`PlansSkeleton`, `InvoiceSkeleton`). */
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
 * stays put). Built from the same pieces as a loaded page: header, then full-bleed sections
 * (a toolbar and a list).
 */
export function PageSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <PageContainer>
      <div aria-busy="true" className="animate-pulse">
        <PageHeaderSkeleton />
        <Section.Wrapper>
          {children ?? (
            <>
              <Section>
                <Section.Content>
                  <Bone className="h-9 w-72 max-w-full" />
                </Section.Content>
              </Section>
              <Section>
                <TableSkeleton rows={5} />
              </Section>
            </>
          )}
        </Section.Wrapper>
      </div>
    </PageContainer>
  );
}

/** Cash accounts: a toolbar band, then a grid of account cards. */
export function CardGridSkeleton() {
  return (
    <PageSkeleton>
      <Section>
        <Section.Content className="flex items-center justify-between">
          <Bone className="h-9 w-56" />
          <Bone className="h-9 w-32" />
        </Section.Content>
      </Section>
      <Section>
        <Section.Content className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-xl p-4 ring-1 ring-zinc-200 dark:ring-white/10"
            >
              <Bone className="h-4 w-32" />
              <Bone className="h-7 w-40" />
              <Bone className="h-3 w-24" />
            </div>
          ))}
        </Section.Content>
      </Section>
    </PageSkeleton>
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
