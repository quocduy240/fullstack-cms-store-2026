import { ProductItem, OrderRecord, LedgerEntry, FinancialSummary, CartItem } from '../types';

/**
 * Format integer amount into Vietnamese Dong (VND) string with tabular numerals support.
 */
export function formatVND(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('vi-VN').format(safeAmount) + ' ₫';
}

/**
 * Calculate order totals including subtotal, shipping fee, discount, 8% VAT tax, total amount, and COGS.
 */
export function calculateCartTotals(
  cart: CartItem[],
  discountCode = ''
): {
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  totalCogs: number;
} {
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const totalCogs = cart.reduce((sum, item) => sum + (item.product.cost_price || Math.round(item.product.price * 0.6)) * item.quantity, 0);

  if (subtotal === 0) {
    return {
      subtotal: 0,
      shippingFee: 0,
      discountAmount: 0,
      taxAmount: 0,
      totalAmount: 0,
      totalCogs: 0,
    };
  }

  // Free shipping for orders >= 10,000,000 VND
  const shippingFee = subtotal >= 10000000 ? 0 : 150000;

  let discountAmount = 0;
  const normalizedCode = discountCode.trim().toUpperCase();
  if (normalizedCode === 'AURELIA2026' || normalizedCode === 'VIP5') {
    discountAmount = Math.round(subtotal * 0.05);
  } else if (normalizedCode === 'ARCHITECT10') {
    discountAmount = Math.round(subtotal * 0.1);
  }

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxableBase * 0.08); // 8% VAT
  const totalAmount = taxableBase + taxAmount + shippingFee;

  return {
    subtotal,
    shippingFee,
    discountAmount,
    taxAmount,
    totalAmount,
    totalCogs,
  };
}

/**
 * Compute comprehensive P&L, Cashflow, AR, and Inventory Valuation metrics from live D1 state.
 */
export function computeFinancialSummary(
  items: ProductItem[],
  orders: OrderRecord[],
  ledger: LedgerEntry[]
): FinancialSummary {
  // Gross Revenue from all non-cancelled orders
  const activeOrders = orders.filter((o) => o.order_status !== 'Cancelled');
  const grossRevenue = activeOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  // Accounts Receivable (Unpaid active orders)
  const accountsReceivable = activeOrders
    .filter((o) => o.payment_status === 'unpaid')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  // Recognized Revenue from RECEIPT ledger vouchers
  const recognizedRevenue = ledger
    .filter((e) => e.entry_type === 'RECEIPT')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  // COGS from EXPENSE ledger entries categorized as COGS
  const totalCogs = ledger
    .filter((e) => e.entry_type === 'EXPENSE' && e.category.toLowerCase().includes('giá vốn'))
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  // Operating Expenses (all other EXPENSE vouchers outside COGS)
  const operatingExpenses = ledger
    .filter((e) => e.entry_type === 'EXPENSE' && !e.category.toLowerCase().includes('giá vốn'))
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const grossProfit = recognizedRevenue - totalCogs;
  const grossMarginPercent =
    recognizedRevenue > 0 ? Math.round((grossProfit / recognizedRevenue) * 1000) / 10 : 0;

  // Estimated VAT payable from paid orders
  const vatPayable = activeOrders
    .filter((o) => o.payment_status === 'paid')
    .reduce((sum, o) => sum + Number(o.tax_amount || 0), 0);

  const netProfit = grossProfit - operatingExpenses;

  // Cash on hand = Total Cash/Bank receipts minus non-inventory cash expenses
  const cashExpenses = ledger
    .filter((e) => e.entry_type === 'EXPENSE' && e.payment_account !== 'Kho Hàng Thực Tế')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const cashOnHand = recognizedRevenue - cashExpenses;

  // Inventory Valuation at cost_price
  const activeItems = items.filter((item) => item.status !== 'archived');
  const inventoryValuation = activeItems.reduce(
    (sum, item) => sum + Number(item.cost_price || 0) * Math.max(0, Number(item.stock || 0)),
    0
  );
  const totalInventoryUnits = activeItems.reduce(
    (sum, item) => sum + Math.max(0, Number(item.stock || 0)),
    0
  );

  return {
    grossRevenue,
    recognizedRevenue,
    totalCogs,
    grossProfit,
    grossMarginPercent,
    operatingExpenses,
    vatPayable,
    netProfit,
    cashOnHand,
    accountsReceivable,
    inventoryValuation,
    totalInventoryUnits,
  };
}
