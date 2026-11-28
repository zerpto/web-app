"use client";

import { CalendarDateTime, fromDate, parseDateTime } from "@internationalized/date";
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/16/solid";
import { ExclamationCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/16/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  I18nProvider,
  Label,
  Popover,
  Text,
} from "react-aria-components";

type DateTimeFieldProps = {
  label: string;
  /** `YYYY-MM-DDTHH:mm:ss` (the same string a `datetime-local` input uses), or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: React.ReactNode;
  disabled?: boolean;
  name?: string;
  /** The timezone the value is in (the tenant's). Warns when the browser's differs. */
  timeZone?: string;
  /** Down to the second (default), the minute, or the date alone as `YYYY-MM-DDT00:00:00`. */
  granularity?: "second" | "minute" | "day";
};

/** Day, month, year order (`dd-MM-yyyy HH:mm:ss`) in every app language. */
const FIELD_LOCALE = "en-GB";

function literal(text: string) {
  if (text.includes("/")) return "-";
  if (text.includes(",")) return " ";
  return text;
}

function parse(value: string): CalendarDateTime | null {
  try {
    return value ? parseDateTime(value) : null;
  } catch {
    return null;
  }
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function format(value: CalendarDateTime) {
  return `${value.year}-${pad(value.month)}-${pad(value.day)}T${pad(value.hour)}:${pad(value.minute)}:${pad(value.second)}`;
}

/**
 * Date and time picker (React Aria) styled like `TextField`. The value is a plain string so it
 * drops into react-hook-form and the existing zod schemas; the picker follows the app locale.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  name,
  timeZone,
  granularity = "second",
}: DateTimeFieldProps) {
  const t = useTranslations("common");
  const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const differs =
    Boolean(timeZone) &&
    fromDate(new Date(), timeZone as string).offset !== -new Date().getTimezoneOffset() * 60_000;
  return (
    <I18nProvider locale={FIELD_LOCALE}>
      <DatePicker
        name={name}
        value={parse(value)}
        onChange={(next) => onChange(next ? format(next as CalendarDateTime) : "")}
        granularity={granularity}
        hourCycle={24}
        isDisabled={disabled}
        isInvalid={Boolean(error)}
        className="loose:space-y-1.5 group space-y-1"
      >
        <Label className="loose:text-sm block text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </Label>
        <Group
          className={clsx(
            "loose:px-3.5 loose:py-2.5 flex items-center rounded-lg bg-white px-3 py-1.5 text-sm shadow-xs ring-1 ring-zinc-300 transition-shadow ring-inset",
            "focus-within:ring-brand-600 focus-within:ring-2",
            "group-data-invalid:ring-danger-500 group-data-invalid:focus-within:ring-danger-500",
            "dark:focus-within:ring-brand-400 dark:bg-white/5 dark:ring-white/10",
            "group-data-disabled:opacity-60",
          )}
        >
          <DateInput className="flex flex-1 items-center text-zinc-900 dark:text-white">
            {(segment) => (
              <DateSegment
                segment={
                  segment.type === "literal" ? { ...segment, text: literal(segment.text) } : segment
                }
                className="data-focused:bg-brand-600 rounded px-0.5 caret-transparent outline-none data-focused:text-white data-placeholder:text-zinc-400"
              />
            )}
          </DateInput>
          <Button
            aria-label={label}
            className="data-focus-visible:ring-brand-600 -mr-1 rounded p-0.5 text-zinc-400 outline-none hover:text-zinc-600 data-focus-visible:ring-2 dark:hover:text-zinc-300"
          >
            <CalendarDaysIcon aria-hidden="true" className="size-4" />
          </Button>
        </Group>
        {error ? (
          <FieldError className="text-danger-700 dark:text-danger-400 flex items-center gap-1.5 text-sm">
            <ExclamationCircleIcon aria-hidden="true" className="size-4 shrink-0" />
            {error}
          </FieldError>
        ) : differs ? (
          <Text
            slot="description"
            className="flex items-start gap-1.5 text-sm text-amber-700 dark:text-amber-400"
          >
            <ExclamationTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t("timeZoneDiffers", { timeZone: timeZone as string, browserTimeZone })}
          </Text>
        ) : hint ? (
          <Text slot="description" className="text-sm text-zinc-500 dark:text-zinc-400">
            {hint}
          </Text>
        ) : null}
        <Popover
          placement="bottom start"
          className="z-50 rounded-xl bg-white p-3 shadow-lg ring-1 ring-zinc-950/10 dark:bg-zinc-900 dark:ring-white/10"
        >
          <Dialog className="outline-none">
            <Calendar className="w-64">
              <header className="mb-2 flex items-center justify-between">
                <Button
                  slot="previous"
                  className="rounded p-1 text-zinc-500 outline-none hover:bg-zinc-100 data-focus-visible:ring-2 dark:hover:bg-white/10"
                >
                  <ChevronLeftIcon aria-hidden="true" className="size-4" />
                </Button>
                <Heading className="text-sm font-medium text-zinc-900 dark:text-white" />
                <Button
                  slot="next"
                  className="rounded p-1 text-zinc-500 outline-none hover:bg-zinc-100 data-focus-visible:ring-2 dark:hover:bg-white/10"
                >
                  <ChevronRightIcon aria-hidden="true" className="size-4" />
                </Button>
              </header>
              <CalendarGrid className="w-full border-separate border-spacing-y-0.5 text-center text-sm">
                {(date) => (
                  <CalendarCell
                    date={date}
                    className="data-selected:bg-brand-600 data-focus-visible:ring-brand-600 dark:data-selected:bg-brand-600 mx-auto flex size-8 items-center justify-center rounded-full text-zinc-900 outline-none hover:bg-zinc-100 data-disabled:opacity-30 data-focus-visible:ring-2 data-outside-month:invisible data-selected:text-white dark:text-white dark:hover:bg-white/10"
                  />
                )}
              </CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DatePicker>
    </I18nProvider>
  );
}
