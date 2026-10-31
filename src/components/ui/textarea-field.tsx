import { Description, Field, Label, Textarea } from "@headlessui/react";
import { ExclamationCircleIcon } from "@heroicons/react/16/solid";

type TextAreaFieldProps = Omit<React.ComponentProps<"textarea">, "className"> & {
  label?: string;
  error?: string;
  hint?: React.ReactNode;
};

export function TextAreaField({ label, error, hint, rows = 3, ...props }: TextAreaFieldProps) {
  return (
    <Field className="loose:space-y-1.5 space-y-1">
      {label && (
        <Label className="loose:text-sm text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </Label>
      )}
      <Textarea
        autoComplete="off"
        {...props}
        rows={rows}
        invalid={Boolean(error)}
        className="loose:px-3.5 loose:py-2.5 data-focus:ring-brand-600 data-invalid:ring-danger-500 dark:data-focus:ring-brand-400 block w-full resize-y rounded-lg bg-white px-3 py-1.5 text-sm text-zinc-900 shadow-xs ring-1 ring-zinc-300 ring-inset placeholder:text-zinc-400 focus:outline-none data-focus:ring-2 dark:bg-white/5 dark:text-white dark:ring-white/10 dark:placeholder:text-zinc-500"
      />
      {error ? (
        <Description
          role="alert"
          className="text-danger-700 dark:text-danger-400 flex items-center gap-1.5 text-sm"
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
