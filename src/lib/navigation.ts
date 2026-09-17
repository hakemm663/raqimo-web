/**
 * Minimal client-side navigation. The app is a single-page dashboard that keys
 * off `window.location.pathname` (see App.tsx) rather than a router library.
 * `navigate` pushes a path and fires a synthetic `popstate` so the App's
 * pathname listener re-renders — mirroring how the existing `/pay/:token`
 * handling already listens for `popstate`/`hashchange`.
 */
export function navigate(path: string, replace = false) {
  if (typeof window === "undefined") return;
  if (replace) window.history.replaceState({}, "", path);
  else window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function currentPath(): string {
  if (typeof window === "undefined") return "/";
  return window.location.pathname || "/";
}
