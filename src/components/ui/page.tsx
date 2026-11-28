"use client";

import { PageHeader as BasePageHeader, type PageHeaderProps } from "@zerpto/ui";
import { type Crumb, useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { useNavIcon } from "@/components/app/use-nav-icon";

// Everything but `PageHeader` lives in `@zerpto/ui` (../web.ui). Change it there.
export {
  Card,
  EmptyState,
  PageContainer,
  PageFooter,
  QueryError,
  SettingsSection,
  TableSkeleton,
} from "@zerpto/ui";

/**
 * Title row for app pages. The title carries the page's left-menu icon (found from the URL, see
 * `useNavIcon`); pass `icon` to override it, or `icon={null}` for none.
 */
export function PageHeader({
  icon,
  crumbs,
  ...props
}: PageHeaderProps & {
  /** The breadcrumb trail after "Dashboard", when the URL-derived one is wrong (see `useCrumbs`). */
  crumbs?: Crumb[];
}) {
  const navIcon = useNavIcon();
  useBreadcrumbTrail(crumbs);
  return <BasePageHeader {...props} icon={icon === undefined ? navIcon?.icon : icon} />;
}
