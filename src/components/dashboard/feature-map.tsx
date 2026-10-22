"use client";

import {
  AdjustmentsHorizontalIcon,
  ArchiveBoxIcon,
  ArrowPathRoundedSquareIcon,
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BookOpenIcon,
  BuildingLibraryIcon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  CheckBadgeIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  CubeIcon,
  CubeTransparentIcon,
  DocumentCheckIcon,
  DocumentTextIcon,
  HomeModernIcon,
  IdentificationIcon,
  InboxArrowDownIcon,
  QueueListIcon,
  ReceiptPercentIcon,
  ReceiptRefundIcon,
  ScaleIcon,
  Squares2X2Icon,
  TableCellsIcon,
  TruckIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import {
  Background,
  Controls,
  type Edge,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import Link from "next/link";
import { createContext, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useMyPendingApprovals } from "@/lib/approvals";
import {
  FEATURE_EDGES,
  FEATURE_NODES,
  type FeatureNodeDef,
  LANES,
  type NodeStatus,
  relatedNodes,
} from "@/lib/feature-map";
import { useTaxSettings } from "@/lib/tax";

const ICONS: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  book: BookOpenIcon,
  percent: ReceiptPercentIcon,
  id: IdentificationIcon,
  cube: CubeIcon,
  cubes: CubeTransparentIcon,
  home: HomeModernIcon,
  users: UsersIcon,
  store: BuildingStorefrontIcon,
  scale: ScaleIcon,
  grid: Squares2X2Icon,
  clipboard: ClipboardDocumentListIcon,
  check: ClipboardDocumentCheckIcon,
  truck: TruckIcon,
  doc: DocumentTextIcon,
  doccheck: DocumentCheckIcon,
  cash: BanknotesIcon,
  badge: CheckBadgeIcon,
  inbox: InboxArrowDownIcon,
  receipt: ReceiptRefundIcon,
  sliders: AdjustmentsHorizontalIcon,
  arrows: ArrowPathRoundedSquareIcon,
  switch: ArrowsRightLeftIcon,
  archive: ArchiveBoxIcon,
  down: ArrowTrendingDownIcon,
  trend: ArrowTrendingUpIcon,
  bank: BuildingLibraryIcon,
  list: QueueListIcon,
  calendar: CalendarDaysIcon,
  table: TableCellsIcon,
};

const LANE_WIDTH = 248;
const NODE_WIDTH = 208;
const ROW_HEIGHT = 92;
const TOP = 56;

type Tone = "warn" | "todo" | "ok" | "idle";
type FeatureData = { def: FeatureNodeDef };
type LaneData = { lane: (typeof LANES)[number] };

/** Which nodes are lit while one is hovered or focused; `null` lights everything. */
const FocusContext = createContext<Set<string> | null>(null);

const DESKTOP = "(min-width: 1024px)";

/** True on laptop/desktop widths (Tailwind `lg`); false during server render. */
function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(DESKTOP);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/**
 * Dashboard section: every feature as a node, wired by prerequisites and document flow.
 * Phones and tablets don't have the width for it, so it is only mounted from `lg` up
 * (which also skips its status queries there).
 */
export function FeatureMap() {
  return useIsDesktop() ? <FeatureMapCanvas /> : null;
}

function FeatureMapCanvas() {
  const t = useTranslations("featureMap");
  const { resolvedTheme } = useTheme();
  const [active, setActive] = useState<string | null>(null);

  const chain = useMemo(() => (active ? relatedNodes(active) : null), [active]);
  const lit = useMemo(() => (chain ? new Set([...chain.up, ...chain.down]) : null), [chain]);

  const nodes = useMemo<Node[]>(
    () => [
      ...LANES.map((lane, index) => ({
        id: `lane:${lane}`,
        type: "lane",
        position: { x: index * LANE_WIDTH, y: 0 },
        data: { lane } satisfies LaneData,
        draggable: false,
        selectable: false,
        focusable: false,
      })),
      ...FEATURE_NODES.map((def) => ({
        id: def.id,
        type: "feature",
        position: { x: LANES.indexOf(def.lane) * LANE_WIDTH, y: TOP + def.row * ROW_HEIGHT },
        data: { def } satisfies FeatureData,
        draggable: false,
        selectable: false,
      })),
    ],
    [],
  );

  const edges = useMemo<Edge[]>(
    () =>
      FEATURE_EDGES.map(([source, target, kind]) => {
        const sameLane =
          FEATURE_NODES.find((n) => n.id === source)?.lane ===
          FEATURE_NODES.find((n) => n.id === target)?.lane;
        const highlighted = chain
          ? (chain.up.has(source) && chain.up.has(target)) ||
            (chain.down.has(source) && chain.down.has(target))
          : false;
        const color = highlighted ? "var(--color-brand-600)" : "var(--map-edge)";
        return {
          id: `${source}->${target}`,
          source,
          target,
          sourceHandle: sameLane ? "bottom" : "right",
          targetHandle: sameLane ? "top" : "left",
          type: "smoothstep",
          focusable: false,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color },
          style: {
            stroke: color,
            strokeWidth: highlighted ? 2 : 1.25,
            strokeDasharray: kind === "requires" ? "5 4" : undefined,
            opacity: chain && !highlighted ? 0.15 : 1,
          },
        };
      }),
    [chain],
  );

  return (
    <section aria-labelledby="feature-map-title" className="hidden space-y-3 lg:block">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="feature-map-title"
            className="text-base font-semibold text-zinc-900 dark:text-white"
          >
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("description")}</p>
        </div>
        <Legend />
      </div>
      <div
        className="h-[640px] overflow-hidden rounded-2xl bg-zinc-50 ring-1 ring-zinc-200 [--map-edge:var(--color-zinc-400)] dark:bg-white/[0.02] dark:ring-white/10 dark:[--map-edge:var(--color-zinc-600)]"
        onMouseLeave={() => setActive(null)}
      >
        <FocusContext.Provider value={lit}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            colorMode={resolvedTheme === "dark" ? "dark" : "light"}
            onNodeMouseEnter={(_, node) => node.type === "feature" && setActive(node.id)}
            onNodeMouseLeave={() => setActive(null)}
            onFocusCapture={(event) => {
              const id = (event.target as HTMLElement)
                .closest("[data-feature]")
                ?.getAttribute("data-feature");
              if (id) setActive(id);
            }}
            onBlurCapture={() => setActive(null)}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            zoomOnScroll={false}
            panOnScroll={false}
            preventScrolling={false}
            fitView
            fitViewOptions={{ padding: 0.08 }}
            minZoom={0.35}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={24} size={1} />
            <Controls showInteractive={false} position="bottom-right" />
          </ReactFlow>
        </FocusContext.Provider>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("hint")}</p>
    </section>
  );
}

