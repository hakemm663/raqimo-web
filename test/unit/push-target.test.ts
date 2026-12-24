import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { readTarget, toWorkspaceNotification } from "../../src/os/notifications/alerts";

describe("notification links", () => {
  it("reads the page and the invoice, and refuses other addresses", () => {
    expect(readTarget("/app/invoices?invoice=i1")).toEqual({ path: "/app/invoices", invoiceId: "i1" });
    expect(readTarget("/app/ops-deliveries")).toEqual({ path: "/app/ops-deliveries", invoiceId: null });
    for (const bad of ["https://evil.example/app", "//evil.example", "/apply", undefined]) expect(readTarget(bad)).toBeNull();
  });
  it("sends a bell item to the right page", () => {
    expect(toWorkspaceNotification({ id: 1, type: "payment_link_paid", data: { route: "invoices" } }).targetSection).toBe("invoices");
  });
});

/** Runs the real service worker file with a stand-in for the browser. */
function worker(clients: any[]) {
  const on: Record<string, (e: any) => void> = {};
  let background: (p: any) => unknown = () => {};
  const showNotification = vi.fn();
  const openWindow = vi.fn();
  const self = { addEventListener: (k: string, f: any) => { on[k] = f; }, registration: { showNotification }, clients: { matchAll: async () => clients, openWindow } };
  runInNewContext(readFileSync("public/firebase-messaging-sw.js", "utf8"), {
    self, URL, importScripts: () => {}, firebase: { initializeApp: () => {}, messaging: () => ({ onBackgroundMessage: (f: any) => { background = f; } }) },
  });
  const click = async (data: unknown) => {
    let done: unknown;
    on.notificationclick({ stopImmediatePropagation: () => {}, notification: { close: () => {}, data }, waitUntil: (p: unknown) => { done = p; } });
    await done;
  };
  return { background: (p: any) => background(p), click, showNotification, openWindow };
}

describe("push service worker", () => {
  it("does not repeat an alert Firebase already shows", () => {
    const w = worker([]);
    w.background({ notification: { title: "Paid" }, data: {} });
    expect(w.showNotification).not.toHaveBeenCalled();
    w.background({ data: { title: "T", url: "/app" } });
    expect(w.showNotification).toHaveBeenCalledTimes(1);
  });
  it("moves the open tab without a reload, or opens a new one", async () => {
    const tab = { url: "https://www.raqmio.com/app", postMessage: vi.fn(), focus: vi.fn() };
    await worker([tab]).click({ FCM_MSG: { data: { url: "/app/invoices?invoice=i1" } } });
    expect(tab.postMessage).toHaveBeenCalledWith({ type: "raqimo:open", url: "/app/invoices?invoice=i1" });
    const w = worker([{ ...tab, url: "https://www.raqmio.com/en" }]);
    await w.click({ url: "https://evil.example" });
    expect(w.openWindow).toHaveBeenCalledWith("/app");
  });
});
