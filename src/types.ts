export type ItemStatus = 'active' | 'draft' | 'archived';

export interface ProductItem {
  id: number;
  title: string;
  description: string;
  image_url: string;
  status: ItemStatus;
  sku: string;
  category: string;
  price: number;       // Giá bán (VND)
  cost_price: number;  // Giá vốn COGS (VND)
  stock: number;       // Tồn kho
  featured: number;    // 1 = Nổi bật, 0 = Thường
  specs: string;       // Thông số kỹ thuật / Chất liệu
  created_at: string;
}

export interface CartItem {
  product: ProductItem;
  quantity: number;
}

export type OrderStatus = 'pending' | 'Confirmed' | 'Shipping' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'COD' | 'BANK_TRANSFER' | 'CORPORATE_INVOICE';

export interface OrderLineItem {
  product_id: number;
  sku: string;
  title: string;
  price: number;
  cost_price: number;
  quantity: number;
  image_url: string;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  items_json: string; // JSON string of OrderLineItem[]
  subtotal: number;
  shipping_fee: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  total_cogs: number;
  note: string;
  created_at: string;
}

export type LedgerEntryType = 'RECEIPT' | 'EXPENSE';

export interface LedgerEntry {
  id: number;
  voucher_code: string;    // Mã phiếu: PT-2026... hoặc PC-2026...
  entry_type: LedgerEntryType;
  category: string;        // Doanh Thu Bán Hàng, Giá Vốn Hàng Bán, Vận Hành & Kho Bãi, Marketing, Thuế VAT...
  amount: number;          // VND
  description: string;
  reference_code: string;  // Mã đơn hàng liên kết (VD: ORD-840219)
  payment_account: string; // Ngân Hàng (ACB/VCB) | Tiền Mặt Tại Quỹ | Công Nợ COD
  entry_date: string;      // YYYY-MM-DD
  created_at: string;
}

export interface FinancialSummary {
  grossRevenue: number;       // Tổng doanh thu đơn hàng đã xác nhận/thanh toán + phiếu thu
  recognizedRevenue: number;  // Doanh thu thực thu (Phiếu thu RECEIPT)
  totalCogs: number;          // Tổng giá vốn hàng bán (COGS)
  grossProfit: number;        // Lợi nhuận gộp = Doanh thu thực thu - COGS
  grossMarginPercent: number; // Biên lợi nhuận gộp (%)
  operatingExpenses: number;  // Chi phí vận hành (Phiếu chi EXPENSE ngoài COGS)
  vatPayable: number;         // Thuế GTGT 8% ước tính
  netProfit: number;          // Lợi nhuận ròng sau thuế
  cashOnHand: number;         // Quỹ tiền mặt & ngân hàng ròng
  accountsReceivable: number; // Công nợ phải thu (Đơn hàng chưa thanh toán / COD đang giao)
  inventoryValuation: number; // Giá trị tồn kho theo giá vốn
  totalInventoryUnits: number;
}
