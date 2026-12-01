import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Tag,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Truck,
  ArrowRight,
} from 'lucide-react';
import {
  MagentoCartItem,
  MagentoCoupon,
  PaymentMethod,
} from '../types';
import { formatVndCurrency, calculateCartTotals } from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface MagentoCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartId: string;
  items: MagentoCartItem[];
  coupons: MagentoCoupon[];
  appliedCoupon: string | null;
  onUpdateQty: (sku: string, nextQty: number) => void;
  onRemoveItem: (sku: string) => void;
  onApplyCoupon: (code: string | null) => void;
  onClearCart: () => void;
  onOrderCreated: (orderCode: string) => void;
}

export const MagentoCartDrawer: React.FC<MagentoCartDrawerProps> = ({
  isOpen,
  onClose,
  cartId,
  items,
  coupons,
  appliedCoupon,
  onUpdateQty,
  onRemoveItem,
  onApplyCoupon,
  onClearCart,
  onOrderCreated,
}) => {
  const [couponInput, setCouponInput] = useState(appliedCoupon || '');
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Checkout Form State
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VIETQR');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    order_code: string;
    total_amount: number;
    payment_method: PaymentMethod;
  } | null>(null);

  if (!isOpen) return null;

  const totals = calculateCartTotals(items, appliedCoupon, coupons);

  const handleApplyCouponCode = async (codeToApply: string) => {
    const clean = codeToApply.trim().toUpperCase();
    setCouponInput(clean);
    if (!clean) {
      onApplyCoupon(null);
      setCouponFeedback(null);
      return;
    }

    const check = calculateCartTotals(items, clean, coupons);
    if (check.coupon_error) {
      setCouponFeedback({ type: 'error', message: check.coupon_error });
      return;
    }

    onApplyCoupon(check.applied_coupon);
    setCouponFeedback({
      type: 'success',
      message: `Đã áp mã ${check.applied_coupon}: Giảm ${formatVndCurrency(check.discount_amount)}`,
    });
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      setCheckoutError('Vui lòng nhập đầy đủ Họ tên, Số điện thoại và Địa chỉ nhận hàng.');
      return;
    }

    setSubmitting(true);
    setCheckoutError(null);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim(),
          shipping_address: shippingAddress.trim(),
          payment_method: paymentMethod,
          coupon_code: totals.applied_coupon,
          items,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCreatedOrder({
          order_code: data.order_code,
          total_amount: data.total_amount,
          payment_method: data.payment_method,
        });
        onClearCart();
        setStep('success');
      } else {
        setCheckoutError(data.error || 'Không thể khởi tạo đơn hàng trên Cloudflare D1.');
      }
    } catch {
      setCheckoutError('Lỗi kết nối tới Cloudflare Worker API (/api/orders).');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div className="w-full max-w-lg bg-[#FBF9F5] h-full flex flex-col justify-between border-l border-stone-300 shadow-2xl overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-amber-900" />
            <div>
              <h2 id="cart-drawer-title" className="text-base font-serif-display font-bold text-stone-900">
                {step === 'cart'
                  ? 'Giỏ Hàng Magento Headless'
                  : step === 'checkout'
                  ? 'Thanh Toán & Giao Nhận D1'
                  : 'Đặt Hàng Thành Công'}
              </h2>
              <div className="text-[11px] font-mono-tabular text-stone-500">
                Cart ID: {cartId} · {items.reduce((s, i) => s + i.qty, 0)} sản phẩm
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng giỏ hàng"
            className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 'success' && createdOrder ? (
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono-tabular uppercase text-emerald-800 font-semibold">
                  Đơn Hàng Đã Lưu Vào Cloudflare D1
                </div>
                <h3 className="text-xl font-serif-display font-bold text-stone-900">
                  Mã Đơn: {createdOrder.order_code}
                </h3>
                <p className="text-xs text-stone-600">
                  Sử dụng mã đơn hàng <strong className="font-mono-tabular">{createdOrder.order_code}</strong> hoặc số điện thoại{' '}
                  <strong className="font-mono-tabular">{customerPhone}</strong> để tra cứu trạng thái vận chuyển mọi lúc.
                </p>
              </div>

              {createdOrder.payment_method === 'VIETQR' && (
                <div className="p-4 rounded-xl bg-[#FBF9F5] border border-amber-900/20 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-amber-900" />
                      <span>Hướng Dẫn Chuyển Khoản VietQR Napas 24/7</span>
                    </span>
                    <span className="text-[11px] font-mono-tabular bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                      Tự động đối soát
                    </span>
                  </div>
                  <div className="text-xs font-mono-tabular text-stone-700 space-y-1 pt-1">
                    <div>Ngân hàng: <strong>Vietcombank — CN TP.HCM</strong></div>
                    <div>Số tài khoản: <strong>0071002026888</strong></div>
                    <div>Chủ tài khoản: <strong>CONG TY TNHH AURELIA ATELIER</strong></div>
                    <div>Số tiền: <strong className="text-amber-900">{formatVndCurrency(createdOrder.total_amount)}</strong></div>
                    <div>Nội dung CK: <strong className="text-stone-900">{createdOrder.order_code}</strong></div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const code = createdOrder.order_code;
                    setStep('cart');
                    setCreatedOrder(null);
                    onOrderCreated(code);
                  }}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold bg-stone-900 hover:bg-amber-900 text-white rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <span>Tra Cứu Đơn Hàng Này</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    setCreatedOrder(null);
                    onClose();
                  }}
                  className="py-2.5 px-4 text-xs font-medium border border-stone-300 text-stone-700 hover:text-stone-900 rounded-lg"
                >
                  Tiếp Tục Mua Sắm
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-stone-300 mx-auto" />
              <div className="text-base font-medium text-stone-800">
                Giỏ hàng của bạn đang trống
              </div>
              <p className="text-xs text-stone-500 max-w-xs mx-auto">
                Hãy khám phá danh mục sản phẩm chế tác thủ công tại cửa hàng để thêm SKU vào giỏ hàng.
              </p>
            </div>
          ) : step === 'cart' ? (
            <>
              {/* Cart Items List */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.sku}
                    className="p-3.5 bg-white border border-stone-200 rounded-xl flex items-center gap-3.5"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                      <ResilientImage
                        src={item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-[11px] font-mono-tabular text-amber-900 font-semibold">
                        {item.sku}
                      </div>
                      <div className="text-xs font-semibold text-stone-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-xs font-mono-tabular font-bold text-stone-800">
                        {formatVndCurrency(item.price)}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.sku)}
                        aria-label={`Xóa ${item.name}`}
                        className="text-stone-400 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center border border-stone-300 rounded-lg bg-[#FBF9F5]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.sku, item.qty - 1)}
                          aria-label="Giảm số lượng"
                          className="p-1.5 text-stone-600 hover:text-stone-900"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-mono-tabular font-semibold text-stone-900">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.sku, item.qty + 1)}
                          aria-label="Tăng số lượng"
                          className="p-1.5 text-stone-600 hover:text-stone-900"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon Promotion Box (applyCouponToCart) */}
              <div className="p-4 bg-white border border-stone-200 rounded-xl space-y-3">
                <label
                  htmlFor="magento-coupon-input"
                  className="block text-xs font-semibold text-stone-800 flex items-center gap-1.5"
                >
                  <Tag className="w-3.5 h-3.5 text-amber-900" />
                  <span>Mã Khuyến Mãi Magento (applyCouponToCart)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="magento-coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã (VD: AURELIA10, ATELIER15)"
                    className="flex-1 px-3 py-2 text-xs font-mono-tabular bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCouponCode(couponInput)}
                    className="px-3.5 py-2 text-xs font-semibold bg-stone-900 hover:bg-stone-800 text-white rounded-lg whitespace-nowrap shrink-0"
                  >
                    Áp dụng
                  </button>
                </div>

                {/* Quick select coupon pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {coupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => handleApplyCouponCode(c.code)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular border transition-colors ${
                        totals.applied_coupon === c.code
                          ? 'bg-amber-900 text-white border-amber-900 font-semibold'
                          : 'bg-stone-100 text-stone-700 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      {c.code} (-{c.discount_percent}%)
                    </button>
                  ))}
                </div>

                {couponFeedback && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                      couponFeedback.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {couponFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                    )}
                    <span>{couponFeedback.message}</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Step 2: Customer Shipping & Payment Checkout Form */
            <form id="magento-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              <div className="p-4 bg-white border border-stone-200 rounded-xl space-y-3.5">
                <div className="text-xs font-semibold text-stone-900 uppercase tracking-wider font-mono-tabular">
                  1. Thông Tin Người Nhận Hàng
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Họ và tên khách hàng *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nguyễn Minh Quân"
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Số điện thoại tra cứu đơn *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0903128456"
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Email nhận hóa đơn
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="khachhang@domain.vn"
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Địa chỉ giao hàng chi tiết *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, Đường, Phường/Xã, Quận/Huyện, Tỉnh/Thành phố"
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Ghi chú đơn hàng / Yêu cầu khắc tên
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ghi chú giờ giao hàng hoặc xuất hóa đơn công ty..."
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              {/* Payment Method Selector: VIETQR vs COD */}
              <div className="p-4 bg-white border border-stone-200 rounded-xl space-y-3">
                <div className="text-xs font-semibold text-stone-900 uppercase tracking-wider font-mono-tabular">
                  2. Phương Thức Thanh Toán
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('VIETQR')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                      paymentMethod === 'VIETQR'
                        ? 'border-amber-900 bg-amber-950/5'
                        : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <QrCode className="w-4 h-4 text-amber-900 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-stone-900">Chuyển khoản VietQR</div>
                      <div className="text-[11px] text-stone-500">Quét mã QR ngân hàng 24/7</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                      paymentMethod === 'COD'
                        ? 'border-amber-900 bg-amber-950/5'
                        : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <Truck className="w-4 h-4 text-amber-900 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-stone-900">Thanh toán COD</div>
                      <div className="text-[11px] text-stone-500">Đồng kiểm & thu tiền tận nơi</div>
                    </div>
                  </button>
                </div>
              </div>

              {checkoutError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{checkoutError}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Drawer Footer Totals & CTA */}
        {items.length > 0 && step !== 'success' && (
          <div className="p-6 bg-white border-t border-stone-200 space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Tạm tính ({items.reduce((s, i) => s + i.qty, 0)} sản phẩm)</span>
                <span className="font-mono-tabular font-medium text-stone-900">
                  {formatVndCurrency(totals.subtotal_amount)}
                </span>
              </div>
              {totals.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Chiết khấu mã ({totals.applied_coupon})</span>
                  <span className="font-mono-tabular font-semibold">
                    -{formatVndCurrency(totals.discount_amount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-stone-600">
                <span>Vận chuyển bảo hiểm Flagship</span>
                <span className="font-mono-tabular text-emerald-800 font-medium">Miễn phí</span>
              </div>
              <div className="pt-2 border-t border-stone-200 flex justify-between items-baseline">
                <span className="text-sm font-semibold text-stone-900">Tổng thanh toán</span>
                <span className="text-lg font-mono-tabular font-bold text-amber-900">
                  {formatVndCurrency(totals.total_amount)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-4 text-xs font-semibold bg-stone-900 hover:bg-amber-900 text-white rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <span>Tiến Hành Đặt Hàng & Thanh Toán</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-2.5 text-xs font-medium border border-stone-300 text-stone-700 hover:text-stone-900 rounded-xl"
                >
                  Quay lại giỏ
                </button>
                <button
                  type="submit"
                  form="magento-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold bg-amber-900 hover:bg-amber-950 disabled:opacity-50 text-white rounded-xl transition-colors"
                >
                  {submitting ? 'Đang lưu đơn hàng D1...' : 'Xác Nhận Đặt Hàng'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
