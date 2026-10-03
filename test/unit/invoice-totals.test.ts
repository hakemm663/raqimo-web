/**
 * Invoice totals PREVIEW parity — owned by web-qa.
 *
 * While drafting an invoice the web shows a live totals preview
 * (src/components/tabs/CreateInvoiceTab.tsx lines 23, 65–70). The backend is the
 * single source of truth for invoice.total; METRICS.md §1 defines the total as
 * "incl. VAT, net of discount" (VAT applied to the discounted base). If the
 * client preview diverges, the owner sees one number while drafting and a
 * different one after saving.
 *
 * This pins the client preview arithmetic (VERBATIM) to an independent
 * reference implementation of the documented formula, both rounding to the 2dp
 * major units the API returns.
 *
 * Ref: ../raqimo-backend/docs/METRICS.md §1 `invoiced` = Σ invoice.total.
 */
import { describe, it, expect } from 'vitest';

interface LineItem {
  quantity: number;
  price: number;
}

// VERBATIM from CreateInvoiceTab.tsx:23
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** VERBATIM mirror of CreateInvoiceTab.tsx:65–70 (the client preview). */
function clientPreviewTotals(items: LineItem[], discount: number, vatRate: number) {
  const subtotal = round2(
    items.reduce((s, l) => s + (Number.isFinite(l.quantity) && Number.isFinite(l.price) ? round2(l.quantity * l.price) : 0), 0)
  );
  const disc = Math.max(0, Number(discount) || 0);
  const rate = Math.min(100, Math.max(0, Number(vatRate) || 0));
  const taxable = Math.max(subtotal - disc, 0);
  const vat = round2((taxable * rate) / 100);
  const total = round2(taxable + vat);
  return { subtotal, disc, rate, taxable, vat, total };
}

/** Independent reference of METRICS.md §1 (net-of-discount + VAT, 2dp). */
function metricsReferenceTotal(items: LineItem[], discount: number, vatRate: number) {
  const gross = round2(items.map((i) => round2(i.quantity * i.price)).reduce((a, b) => a + b, 0));
  const net = Math.max(0, gross - Math.max(0, discount));
  const vat = round2((net * Math.min(100, Math.max(0, vatRate))) / 100);
  return round2(net + vat);
}

describe('invoice totals preview equals the METRICS §1 backend formula', () => {
  const cases: Array<{ name: string; items: LineItem[]; discount: number; vatRate: number }> = [
    { name: 'single line, 14% VAT, no discount', items: [{ quantity: 1, price: 1500 }], discount: 0, vatRate: 14 },
    { name: 'multi line, 14% VAT', items: [{ quantity: 2, price: 500 }, { quantity: 3, price: 100 }], discount: 0, vatRate: 14 },
    { name: 'flat discount before VAT', items: [{ quantity: 1, price: 1000 }], discount: 100, vatRate: 14 },
    { name: 'zero-rated (0% VAT)', items: [{ quantity: 4, price: 250 }], discount: 0, vatRate: 0 },
    { name: 'discount larger than subtotal clamps to zero', items: [{ quantity: 1, price: 200 }], discount: 500, vatRate: 14 },
    { name: 'fractional prices (rounding parity)', items: [{ quantity: 3, price: 33.33 }], discount: 0, vatRate: 15 },
    { name: 'VAT rate above 100 clamps to 100', items: [{ quantity: 1, price: 100 }], discount: 0, vatRate: 250 },
  ];

  for (const c of cases) {
    it(c.name, () => {
      const preview = clientPreviewTotals(c.items, c.discount, c.vatRate);
      expect(preview.total).toBe(metricsReferenceTotal(c.items, c.discount, c.vatRate));
    });
  }

  it('worked example: 1500 @ 14% VAT → subtotal 1500, VAT 210, total 1710', () => {
    const { subtotal, vat, total } = clientPreviewTotals([{ quantity: 1, price: 1500 }], 0, 14);
    expect(subtotal).toBe(1500);
    expect(vat).toBe(210);
    expect(total).toBe(1710);
  });

  it('VAT is charged on the discounted base, not the gross', () => {
    const { vat } = clientPreviewTotals([{ quantity: 1, price: 1000 }], 100, 14);
    expect(vat).toBe(126); // 14% of 900, not of 1000
  });
});
