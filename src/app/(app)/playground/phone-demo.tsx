"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { PhoneField, type PhoneCountry } from "@/components/ui/phone-field";
import {
  createPhoneNumberSchema,
  joinPhone,
  type PhoneNumberValues,
} from "@/lib/validations/phone";

/**
 * Sample list until the country code list comes from the API. Swap this for the loaded list,
 * mapped to `PhoneCountry`.
 */
const SAMPLE_COUNTRIES: PhoneCountry[] = [
  { code: "ID", name: "Indonesia", dialCode: "62" },
  { code: "SG", name: "Singapore", dialCode: "65" },
  { code: "MY", name: "Malaysia", dialCode: "60" },
  { code: "TH", name: "Thailand", dialCode: "66" },
  { code: "PH", name: "Philippines", dialCode: "63" },
  { code: "VN", name: "Vietnam", dialCode: "84" },
  { code: "AU", name: "Australia", dialCode: "61" },
  { code: "US", name: "United States", dialCode: "1" },
  { code: "GB", name: "United Kingdom", dialCode: "44" },
  { code: "UZ", name: "Uzbekistan", dialCode: "998" },
];

/** `PhoneField` in a form: the country, the number check (no leading 0) and the joined value. */
export function PhoneDemo() {
  const tv = useTranslations("validation");
  const [saved, setSaved] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitted },
  } = useForm<PhoneNumberValues>({
    resolver: zodResolver(createPhoneNumberSchema(tv)),
    defaultValues: { country: "ID", number: "" },
  });
  const country = useWatch({ control, name: "country" });

  const submit = handleSubmit((values) => {
    const picked = SAMPLE_COUNTRIES.find((c) => c.code === values.country);
    if (picked) setSaved(joinPhone(picked.dialCode, values.number));
  });

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-3">
      <PhoneField
        label="Phone"
        placeholder="812 3456 7890"
        countries={SAMPLE_COUNTRIES}
        country={country}
        onCountryChange={(code) => setValue("country", code, { shouldValidate: isSubmitted })}
        error={errors.country?.message ?? errors.number?.message}
        {...register("number")}
      />
      <div className="flex items-center gap-3">
        <Button type="submit">Check</Button>
        {saved && (
          <span className="font-mono text-sm text-zinc-600 dark:text-zinc-300">{saved}</span>
        )}
      </div>
    </form>
  );
}
