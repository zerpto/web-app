"use client";

import { Radio, RadioGroup } from "@headlessui/react";

/** Pill-shaped single choice (e.g. Monthly / Annual). */
export function SegmentedControl<V extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: { value: V; label: string; badge?: string }[];
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onChange={onChange}
      className="inline-flex max-w-full overflow-x-auto rounded-full bg-zinc-100 p-1 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10"
    >
      {options.map((option) => (
        <Radio
          key={option.value}
          value={option.value}
          className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium text-zinc-600 transition focus:outline-none data-checked:bg-white data-checked:text-zinc-900 data-checked:shadow-sm data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 dark:text-zinc-400 dark:data-checked:bg-zinc-800 dark:data-checked:text-white"
        >
          {option.label}
          {option.badge && (
            <span className="rounded-full bg-accent-100 px-2 py-0.5 text-xs font-semibold text-accent-800 dark:bg-accent-500/15 dark:text-accent-300">
              {option.badge}
            </span>
          )}
        </Radio>
      ))}
    </RadioGroup>
  );
}
