import { raqimoApi } from "../../lib/api";

export const HR_DOC_MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** Uploads a contract/ID file to private storage and returns its storage path. */
export async function uploadHrDocument(employeeId: string, file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("type");
  if (file.size > HR_DOC_MAX_BYTES) throw new Error("size");
  const ref = employeeId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) || "employee";
  const res = await raqimoApi.hrDocumentUploadUrl(ref, file.type);
  if (!res.success || !res.data) throw new Error(res.error || "upload_url");
  const up = await fetch(res.data.signedUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!up.ok) throw new Error("upload");
  return res.data.storagePath;
}

/** Opens a stored document in a new tab through a 5-minute signed URL. */
export async function openHrDocument(storagePath: string): Promise<boolean> {
  const win = window.open("", "_blank");
  if (win) win.opener = null;
  const res = await raqimoApi.hrDocumentViewUrl(storagePath);
  if (!res.success || !res.data) { win?.close(); return false; }
  if (win) win.location.href = res.data.signedUrl;
  else window.location.assign(res.data.signedUrl);
  return true;
}