function Legend() {
  const t = useTranslations("featureMap.legend");
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-600 dark:text-zinc-400">
      <li className="flex items-center gap-2">
        <svg aria-hidden="true" width="28" height="6">
          <line x1="0" y1="3" x2="28" y2="3" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        {t("flow")}
      </li>
      <li className="flex items-center gap-2">
        <svg aria-hidden="true" width="28" height="6">
          <line
            x1="0"
            y1="3"
            x2="28"
            y2="3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        </svg>
        {t("requires")}
      </li>
      {(["warn", "todo", "ok"] as const).map((tone) => (
        <li key={tone} className="flex items-center gap-2">
          <Dot tone={tone} />
          {t(tone)}
        </li>
      ))}
    </ul>
  );
}

function Dot({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "size-2 shrink-0 rounded-full",
        tone === "warn" && "bg-brand-500",
        tone === "todo" && "bg-danger-500",
        tone === "ok" && "bg-accent-500",
        tone === "idle" && "bg-zinc-300 dark:bg-zinc-600",
      )}
    />
  );
}

function LaneNode({ data }: NodeProps<Node<LaneData>>) {
  const t = useTranslations("featureMap.lanes");
  return (
    <div
      style={{ width: NODE_WIDTH }}
      className="px-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400"
    >
      {t(data.lane)}
    </div>
  );
}

const handle = "!size-1.5 !min-h-0 !min-w-0 !border-0 !bg-transparent";

