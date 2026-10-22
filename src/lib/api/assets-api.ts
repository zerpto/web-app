import type {
  AssetCategoryInput,
  AssetCategoryUpdate,
  AssetDisposeInput,
  AssetFromBillInput,
  AssetInput,
  AssetUpdate,
} from "@zerpto/sdk";
import { sdk } from "@/lib/api/sdk";
import { callApi } from "./result";

/** POST /v1/assets/categories */
export function createAssetCategory(body: AssetCategoryInput, key: string) {
  return callApi(() =>
    sdk.assetCategories.createAssetCategory({ idempotencyKey: key, assetCategoryInput: body }),
  );
}

/** PATCH /v1/assets/categories/{id}. Applies to assets registered afterwards. */
export function updateAssetCategory(id: string, body: AssetCategoryUpdate) {
  return callApi(() => sdk.assetCategories.updateAssetCategory({ id, assetCategoryUpdate: body }));
}

/** POST /v1/assets. For assets bought before the system or outside AP; posts no journal entry. */
export function createAsset(body: AssetInput, key: string) {
  return callApi(() => sdk.assets.createAsset({ idempotencyKey: key, assetInput: body }));
}

/** POST /v1/assets/from-bill. Registers an asset from a posted bill line. */
export function createAssetFromBill(body: AssetFromBillInput, key: string) {
  return callApi(() =>
    sdk.assets.createAssetFromBill({ idempotencyKey: key, assetFromBillInput: body }),
  );
}

/** PATCH /v1/assets/{id}. Cost and acquisition date are fixed. */
export function updateAsset(id: string, body: AssetUpdate) {
  return callApi(() => sdk.assets.updateAsset({ id, assetUpdate: body }));
}

/** POST /v1/assets/{id}/dispose. Posts the removal of cost and depreciation and the gain or loss. */
export function disposeAsset(id: string, body: AssetDisposeInput, key: string) {
  return callApi(() =>
    sdk.assets.disposeAsset({ id, idempotencyKey: key, assetDisposeInput: body }),
  );
}

/** POST /v1/assets/depreciation-runs. One journal entry for every active asset in the period. */
export function createDepreciationRun(periodId: string, key: string) {
  return callApi(() =>
    sdk.depreciation.createDepreciationRun({
      idempotencyKey: key,
      depreciationRunInput: { periodId: periodId },
    }),
  );
}
