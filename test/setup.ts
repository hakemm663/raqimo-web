/**
 * Vitest global setup — jsdom + Testing Library matchers.
 * Owned by web-qa.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount React trees and reset mocks between tests so state never leaks.
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