function FeatureNode({ data }: NodeProps<Node<FeatureData>>) {
  const t = useTranslations();
  const lit = useContext(FocusContext);
  const { def } = data;
  const Icon = ICONS[def.icon] ?? CubeIcon;
  const dimmed = lit !== null && !lit.has(def.id);

  return (
    <>
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className={handle}
        isConnectable={false}
      />
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className={handle}
        isConnectable={false}
      />
      <Link
        href={def.href}
        data-feature={def.id}
        style={{ width: NODE_WIDTH }}
        className={clsx(
          "nodrag nopan group focus-visible:outline-brand-600 flex items-start gap-3 rounded-xl bg-white p-3 shadow-xs ring-1 transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-zinc-900",
          dimmed
            ? "opacity-30 ring-zinc-200 dark:ring-white/10"
            : "hover:ring-brand-400 dark:hover:ring-brand-500/60 ring-zinc-200 dark:ring-white/10",
          lit?.has(def.id) && "ring-brand-300 dark:ring-brand-500/40",
        )}
      >
        <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-8 shrink-0 place-items-center rounded-lg ring-1">
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="group-hover:text-brand-700 dark:group-hover:text-brand-400 block truncate text-sm font-medium text-zinc-900 dark:text-white">
            {t(def.label as Parameters<typeof t>[0])}
          </span>
          {def.status ? (
            <StatusLine status={def.status} nodeId={def.id} />
          ) : (
            <span className="mt-0.5 block text-xs text-zinc-400">{t("featureMap.open")}</span>
          )}
        </span>
      </Link>
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className={handle}
        isConnectable={false}
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className={handle}
        isConnectable={false}
      />
    </>
  );
}

const nodeTypes = { feature: FeatureNode, lane: LaneNode };

function StatusText({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
      <Dot tone={tone} />
      <span className="truncate">{children}</span>
    </span>
  );
}

function StatusLine({ status, nodeId }: { status: NodeStatus; nodeId: string }) {
  if (status.kind === "pkp") return <PkpStatus />;
  if (status.kind === "approvals") return <ApprovalsStatus />;
  return <ListStatus status={status} nodeId={nodeId} />;
}

/** Counts one page of up to 100 rows; "100+" when there are more. */
function ListStatus({
  status,
  nodeId,
}: {
  status: Extract<NodeStatus, { path: string }>;
  nodeId: string;
}) {
  const t = useTranslations("featureMap");
  const list = useCursorList(status.path, { limit: 100, filters: status.filters as never });
  if (list.isPending) return <StatusText tone="idle">…</StatusText>;
  if (list.isError) return <StatusText tone="idle">{t("unavailable")}</StatusText>;
  const where = status.where as ((row: unknown) => boolean) | undefined;
  const count = where ? list.rows.filter(where).length : list.rows.length;
  const shown = list.hasNextPage ? `${count}+` : String(count);
  const key = `status.${nodeId}` as Parameters<typeof t>[0];

  if (status.kind === "setup") {
    return count === 0 ? (
      <StatusText tone="warn">{t("notSetUp")}</StatusText>
    ) : (
      <StatusText tone="ok">{t(key, { count: shown })}</StatusText>
    );
  }
  return count === 0 ? (
    <StatusText tone="ok">{t("allClear")}</StatusText>
  ) : (
    <StatusText tone="todo">{t(key, { count: shown })}</StatusText>
  );
}

function PkpStatus() {
  const t = useTranslations("featureMap");
  const settings = useTaxSettings();
  if (settings.isPending) return <StatusText tone="idle">…</StatusText>;
  if (!settings.data) return <StatusText tone="idle">{t("unavailable")}</StatusText>;
  return settings.data.pkpStatus ? (
    <StatusText tone="ok">{t("pkpYes")}</StatusText>
  ) : (
    <StatusText tone="warn">{t("pkpNo")}</StatusText>
  );
}

function ApprovalsStatus() {
  const t = useTranslations("featureMap");
  const { count, more, isPending } = useMyPendingApprovals();
  if (isPending) return <StatusText tone="idle">…</StatusText>;
  return count === 0 ? (
    <StatusText tone="ok">{t("allClear")}</StatusText>
  ) : (
    <StatusText tone="todo">
      {t("status.approvals", { count: more ? `${count}+` : String(count) })}
    </StatusText>
  );
}
