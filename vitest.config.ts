/**
 * Vitest config for Raqimo Web unit/component tests.
 *
 * Owned by web-qa. NOTE for the lead: the deps + scripts this relies on must be
 * reconciled into web-platform's package.json (see docs/QA_REPORT.md §deps).
 *
 * Kept as a SEPARATE file (not merged into vite.config.ts) so the two worktrees
 * don't fight over vite.config.ts. If the lead prefers a single config, the
 * `test` block below can be folded into vite.config.ts verbatim.
 */
import path from 'path';
import { defineConfig } from 'vitest/config';

// No vite plugins here on purpose: the unit suite is pure TS (formatters, api
// client, totals) with no component rendering, and importing @vitejs/plugin-react
// drags in a second copy of vite that clashes under `tsc`. Add
// `@vitejs/plugin-react` back (and cast to PluginOption) if/when .tsx component
// tests are introduced.
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
  // Deterministic base URL so api-client tests can assert on request URLs.
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify('https://api.test.local/api/v1'),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    // e2e lives under e2e/ and is run by Playwright, never Vitest.
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      include: ['src/utils/**', 'src/lib/api.ts'],
      reporter: ['text', 'html'],
    },
  },
});
