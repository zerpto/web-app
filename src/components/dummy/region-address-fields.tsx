"use client";

// A street address picked down the region tree: country, province, city, district, village. Only
// the home country has a tree; elsewhere the same levels are typed. Presentational: the tree and
// every label come in as props.

import { ComboboxField, SelectField, TextField } from "@zerpto/ui";

/** Province → city → district → villages. */
export type RegionTree = Record<string, Record<string, Record<string, string[]>>>;

export type AddressValue = {
  country: string;
  line1: string;
  line2: string;
  province: string;
  city: string;
  district: string;
  village: string;
  postalCode: string;
};

export type AddressLabels = Record<keyof AddressValue, string> & {
  /** Placeholder of a dropdown. */
  choose: string;
  noMatch: string;
};

const LEVELS = ["province", "city", "district", "village"] as const;
type Level = (typeof LEVELS)[number];

export function RegionAddressFields({
  value,
  onChange,
  regions,
  countries,
  homeCountry,
  labels,
}: {
  value: AddressValue;
  onChange: (value: AddressValue) => void;
  regions: RegionTree;
  countries: string[];
  /** The country the tree covers. */
  homeCountry: string;
  labels: AddressLabels;
}) {
  const set = (patch: Partial<AddressValue>) => onChange({ ...value, ...patch });
  /** Picking a level clears the ones under it. */
  const pick = (level: Level, next: string) => {
    if (next === value[level]) return;
    const below = LEVELS.slice(LEVELS.indexOf(level) + 1);
    set({ [level]: next, ...Object.fromEntries(below.map((key) => [key, ""])) });
  };
  const cities = regions[value.province];
  const districts = cities?.[value.city];
  const names: Record<Level, string[]> = {
    province: Object.keys(regions),
    city: Object.keys(cities ?? {}),
    district: Object.keys(districts ?? {}),
    village: districts?.[value.district] ?? [],
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        label={labels.country}
        value={value.country}
        onChange={(country) => {
          if (country === value.country) return;
          set({ country, province: "", city: "", district: "", village: "" });
        }}
        options={countries.map((c) => ({ value: c, label: c }))}
      />
      {LEVELS.map((level) =>
        value.country === homeCountry ? (
          <ComboboxField
            key={level}
            label={labels[level]}
            value={value[level]}
            onChange={(next) => pick(level, next)}
            options={names[level].map((name) => ({ value: name, label: name }))}
            placeholder={labels.choose}
            emptyText={labels.noMatch}
            disabled={names[level].length === 0}
          />
        ) : (
          <TextField
            key={level}
            label={labels[level]}
            value={value[level]}
            onChange={(event) => set({ [level]: event.target.value })}
          />
        ),
      )}
      <div className="sm:col-span-2">
        <TextField
          label={labels.line1}
          value={value.line1}
          onChange={(event) => set({ line1: event.target.value })}
        />
      </div>
      <TextField
        label={labels.line2}
        value={value.line2}
        onChange={(event) => set({ line2: event.target.value })}
      />
      <TextField
        label={labels.postalCode}
        inputMode="numeric"
        value={value.postalCode}
        onChange={(event) => set({ postalCode: event.target.value })}
      />
    </div>
  );
}
