/**
 * Unit tests for src/utils/formatters.ts — owned by web-qa.
 * Targets the post-rewrite (feat/web-production-ready) formatters: currency,
 * date, status badges, wa.me phone normalisation, payment-method labels, the
 * spreadsheet-safe CSV exporter, and businessToday.
 *
 * Arabic assertions check the currency suffix + structure, not exact
 * Arabic-Indic digit glyphs (which vary with the ICU version).
 */
import { describe, it, expect, vi } from 'vitest';
import {
  formatCurrency,
  formatDate,
  getStatusBadge,
  waPhone,
  generateWhatsAppLink,
  PAYMENT_METHOD_LABELS,
  exportInvoices,
  businessToday,
} from '../../src/utils/formatters';
import type { Invoice, InvoiceStatus } from '../../src/types';

describe('formatCurrency (English)', () => {
  it('prefixes EGP, 2dp, grouping', () => {
    expect(formatCurrency(1234.5, 'EGP', false)).toBe('EGP 1,234.50');
  });
  it('uses the $ glyph for USD', () => {
    expect(formatCurrency(1234.5, 'USD', false)).toBe('$1,234.50');
  });
  it('renders a true zero as 0.00', () => {
    expect(formatCurrency(0, 'EGP', false)).toBe('EGP 0.00');
  });
  it('handles negative values (negative net cash)', () => {
    expect(formatCurrency(-50, 'USD', false)).toBe('$-50.00');
  });
});

describe('formatCurrency (Arabic, RTL)', () => {
  it('appends the Arabic EGP suffix', () => {
    expect(formatCurrency(1234.5, 'EGP', true)).toMatch(/ ج\.م$/);
  });
  it('appends the Arabic SAR suffix', () => {
    expect(formatCurrency(10, 'SAR', true)).toMatch(/ ر\.س$/);
  });
});

describe('formatDate', () => {
  it('formats a bare calendar date in en-GB without timezone drift', () => {
    expect(formatDate('2024-01-15', false)).toBe('15 Jan 2024');
  });
  it('returns empty string for empty/null/undefined', () => {
    expect(formatDate('', false)).toBe('');
    expect(formatDate(null, false)).toBe('');
    expect(formatDate(undefined, false)).toBe('');
  });
  it('echoes back an unparseable string instead of Invalid Date', () => {
    expect(formatDate('not-a-date', false)).toBe('not-a-date');
  });
});

describe('getStatusBadge (backend statuses)', () => {
  const expected: Record<InvoiceStatus, { en: string; ar: string }> = {
    paid: { en: 'Paid', ar: 'مدفوعة' },
    partial: { en: 'Partly paid', ar: 'مدفوعة جزئيًا' },
    sent: { en: 'Awaiting payment', ar: 'بانتظار الدفع' },
    overdue: { en: 'Overdue', ar: 'متأخرة' },
    void: { en: 'Void', ar: 'ملغاة' },
    draft: { en: 'Draft', ar: 'مسودة' },
  };
  for (const status of Object.keys(expected) as InvoiceStatus[]) {
    it(`maps ${status} in EN + AR with colour tokens`, () => {
      expect(getStatusBadge(status, false).label).toBe(expected[status].en);
      expect(getStatusBadge(status, true).label).toBe(expected[status].ar);
      expect(getStatusBadge(status, false).bg).toBeTruthy();
      expect(getStatusBadge(status, false).dot).toBeTruthy();
    });
  }
});

describe('waPhone (Egyptian normalisation)', () => {
  it('prefixes local 01XXXXXXXXX with country code 2', () => {
    expect(waPhone('01012345678')).toBe('201012345678');
  });
  it('strips a 00 international prefix', () => {
    expect(waPhone('00201012345678')).toBe('201012345678');
  });
  it('keeps an already-international number and strips punctuation', () => {
    expect(waPhone('+20 100 123')).toBe('20100123');
  });
  it('returns empty for empty input', () => {
    expect(waPhone('')).toBe('');
  });
});

describe('generateWhatsAppLink', () => {
  it('normalises the phone and URL-encodes the text', () => {
    expect(generateWhatsAppLink('01012345678', 'Hi there')).toBe(
      'https://wa.me/201012345678?text=Hi%20there'
    );
  });
  it('still builds a prefilled link when the phone is blank', () => {
    expect(generateWhatsAppLink('', 'hello')).toBe('https://wa.me/?text=hello');
  });
});

describe('PAYMENT_METHOD_LABELS', () => {
  it('labels every payment method in EN + AR', () => {
    expect(PAYMENT_METHOD_LABELS.instapay.en).toBe('InstaPay');
    expect(PAYMENT_METHOD_LABELS.cash.ar).toBe('نقدًا');
    expect(PAYMENT_METHOD_LABELS.bank_transfer.en).toBe('Bank transfer');
  });
});

describe('exportInvoices (spreadsheet-safe)', () => {
  function makeInvoice(overrides: Partial<Invoice>): Invoice {
    return {
      invoiceNumber: 'QA-INV-0001',
      customerName: 'QA Customer',
      customerPhone: '+20100',
      issueDate: '2026-01-10',
      dueDate: '2026-01-25',
      status: 'draft',
      currency: 'EGP',
      subtotal: 1500,
      discount: 0,
      vatRate: 14,
      vatAmount: 210,
      total: 1710,
      amountPaid: 0,
      balanceDue: 1710,
      ...overrides,
    } as Invoice;
  }

  it('neutralises CSV formula injection and sets a prefixed filename', () => {
    // Capture the CSV text via the Blob constructor (jsdom's Blob has no .text()).
    let csvText = '';
    vi.stubGlobal('Blob', class {
      constructor(parts: unknown[]) { csvText = (parts || []).join(''); }
    });
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:qa'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const created: HTMLAnchorElement[] = [];
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = realCreate(tag);
      if (tag === 'a') created.push(el as HTMLAnchorElement);
      return el;
    });

    exportInvoices([makeInvoice({ customerName: '=HYPERLINK("http://evil")', balanceDue: -5 })], 'csv', false, 'QA Biz');

    const anchor = created.at(-1)!;
    expect(anchor.download).toMatch(/^qa_biz_invoices_\d{4}-\d{2}-\d{2}\.csv$/);
    // Leading '=' must be prefixed with a single quote so Excel won't execute it.
    expect(csvText).toContain('"\'=HYPERLINK');
    expect(csvText).toContain('QA-INV-0001');
    expect(csvText).toMatch(/,-5$/);
  });
});

describe('businessToday', () => {
  it('returns an ISO YYYY-MM-DD date (Cairo calendar)', () => {
    expect(businessToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
