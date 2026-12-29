/** What a message without text is, in plain words. The server stores "[image]", "[other]"… as the preview. */
const WORDS: Record<string, [string, string]> = {
  image: ["Photo", "صورة"], video: ["Video", "فيديو"], audio: ["Voice message", "رسالة صوتية"], document: ["File", "ملف"],
  sticker: ["Sticker", "ملصق"], location: ["Location", "موقع"], attachment: ["Attachment", "مرفق"], template: ["Ready message", "رسالة جاهزة"],
  product: ["Products", "منتجات"], order: ["Order", "طلب"],
  other: ["Something this chat can't show: open it in the app it came from", "محتوى لا يظهر هنا: افتحه من التطبيق نفسه"], card: ["Instagram card", "كارت من إنستجرام"], unsent: ["Message unsent", "الرسالة اتمسحت"],
};
export const kindLabel = (kind: string, isAr: boolean) => (WORDS[kind] ?? WORDS.other)[isAr ? 1 : 0];
export const previewText = (text: string | null | undefined, isAr: boolean) => {
  if (text?.startsWith("Instagram card (")) return WORDS.card[isAr ? 1 : 0];
  if (text?.startsWith("This message was unsent.")) return WORDS.unsent[isAr ? 1 : 0];
  const m = /^\[([a-z]+)\]$/.exec(text ?? "");
  return m && WORDS[m[1]] ? kindLabel(m[1], isAr) : text ?? "";
};
