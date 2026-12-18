// One figure in its own card, for the row of sums above a list: label, big value, a note, and an
// optional small chart under it (a trend line). The value stays the focus; the chart is quiet.
// Presentational: every text and the chart are passed in.

import { DocCard, DocFigure } from "@zerpto/ui";

export function FigureCard({
  label,
  value,
  note,
  danger,
  chart,
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  danger?: boolean;
  /** Under the figure, full width of the card. */
  chart?: React.ReactNode;
}) {
  return (
    <DocCard bodyClassName="flex flex-col gap-2 px-4 py-3">
      <DocFigure
        size="md"
        label={label}
        value={value}
        note={note}
        tone={danger ? "danger" : undefined}
      />
      {chart}
    </DocCard>
  );
}

/** The row of figure cards above a list's table, in the content area beside the sidebar. */
export function FigureCards({ children }: { children: React.ReactNode }) {
  return (
    // As many across as fit at 14rem or more each, all the same width.
    <div className="my-3 grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">{children}</div>
  );
}
