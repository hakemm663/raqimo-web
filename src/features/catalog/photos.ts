import { raqimoApi } from "../../lib/api";

/** What the product-images bucket takes. HEIC/GIF/SVG are refused there, so they're refused here first. */
export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif"] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const typeOf = (blob: Blob, name?: string) => {
  if (blob.type) return blob.type;
  const ext = name?.split(".").pop()?.toLowerCase();
  return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext ? `image/${ext}` : "";
};

export type PhotoResult = { ok: true; url: string | null } | { ok: false; code: "photo_type" | "photo_big" | "photo_failed"; detail?: string };

/** Upload a photo for a product: signed URL → PUT → complete. Never throws. */
export async function uploadProductPhoto(productId: string, blob: Blob, name?: string): Promise<PhotoResult> {
  const type = typeOf(blob, name);
  if (!(PHOTO_TYPES as readonly string[]).includes(type)) return { ok: false, code: "photo_type", detail: name };
  if (blob.size > PHOTO_MAX_BYTES) return { ok: false, code: "photo_big", detail: name };
  try {
    const start = await raqimoApi.productImageUploadUrl(productId, type, blob.size);
    if (!start.success || !start.data) return { ok: false, code: "photo_failed", detail: start.error };
    const put = await fetch(start.data.signedUrl, { method: "PUT", headers: { "Content-Type": type }, body: blob });
    if (!put.ok) return { ok: false, code: "photo_failed", detail: `HTTP ${put.status}` };
    const done = await raqimoApi.productImageComplete(productId, start.data.storagePath);
    if (!done.success) return { ok: false, code: "photo_failed", detail: done.error };
    return { ok: true, url: done.data?.image_url ?? null };
  } catch (e) {
    return { ok: false, code: "photo_failed", detail: e instanceof Error ? e.message : undefined };
  }
}

/** Run jobs a few at a time (photo uploads), reporting progress. */
export async function pool<T>(items: readonly T[], limit: number, job: (item: T) => Promise<void>, onStep?: (done: number) => void) {
  let next = 0, done = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await job(item);
      onStep?.(++done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
