"use client";

import {
  Description,
  Field,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react";
import { CheckIcon, ChevronUpDownIcon, ExclamationCircleIcon } from "@heroicons/react/16/solid";
import clsx from "clsx";

export type SelectOption<V extends string | number> = {
  value: V;
  label: string;
  description?: string;
};

type SelectFieldProps<V extends string | number> = {
  label: string;
  value: V | undefined;
  onChange: (value: V) => void;
  options: SelectOption<V>[];
  placeholder?: string;
  hint?: React.ReactNode;
  error?: string;
  disabled?: boolean;
  name?: string;
};

/** Headless UI Listbox styled like `TextField`. */
export function SelectField<V extends string | number>({
  label,
  value,
  onChange,
  options,
  placeholder,
  hint,
  error,
  disabled,
  name,
}: SelectFieldProps<V>) {
  const selected = options.find((option) => option.value === value);

  return (
    <Field className="space-y-1 loose:space-y-1.5" disabled={disabled}>
      <Label className="text-[13px] loose:text-sm font-medium text-zinc-900 dark:text-zinc-100">{label}</Label>
      {/* `null` (not undefined) keeps the Listbox controlled while nothing is selected. */}
      <Listbox
        value={value ?? null}
        onChange={(next: V | null) => next !== null && onChange(next)}
        name={name}
        invalid={Boolean(error)}
      >
        <ListboxButton
          className={clsx(
            "relative block w-full rounded-lg bg-white py-1.5 pr-9 pl-3 loose:py-2.5 loose:pr-10 loose:pl-3.5 text-left text-sm text-zinc-900 shadow-xs ring-1 ring-zinc-300 ring-inset",
            "focus:outline-none data-focus:ring-2 data-focus:ring-brand-600 data-disabled:cursor-not-allowed data-disabled:opacity-60",
            "data-invalid:ring-danger-500",
            "dark:bg-white/5 dark:text-white dark:ring-white/10 dark:data-focus:ring-brand-400",
          )}
        >
          <span className={clsx("block truncate", !selected && "text-zinc-400")}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronUpDownIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400"
          />
        </ListboxButton>
        <ListboxOptions
          anchor="bottom start"
          transition
          className="z-50 max-h-64 w-(--button-width) overflow-auto rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 [--anchor-gap:6px] focus:outline-none data-closed:opacity-0 transition duration-100 ease-out dark:bg-zinc-900 dark:ring-white/10"
        >
          {options.map((option) => (
            <ListboxOption
              key={option.value}
              value={option.value}
              className="group flex cursor-default items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm text-zinc-700 select-none data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
            >
              <CheckIcon
                aria-hidden="true"
                className="invisible mt-0.5 size-4 shrink-0 text-brand-600 group-data-selected:visible dark:text-brand-400"
              />
              <span>
                <span className="block group-data-selected:font-medium">{option.label}</span>
                {option.description && (
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    {option.description}
                  </span>
                )}
              </span>
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
      {error ? (
        <Description
          role="alert"
          className="flex items-center gap-1.5 text-sm text-danger-700 dark:text-danger-400"
        >
          <ExclamationCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </Description>
      ) : hint ? (
        <Description className="text-sm text-zinc-500 dark:text-zinc-400">{hint}</Description>
      ) : null}
    </Field>
  );
}
