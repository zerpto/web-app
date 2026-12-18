"use client";

// A record's logo: picked from the device and shown at once. The caller keeps the object URL;
// nothing is uploaded. Presentational.

import { PhotoIcon, TrashIcon } from "@heroicons/react/20/solid";
import Image from "next/image";
import { useId } from "react";

export function LogoPicker({
  value,
  onChange,
  labels,
}: {
  /** The picture's URL, or "" for none. */
  value: string;
  onChange: (value: string) => void;
  labels: { title: string; add: string; change: string; remove: string; hint: string };
}) {
  const id = useId();
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onChange(URL.createObjectURL(file));
    event.target.value = "";
  };

  return (
    <div className="flex w-28 flex-col gap-2">
      <span className="text-sm font-medium text-zinc-900 dark:text-white">{labels.title}</span>
      <label
        htmlFor={id}
        className="has-focus-visible:outline-brand-600 relative grid aspect-square w-28 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:border-zinc-400 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 dark:border-white/15 dark:bg-white/5"
      >
        {value ? (
          <Image src={value} alt="" fill unoptimized className="object-contain p-2" />
        ) : (
          <span className="flex flex-col items-center gap-1 px-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
            <PhotoIcon aria-hidden="true" className="size-6 text-zinc-400" />
            {labels.add}
          </span>
        )}
        <input id={id} type="file" accept="image/*" onChange={pick} className="sr-only" />
        <span className="sr-only">{value ? labels.change : labels.add}</span>
      </label>
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="hover:text-danger-700 dark:hover:text-danger-400 flex w-fit items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400"
        >
          <TrashIcon aria-hidden="true" className="size-3.5" />
          {labels.remove}
        </button>
      ) : (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{labels.hint}</p>
      )}
    </div>
  );
}
