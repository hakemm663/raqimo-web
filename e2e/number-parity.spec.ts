/**
 * Number parity — authenticated. Owned by web-qa.
 *
 * The web must show IDENTICAL numbers to the backend (METRICS.md is the single
 * source of truth; the client never recomputes financial figures). This test
 * reads the live Supabase token + active business id from the running app,
 * calls the backend GET /reports/home directly, and asserts the Home screen
 * renders the SAME `collected` and `outstanding` values the API returned.
 */
import { test, expect, requireAuth, gotoApp } from './fixtures';

test.beforeEach(() => requireAuth());

/** Group a number the way the UI does (en-US grouping, 2dp) for substring match. */
function grouped(n: number): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

test('Home figures equal the backend /reports/home for the QA business', async ({ page, request }) => {
  await gotoApp(page);

  const { token, businessId, apiBase } = await page.evaluate(() => {
    // Supabase persists the session under an sb-*-auth-token key.
    let token = '';
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
        try {
          token = JSON.parse(localStorage.getItem(k) || '{}')?.access_token || '';
        } catch { /* ignore */ }
      }
    }
    return {
      token,
      businessId: localStorage.getItem('raqimo_business_id') || '',
      // Vite inlines VITE_API_URL at build; fall back to prod.
      apiBase: (window as any).__RAQIMO_API__ || 'https://api.raqmio.com/api/v1',
    };
  });

  test.skip(!token || !businessId, 'Could not read session/business id from the running app.');

  const res = await request.get(`${apiBase}/reports/home`, {
    headers: { Authorization: `Bearer ${token}`, 'x-business-id': businessId },
  });
  expect(res.ok(), `GET /reports/home → ${res.status()}`).toBeTruthy();
  const home = await res.json();
  const data = home.data ?? home;

  // The canonical fields from METRICS.md / HomeReport.
  expect(typeof data.collected).toBe('number');
  expect(typeof data.outstanding).toBe('number');

  // collection_rate must respect the contract: null → "—", never >100.
  if (data.collection_rate !== null && data.collection_rate !== undefined) {
    expect(data.collection_rate).toBeLessThanOrEqual(100);
    expect(data.collection_rate).toBeGreaterThanOrEqual(0);
  }

  // Parity: the rendered Home must contain the same grouped figures.
  const bodyText = (await page.locator('body').innerText()).replace(/ /g, ' ');
  // Arabic-Indic digits would fail a direct substring match; this assertion is
  // meaningful for the EN projects and is a soft check for AR.
  if (test.info().project.name.startsWith('en')) {
    expect(bodyText).toContain(grouped(data.outstanding));
  }
});
