import test from 'node:test';
import assert from 'node:assert/strict';
import { formatVND, calculateCartTotals, computeFinancialSummary } from './accounting';
import { INITIAL_ITEMS, INITIAL_ORDERS, INITIAL_LEDGER } from '../data/seedData';

test('formatVND formats currency accurately', () => {
  const formatted = formatVND(28500000);
  assert.equal(formatted.includes('28.500.000'), true);
  assert.equal(formatted.endsWith('₫'), true);
});

test('calculateCartTotals computes subtotal, discount, 8% VAT, and COGS accurately', () => {
  const sampleCart = [
    { product: INITIAL_ITEMS[0], quantity: 1 }, // 28,500,000 price, 16,200,000 cost
    { product: INITIAL_ITEMS[4], quantity: 2 }, // 11,200,000 * 2 = 22,400,000 price, 5,900,000 * 2 = 11,800,000 cost
  ];

  const totals = calculateCartTotals(sampleCart, 'AURELIA2026');
  assert.equal(totals.subtotal, 50900000);
  assert.equal(totals.totalCogs, 28000000);
  assert.equal(totals.shippingFee, 0); // Free shipping >= 10M
  assert.equal(totals.discountAmount, 2545000); // 5% of 50,900,000
  const expectedTax = Math.round((50900000 - 2545000) * 0.08);
  assert.equal(totals.taxAmount, expectedTax);
  assert.equal(totals.totalAmount, 50900000 - 2545000 + expectedTax);
});

test('computeFinancialSummary reconciles D1 orders, ledger entries, and inventory valuation', () => {
  const summary = computeFinancialSummary(INITIAL_ITEMS, INITIAL_ORDERS, INITIAL_LEDGER);

  // Paid receipts: 56,160,000 + 46,440,000 = 102,600,000
  assert.equal(summary.recognizedRevenue, 102600000);
  // COGS: 31,400,000 + 24,000,000 = 55,400,000
  assert.equal(summary.totalCogs, 55400000);
  // Gross profit: 102,600,000 - 55,400,000 = 47,200,000
  assert.equal(summary.grossProfit, 47200000);
  // Operating expenses: 6,500,000 + 1,850,000 = 8,350,000
  assert.equal(summary.operatingExpenses, 8350000);
  // Net profit: 47,200,000 - 8,350,000 = 38,850,000
  assert.equal(summary.netProfit, 38850000);
  // Unpaid COD order: 42,768,000
  assert.equal(summary.accountsReceivable, 42768000);
  assert.equal(summary.totalInventoryUnits > 50, true);
});
