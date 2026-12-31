const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * Give the person a file. On a phone the share sheet opens (Save to Files, WhatsApp, Excel): inside an installed app or
 * another app's browser a plain download can end nowhere. The link must be in the page for Firefox, and live a moment for Safari.
 */
export async function saveFile(blob: Blob, filename: string): Promise<"shared" | "saved" | "closed"> {
  if (onPhone() && typeof navigator.canShare === "function") {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return "shared"; }
      // Closed by the person: nothing more. Refused by the phone (too long since the tap): the plain download below.
      catch (e) { if ((e as Error).name === "AbortError") return "closed"; }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}

/** Print the PDF itself, not the screen. Where a hidden frame cannot print (phones), the PDF opens instead. */
export function printPdf(blob: Blob) {
  const url = URL.createObjectURL(blob);
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) { window.open(url, "_blank", "noopener"); setTimeout(() => URL.revokeObjectURL(url), 60_000); return; }
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;border:0;inset-inline-start:-10px;bottom:0";
  frame.setAttribute("aria-hidden", "true");
  frame.src = url;
  frame.onload = () => {
    try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } catch { window.open(url, "_blank", "noopener"); }
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60_000);
  };
  document.body.appendChild(frame);
}
