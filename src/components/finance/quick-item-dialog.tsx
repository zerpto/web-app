"use client";

import { CubeIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import type { Item } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { createItem } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useBaseCurrency } from "@/lib/finance";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { emptyItem, itemToBody } from "@/lib/validations/finance";

/** A suggested SKU from the name: upper case letters and digits joined by dashes. */
function skuFrom(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toUpperCase()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .join("-")
    .slice(0, 24);
}

/**
 * Adds an item without leaving the document being filled in: name, SKU, type, unit and one price.
 * Everything else (accounts, tax, stock tracking, other units) can be set later on the item.
 */
export function QuickItemDialog({
  initialName,
  priceKind,
  onClose,
  onCreated,
}: {
  initialName: string;
  priceKind: "sales" | "purchase";
  onClose: () => void;
  onCreated: (item: Item) => void;
}) {
  const t = useTranslations("items.quick");
  const tc = useTranslations("common");
  const ti = useTranslations("items");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const currency = useBaseCurrency();
  const [name, setName] = useState(initialName);
  const [sku, setSku] = useState(skuFrom(initialName));
  const [skuEdited, setSkuEdited] = useState(false);
  const [type, setType] = useState<"goods" | "service">("goods");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const priceInvalid = price.trim() !== "" && !/^\d+([.,]\d{1,2})?$/.test(price.trim());
  const valid = name.trim() !== "" && sku.trim() !== "" && !priceInvalid;

  async function submit() {
    setShowErrors(true);
    if (!valid) return;
    setPending(true);
    setError(null);
    const body = itemToBody(
      {
        ...emptyItem,
        name: name.trim(),
        sku: sku.trim(),
        type,
        unit: unit.trim(),
        [priceKind === "sales" ? "salesPrice" : "purchasePrice"]: price.trim().replace(",", "."),
      },
      currency,
    );
    const result = await createItem(body, key);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/items");
    onCreated(result.data);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={CubeIcon}
      title={t("title")}
      description={t("body")}
    >
      <form
        noValidate
        onSubmit={(event) => {
          // Don't submit the document form this dialog was opened from.
          event.preventDefault();
          event.stopPropagation();
          submit();
        }}
        className="space-y-4"
      >
        {error && <Alert>{error}</Alert>}
        <TextField
          label={ti("name")}
          autoFocus
          value={name}
          error={showErrors && name.trim() === "" ? tv("nameRequiredShort") : undefined}
          onChange={(event) => {
            setName(event.target.value);
            if (!skuEdited) setSku(skuFrom(event.target.value));
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={ti("sku")}
            value={sku}
            error={showErrors && sku.trim() === "" ? tv("skuRequired") : undefined}
            onChange={(event) => {
              setSku(event.target.value);
              setSkuEdited(true);
            }}
          />
          <SelectField
            label={ti("type")}
            value={type}
            onChange={setType}
            options={[
              { value: "goods", label: ti("goods") },
              { value: "service", label: ti("service") },
            ]}
          />
          <TextField
            label={ti("unit")}
            placeholder={t("unitPlaceholder")}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          />
          <TextField
            label={priceKind === "sales" ? ti("salesPrice") : ti("purchasePrice")}
            hint={currency}
            inputMode="decimal"
            align="right"
            value={price}
            error={showErrors && priceInvalid ? tv("amountInvalid") : undefined}
            onChange={(event) => setPrice(event.target.value)}
          />
        </div>
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={pending}>
            {t("submit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
