import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, CheckCircle2, ArrowRight, AlertCircle } from 'lucide-react';
import { CartItem, PaymentMethod, OrderLineItem } from '../types';
import { calculateCartTotals, formatVND } from '../utils/accounting';
import { ResilientImage } from './ResilientImage';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (productId: number, delta: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  onOrderSuccess: () => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderSuccess,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [discountCode, setDiscountCode] = useState('');
  const [note, setNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrderCode, setConfirmedOrderCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const totals = calculateCartTotals(cart, discountCode);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setErrorMsg('Giỏ hàng của bạn đang trống.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      setErrorMsg('Vui lòng điền đầy đủ Họ tên, Số điện thoại và Địa chỉ nhận hàng.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const lineItems: OrderLineItem[] = cart.map((c) => ({
      product_id: c.product.id,
      sku: c.product.sku,
      title: c.product.title,
      price: c.product.price,
      cost_price: c.product.cost_price,
      quantity: c.quantity,
      image_url: c.product.image_url,
    }));

    try {
      const res = await fetch('/api/orders/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim(),
          shipping_address: shippingAddress.trim(),
          payment_method: paymentMethod,
          payment_status: paymentMethod === 'BANK_TRANSFER' ? 'paid' : 'unpaid',
          order_status: paymentMethod === 'BANK_TRANSFER' ? 'Confirmed' : 'pending',
          items_json: JSON.stringify(lineItems),
          subtotal: totals.subtotal,
          shipping_fee: totals.shippingFee,
          discount_amount: totals.discountAmount,
          tax_amount: totals.taxAmount,
          total_amount: totals.totalAmount,
          total_cogs: totals.totalCogs,
          note: note.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setConfirmedOrderCode(data.order_code);
        onClearCart();
        onOrderSuccess();
      } else {
        setErrorMsg(data.error || 'Không thể tạo đơn hàng.');
      }
    } catch {
      setErrorMsg('Lỗi kết nối khi gửi đơn hàng lên Cloudflare D1.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Giỏ hàng và Thanh toán"
    >
      <div className="w-full max-w-xl bg-[#FAF8F5] h-full flex flex-col justify-between border-l border-zinc-300 shadow-2xl overflow-y-auto">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-zinc-200 flex items-center justify-between sticky top-0 bg-[#FAF8F5] z-10">
          <div>
            <h2 className="text-lg font-serif-display font-semibold text-zinc-900">
              Giỏ Hàng & Thanh Toán Đơn Hàng
            </h2>
            <p className="text-xs text-zinc-500">
              Tự động lập hóa đơn VAT 8% và đồng bộ tồn kho Cloudflare D1
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrderCode(null);
              onClose();
            }}
            aria-label="Đóng giỏ hàng"
            className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="p-6 space-y-6 flex-1">
          {confirmedOrderCode ? (
            <div className="p-6 bg-white border border-emerald-800/20 rounded-xl space-y-4 text-center my-8">
              <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
              <div className="space-y-1">
                <div className="text-xs font-mono-tabular uppercase text-emerald-800">
                  Đặt Hàng Thành Công
                </div>
                <h3 className="text-xl font-serif-display font-semibold text-zinc-900">
                  Mã Đơn: {confirmedOrderCode}
                </h3>
                <p className="text-xs text-zinc-600 max-w-sm mx-auto leading-relaxed">
                  Đơn hàng đã được lưu vào bảng <code className="font-mono-tabular">orders</code> trên Cloudflare D1.
                  {paymentMethod === 'BANK_TRANSFER'
                    ? ' Phiếu thu doanh thu và bút toán giá vốn (COGS) đã được tự động ghi vào Sổ Cái Kế Toán.'
                    : ' Đơn hàng COD đã được ghi nhận vào Công nợ phải thu.'}
                </p>
              </div>
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrderCode(null);
                    onClose();
                  }}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg"
                >
                  Tiếp Tục Mua Sắm
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-700">Chưa có sản phẩm nào trong giỏ hàng</p>
              <p className="text-xs text-zinc-500">
                Hãy chọn sản phẩm từ danh mục trưng bày để trải nghiệm quy trình đặt hàng và hạch toán kế toán tự động.
              </p>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-3">
                {cart.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="p-3.5 bg-white border border-zinc-200 rounded-xl flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F3EFEA] shrink-0">
                        <ResilientImage
                          src={product.image_url}
                          alt={product.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-mono-tabular text-zinc-400">{product.sku}</div>
                        <h4 className="text-sm font-semibold text-zinc-900 truncate">{product.title}</h4>
                        <div className="text-xs font-mono-tabular text-zinc-700 mt-0.5">
                          {formatVND(product.price)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center border border-zinc-200 rounded-lg bg-[#FAF8F5]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, -1)}
                          aria-label={`Giảm số lượng ${product.title}`}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono-tabular font-semibold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, 1)}
                          aria-label={`Tăng số lượng ${product.title}`}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Xóa ${product.title} khỏi giỏ`}
                        className="p-1.5 text-zinc-400 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Financial Breakdown */}
              <div className="p-4 bg-white border border-zinc-200 rounded-xl space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-100">
                  <label htmlFor="coupon-input" className="text-zinc-600 font-medium">
                    Mã ưu đãi (Thử: <code className="font-mono-tabular text-amber-900">AURELIA2026</code>)
                  </label>
                  <input
                    id="coupon-input"
                    type="text"
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    placeholder="Nhập mã giảm giá"
                    className="px-2.5 py-1 text-xs border border-zinc-300 rounded-md font-mono-tabular uppercase w-36"
                  />
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Tạm tính ({cart.reduce((s, i) => s + i.quantity, 0)} sản phẩm)</span>
                  <span className="font-mono-tabular font-medium text-zinc-900">{formatVND(totals.subtotal)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Chiết khấu thương mại</span>
                    <span className="font-mono-tabular">-{formatVND(totals.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>Thuế GTGT (VAT 8%)</span>
                  <span className="font-mono-tabular">{formatVND(totals.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Phí vận chuyển bảo hiểm</span>
                  <span className="font-mono-tabular">
                    {totals.shippingFee === 0 ? 'Miễn phí' : formatVND(totals.shippingFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-zinc-200 flex justify-between text-sm font-semibold text-zinc-900">
                  <span>Tổng thanh toán</span>
                  <span className="font-mono-tabular text-amber-900">{formatVND(totals.totalAmount)}</span>
                </div>
              </div>

              {/* Customer Information Form */}
              <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Thông Tin Giao Hàng & Chứng Từ Kế Toán
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cust-name" className="block text-xs font-medium text-zinc-700 mb-1">
                      Họ và tên người nhận *
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-phone" className="block text-xs font-medium text-zinc-700 mb-1">
                      Số điện thoại *
                    </label>
                    <input
                      id="cust-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0908123456"
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cust-email" className="block text-xs font-medium text-zinc-700 mb-1">
                    Email nhận hóa đơn điện tử
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="client@company.vn"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="cust-address" className="block text-xs font-medium text-zinc-700 mb-1">
                    Địa chỉ giao hàng chi tiết *
                  </label>
                  <input
                    id="cust-address"
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, Đường, Phường/Xã, Quận/Huyện, Tỉnh/Thành phố"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Phương thức thanh toán & Hạch toán
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('BANK_TRANSFER')}
                      className={`p-2.5 text-left border rounded-lg text-xs transition-colors ${
                        paymentMethod === 'BANK_TRANSFER'
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div className="font-semibold">Chuyển khoản Ngân hàng</div>
                      <div className="text-[11px] opacity-80">Tự động lập Phiếu Thu ngay</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('COD')}
                      className={`p-2.5 text-left border rounded-lg text-xs transition-colors ${
                        paymentMethod === 'COD'
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div className="font-semibold">Thu hộ khi giao (COD)</div>
                      <div className="text-[11px] opacity-80">Ghi nhận Công nợ phải thu</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="cust-note" className="block text-xs font-medium text-zinc-700 mb-1">
                    Ghi chú đơn hàng / Thông tin xuất MST
                  </label>
                  <input
                    id="cust-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú giờ nhận hoặc Mã số thuế doanh nghiệp..."
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}
              </form>
            </>
          )}
        </div>

        {/* Drawer Footer */}
        {cart.length > 0 && !confirmedOrderCode && (
          <div className="p-6 border-t border-zinc-200 bg-white sticky bottom-0">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3 px-6 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <span>{submitting ? 'Đang xử lý đơn hàng...' : `Xác Nhận Đặt Hàng · ${formatVND(totals.totalAmount)}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
