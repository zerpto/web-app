"use client";

import { EyeIcon, EyeSlashIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { TextField, type TextFieldProps } from "./text-field";

type PasswordFieldProps = Omit<TextFieldProps, "type" | "trailing" | "icon">;

export function PasswordField(props: PasswordFieldProps) {
  const t = useTranslations("fields");
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeSlashIcon : EyeIcon;

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      icon={LockClosedIcon}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          className="rounded-md p-1.5 text-zinc-400 transition-colors hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:hover:text-zinc-200"
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      }
    />
  );
}
