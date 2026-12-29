/** Give the person a file. The link must be in the page for Firefox, and live a moment for Safari. */
export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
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
