const AR = "٠١٢٣٤٥٦٧٨٩";
/**
 * One number style per sentence: "6 صفقة · ٧٠٠ ج.م" becomes "٦ صفقة · ٧٠٠ ج.م".
 * Codes, phone numbers, links, times and Latin names stay as written (INV-2026-0059, +2010…, 12:30, "Garlic 5 kg").
 */
export function arDigits(text: string): string {
  return text.replace(/(?<![A-Za-z0-9+@\/_:#.-])(?<![A-Za-z] )(?:\d{1,3}(?:,\d{3})+|\d{1,6})(?:\.\d+)?(?![A-Za-z0-9@\/_:]|-[A-Za-z0-9]| [A-Za-z])/g,
    (n) => n.replace(/,/g, "٬").replace(".", "٫").replace(/\d/g, (d) => AR[Number(d)]));
}
