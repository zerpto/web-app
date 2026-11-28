"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { NotePane } from "@/components/orders/receipt-parts";
import { Section } from "@/components/ui/detail";

/**
 * The receipt form's layout for a document with attachments: the files in a sticky pane on the
 * left, the form's sections stacked on the right (`SplitSection`). Files are only staged in the
 * browser (`file` / `onChange`) until the API can store them.
 */
export function SplitForm({
  file,
  onChange,
  disabled,
  children,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("attachments");
  return (
    <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
      <Section.Left>
        <NotePane
          title={t("title")}
          subtitle={t("hint")}
          dropLabel={t("drop")}
          hint={t("dropHint")}
          file={file ? { name: file.name, size: file.size, type: file.type, local: file } : null}
          onPick={onChange}
          onRemove={file ? () => onChange(null) : undefined}
          disabled={disabled}
        />
      </Section.Left>
      <Section.Wrapper>{children}</Section.Wrapper>
    </div>
  );
}

/**
 * A section in the right column. Its content pads with the gutter (the sidebar passes behind the
 * left pane, not this column), so `--row-start` is reset for everything inside.
 */
export function SplitSection({
  title,
  subtitle,
  className,
  children,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Section.Right title={title} subtitle={subtitle} className={className}>
      <div className={clsx("[--row-start:var(--gutter)]", (title || subtitle) && "pt-0")}>
        {children}
      </div>
    </Section.Right>
  );
}
