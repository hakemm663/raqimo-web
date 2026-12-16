import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { renderReceipt, type ReceiptDoc } from "./printReceipt";

export interface ReceiptPaperHandle { print: () => void }

/**
 * The receipt exactly as it will print, shown in the sale dialog. It lives in
 * its own iframe (white paper, own stylesheet), and Print prints that same
 * frame, so what the cashier sees is what the customer gets.
 */
export const ReceiptPaper = forwardRef<ReceiptPaperHandle, { doc: ReceiptDoc; title: string }>(({ doc, title }, ref) => {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const f = frame.current;
    const d = f?.contentDocument;
    if (!f || !d) return;
    d.open();
    d.write("<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title></title></head><body></body></html>");
    d.close();
    renderReceipt(d, doc);
    // Fit the frame to the paper so the dialog scrolls, not the receipt.
    const fit = () => { f.style.height = `${Math.min(d.documentElement.scrollHeight + 8, 640)}px`; };
    fit();
    const t = window.setTimeout(fit, 100);
    return () => window.clearTimeout(t);
  }, [doc]);
  useImperativeHandle(ref, () => ({
    print: () => { const w = frame.current?.contentWindow; if (w) { w.focus(); w.print(); } },
  }), []);
  return <iframe ref={frame} title={title} className="w-full rounded-xl bg-white border-0" style={{ height: 320 }} />;
});
ReceiptPaper.displayName = "ReceiptPaper";
