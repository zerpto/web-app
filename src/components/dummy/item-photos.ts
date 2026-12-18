// An item's photos in the shape the shelf and the file preview take. The sample items have one
// drawing each.

import { itemImage } from "./dummy-data";
import type { SampleItem } from "./items-data";
import { TODAY } from "./sales/sales-data";
import type { EditableAttachment } from "@zerpto/ui/attachments";

export const PHOTO_KINDS = ["main", "front", "detail", "packaging", "label"] as const;

export function photosOf(item: SampleItem, by: string): EditableAttachment[] {
  if (item.photos) return item.photos;
  const url = item.picture ?? itemImage(item.sku);
  return url
    ? [
        {
          id: `${item.sku}-main`,
          kind: "main",
          name: `${item.sku}.svg`,
          size: 2048,
          mime: "image/svg+xml",
          url,
          by,
          at: TODAY,
          local: false,
        },
      ]
    : [];
}

/**
 * The main photo first, and only it marked as main: the one `chosen` for it, else the one already
 * first.
 */
export function withMain(files: EditableAttachment[], chosen?: string): EditableAttachment[] {
  const main = files.find((file) => file.id === chosen) ?? files[0];
  if (!main) return [];
  return [
    { ...main, kind: "main" },
    ...files
      .filter((file) => file !== main)
      .map((file) => (file.kind === "main" ? { ...file, kind: "" } : file)),
  ];
}
