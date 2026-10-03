import { useEffect, useRef, useState } from "react";

/**
 * Real speech-to-text through the browser's Web Speech API. When the browser
 * doesn't support it (Firefox, some Safari builds) `supported` is false and the
 * mic button should not be shown — nothing is ever simulated.
 */
export function useSpeechInput(lang: "ar" | "en", onText: (text: string) => void) {
  const Ctor: any = typeof window !== "undefined"
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : undefined;
  const supported = !!Ctor;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<any>(null);
  const cbRef = useRef(onText);
  cbRef.current = onText;

  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* already stopped */ } }, []);

  const start = () => {
    if (!supported || listening) return;
    setError(null);
    const rec = new Ctor();
    rec.lang = lang === "ar" ? "ar-EG" : "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      const text = String(e.results?.[0]?.[0]?.transcript ?? "").trim();
      if (text) cbRef.current(text);
    };
    rec.onerror = (e: any) => {
      const code = e?.error;
      setError(
        code === "not-allowed" || code === "service-not-allowed"
          ? lang === "ar" ? "اسمح للمتصفح باستخدام الميكروفون لتتحدث." : "Allow microphone access in your browser to talk."
          : code === "no-speech"
          ? lang === "ar" ? "لم أسمع شيئًا. حاول مرة أخرى." : "I didn't hear anything. Try again."
          : lang === "ar" ? "تعذّر التعرف على الصوت." : "Voice input didn't work. Try typing instead."
      );
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const stop = () => {
    try { recRef.current?.stop(); } catch { /* already stopped */ }
  };

  return { supported, listening, error, start, stop };
}
