import { api } from "./client";
import { callApi } from "./result";
import type { components } from "./schema";

type S = components["schemas"];

const idem = (key: string) => ({ "Idempotency-Key": key });

/** POST /v1/assets/categories */
export function createAssetCategory(body: S["AssetCategoryInput"], key: string) {
  return callApi(() => api.POST("/v1/assets/categories", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/assets/categories/{id}. Applies to assets registered afterwards. */
export function updateAssetCategory(id: string, body: S["AssetCategoryUpdate"]) {
  return callApi(() => api.PATCH("/v1/assets/categories/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/assets. For assets bought before the system or outside AP; posts no journal entry. */
export function createAsset(body: S["AssetInput"], key: string) {
  return callApi(() => api.POST("/v1/assets", { params: { header: idem(key) }, body }));
}

/** POST /v1/assets/from-bill. Registers an asset from a posted bill line. */
export function createAssetFromBill(body: S["AssetFromBillInput"], key: string) {
  return callApi(() => api.POST("/v1/assets/from-bill", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/assets/{id}. Cost and acquisition date are fixed. */
export function updateAsset(id: string, body: S["AssetUpdate"]) {
  return callApi(() => api.PATCH("/v1/assets/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/assets/{id}/dispose. Posts the removal of cost and depreciation and the gain or loss. */
export function disposeAsset(id: string, body: S["AssetDisposeInput"], key: string) {
  return callApi(() =>
    api.POST("/v1/assets/{id}/dispose", { params: { path: { id }, header: idem(key) }, body }),
  );
}

/** POST /v1/assets/depreciation-runs. One journal entry for every active asset in the period. */
export function createDepreciationRun(periodId: string, key: string) {
  return callApi(() =>
    api.POST("/v1/assets/depreciation-runs", { params: { header: idem(key) }, body: { period_id: periodId } }),
  );
}
