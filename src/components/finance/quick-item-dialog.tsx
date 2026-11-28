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
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { createItem } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useBaseCurrency } from "@/lib/finance";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useWarehouses } from "@/lib/inventory";
import { emptyItem, itemToBody } from "@/lib/validations/finance";

/**
 * A generated SKU: the name's upper case letters and digits joined by dashes, plus a short random
 * suffix so two items with the same name don't clash (SKUs are unique). The user never types it.
 */
function generateSku(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toUpperCase()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .join("-")
    .slice(0, 16);
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${base || "ITEM"}-${suffix}`;
}

/**
 * Adds an item without leaving the document being filled in: name, type, stock tracking and one
 * price. The SKU is generated; the unit can be set later on the item.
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
  const { options: warehouseOptions } = useWarehouses();
  const [name, setName] = useState(initialName);
  const [type, setType] = useState<"goods" | "service">("goods");
  const [isStocked, setIsStocked] = useState(false);
  const [warehouseId, setWarehouseId] = useState("");
  const [price, setPrice] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const priceInvalid = price.trim() !== "" && !/^\d+([.,]\d{1,2})?$/.test(price.trim());
  const tracked = type === "goods" && isStocked;
  // A tracked item keeps its stock somewhere: with a single warehouse there is nothing to choose.
  const warehouse = warehouseId || (warehouseOptions.length === 1 ? warehouseOptions[0].value : "");
  const valid = name.trim() !== "" && !priceInvalid && (!tracked || warehouse !== "");

  async function submit() {
    setShowErrors(true);
    if (!valid) return;
    setPending(true);
    setError(null);
    const body = itemToBody(
      {
        ...emptyItem,
        name: name.trim(),
        sku: generateSku(name),
        type,
        isStocked: tracked,
        defaultWarehouseId: tracked ? warehouse : "",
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
          onChange={(event) => setName(event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
            label={priceKind === "sales" ? ti("salesPrice") : ti("purchasePrice")}
            hint={currency}
            inputMode="decimal"
            align="right"
            value={price}
            error={showErrors && priceInvalid ? tv("amountInvalid") : undefined}
            onChange={(event) => setPrice(event.target.value)}
          />
        </div>
        {type === "goods" && (
          <SwitchField
            label={ti("isStocked")}
            description={ti("isStockedBody")}
            checked={isStocked}
            onChange={setIsStocked}
          />
        )}
        {tracked && warehouseOptions.length !== 1 && (
          <SelectField
            label={ti("defaultWarehouse")}
            value={warehouse}
            onChange={setWarehouseId}
            options={warehouseOptions}
            placeholder={ti("defaultWarehousePlaceholder")}
            error={showErrors && warehouse === "" ? tv("warehouseRequired") : undefined}
          />
        )}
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
