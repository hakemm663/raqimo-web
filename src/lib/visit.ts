/** Opens an address of the app with its details, such as /app/accounts?view=bank. The app listens to Back and Forward already. */
export function visit(href: string) {
  if (!href.startsWith("/app")) return;
  if (window.location.pathname + window.location.search !== href) window.history.pushState(window.history.state, "", href);
  window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
}
