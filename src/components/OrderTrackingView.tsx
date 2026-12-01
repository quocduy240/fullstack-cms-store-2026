import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Package,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  MapPin,
  Phone,
  CreditCard,
  ArrowLeft,
} from 'lucide-react';
import { MagentoOrder, OrderStatus } from '../types';
import {
  formatVndCurrency,
  formatEditorialDate,
  filterAndMaskPublicTrackedOrders,
} from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface OrderTrackingViewProps {
  initialQuery?: string;
  fallbackOrders: MagentoOrder[];
  onBackToStore: () => void;
}

const ORDER_STEPS: { id: OrderStatus; label: string; desc: string }[] = [
  { id: 'pending', label: 'Chờ xác nhận', desc: 'Đã ghi nhận trên Cloudflare D1' },
  { id: 'confirmed', label: 'Đã xác nhận', desc: 'Kỹ thuật viên đang kiểm định & đóng gói' },
  { id: 'shipping', label: 'Đang giao hàng', desc: 'Đơn vị vận chuyển chuyên biệt đang giao' },
  { id: 'completed', label: 'Hoàn tất', desc: 'Đã bàn giao & kích hoạt bảo hành điện tử' },
];

function getStepRank(status: OrderStatus): number {
  if (status === 'pending') return 1;
  if (status === 'confirmed') return 2;
  if (status === 'shipping') return 3;
  if (status === 'completed') return 4;
  return 0;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  initialQuery = '',
  fallbackOrders,
  onBackToStore,
}) => {
  const [queryInput, setQueryInput] = useState(initialQuery || 'AUR-2026-8801');
  const [matchedOrders, setMatchedOrders] = useState<MagentoOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const performLookup = useCallback(
    async (q: string) => {
      const clean = q.trim();
      if (!clean) return;
      setLoading(true);
      setHasSearched(true);

      try {
        const res = await fetch(`/api/orders/track?query=${encodeURIComponent(clean)}`);
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.data)) {
            setMatchedOrders(json.data);
            setLoading(false);
            return;
          }
        } else if (res.status === 400) {
          setMatchedOrders([]);
          setLoading(false);
          return;
        }
      } catch {
        // Fallback to local orders list with strict exact matching and PII masking
      }

      setMatchedOrders(filterAndMaskPublicTrackedOrders(fallbackOrders, clean));
      setLoading(false);
    },
    [fallbackOrders]
  );

  useEffect(() => {
    performLookup(initialQuery || 'AUR-2026-8801');
  }, [initialQuery, performLookup]);

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular uppercase text-amber-900 font-semibold">
            CLOUDFLARE D1 ORDER MANAGEMENT SYSTEM
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-stone-900">
            Tra Cứu Hành Trình Đơn Hàng
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToStore}
          className="px-4 py-2 text-xs font-semibold border border-stone-300 rounded-lg text-stone-700 hover:text-stone-900 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay Lại Cửa Hàng</span>
        </button>
      </div>

      {/* Search Form Card */}
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            performLookup(queryInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Nhập Mã đơn hàng (VD: AUR-2026-8801) hoặc Số điện thoại (VD: 0903128456)..."
              aria-label="Nhập mã đơn hàng hoặc số điện thoại"
              className="w-full pl-10 pr-4 py-2.5 text-xs font-mono-tabular bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 text-xs font-semibold bg-stone-900 hover:bg-amber-900 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Đang truy vấn D1...' : 'Tra Cứu Đơn Hàng'}
          </button>
        </form>

        {/* Sample quick-test order codes */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <span>Mã đơn mẫu trên D1 để tra cứu nhanh:</span>
          {['AUR-2026-8801', 'AUR-2026-8802', 'AUR-2026-8803', 'AUR-2026-8804', '0903128456'].map(
            (sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQueryInput(sample);
                  performLookup(sample);
                }}
                className="px-2.5 py-1 rounded bg-stone-100 hover:bg-stone-200 text-stone-800 font-mono-tabular text-[11px] transition-colors"
              >
                {sample}
              </button>
            )
          )}
        </div>
      </div>

      {/* Results List */}
      {hasSearched && matchedOrders.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-2">
          <Package className="w-8 h-8 text-stone-400 mx-auto" />
          <div className="text-base font-semibold text-stone-800">
            Không tìm thấy đơn hàng khớp với "{queryInput}"
          </div>
          <p className="text-xs text-stone-500">
            Vui lòng kiểm tra lại Mã đơn hàng (ví dụ: AUR-2026-8801) hoặc Số điện thoại đặt hàng.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {matchedOrders.map((order) => {
            const rank = getStepRank(order.status);

            return (
              <article
                key={order.order_code}
                className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-2xs"
              >
                {/* Order Header */}
                <div className="px-6 py-4 bg-stone-900 text-white flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Package className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="text-sm font-mono-tabular font-bold">
                        {order.order_code}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        Ngày đặt: {formatEditorialDate(order.created_at)} · Cập nhật:{' '}
                        {formatEditorialDate(order.updated_at)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded text-xs font-mono-tabular bg-stone-800 text-amber-300 border border-stone-700">
                      {order.payment_method}
                    </span>
                    <span className="text-base font-mono-tabular font-bold text-white">
                      {formatVndCurrency(order.total_amount)}
                    </span>
                  </div>
                </div>

                {/* 4-Step Visual Progress Bar */}
                <div className="p-6 border-b border-stone-200 bg-[#FBF9F5]">
                  {order.status === 'cancelled' ? (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2.5 text-xs text-red-800 font-medium">
                      <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                      <span>Đơn hàng này đã bị hủy theo yêu cầu.</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      {ORDER_STEPS.map((st, idx) => {
                        const stepNum = idx + 1;
                        const isDone = rank >= stepNum;
                        const isCurrent = rank === stepNum;
                        return (
                          <div
                            key={st.id}
                            className={`p-3.5 rounded-xl border transition-colors ${
                              isCurrent
                                ? 'bg-white border-amber-900 shadow-2xs'
                                : isDone
                                ? 'bg-emerald-950/5 border-emerald-800/30'
                                : 'bg-stone-100/70 border-stone-200 opacity-60'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-[11px] font-mono-tabular font-bold text-stone-500">
                                BƯỚC 0{stepNum}
                              </span>
                              {isDone ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                              ) : (
                                <Clock className="w-4 h-4 text-stone-400" />
                              )}
                            </div>
                            <div className="text-xs font-semibold text-stone-900">
                              {st.label}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                              {st.desc}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Customer Info & Ordered Items */}
                <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 space-y-3 text-xs">
                    <div className="font-semibold text-stone-900 uppercase font-mono-tabular">
                      Thông Tin Giao Nhận
                    </div>
                    <div className="p-4 rounded-xl bg-[#FBF9F5] border border-stone-200 space-y-2 text-stone-700">
                      <div className="font-semibold text-stone-900 text-sm">
                        {order.customer_name}
                      </div>
                      <div className="flex items-center gap-2 font-mono-tabular">
                        <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span>{order.customer_phone}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <span>{order.shipping_address}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1 border-t border-stone-200/70">
                        <CreditCard className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span>
                          Phương thức: <strong>{order.payment_method}</strong>
                          {order.coupon_code ? ` · Mã giảm giá: ${order.coupon_code}` : ''}
                        </span>
                      </div>
                      {order.notes && (
                        <div className="flex items-start gap-2 text-stone-500 italic">
                          <Truck className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                          <span>Ghi chú: {order.notes}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    <div className="text-xs font-semibold text-stone-900 uppercase font-mono-tabular">
                      Danh Sách Sản Phẩm ({order.items.length} SKU)
                    </div>
                    <div className="space-y-2.5">
                      {order.items.map((item) => (
                        <div
                          key={item.sku}
                          className="p-3 rounded-xl border border-stone-200 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                              <ResilientImage
                                src={item.image_url}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-tabular text-amber-900 font-semibold">
                                {item.sku}
                              </div>
                              <div className="text-xs font-semibold text-stone-900 truncate">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-stone-500 font-mono-tabular">
                                Số lượng: {item.qty} × {formatVndCurrency(item.price)}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs font-mono-tabular font-bold text-stone-900 shrink-0">
                            {formatVndCurrency(item.price * item.qty)}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-stone-100/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="text-stone-600">
                        Tạm tính: <strong className="font-mono-tabular">{formatVndCurrency(order.subtotal_amount)}</strong>
                        {order.discount_amount > 0 && (
                          <span className="text-emerald-800 ml-3">
                            Chiết khấu: <strong className="font-mono-tabular">-{formatVndCurrency(order.discount_amount)}</strong>
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-mono-tabular font-bold text-amber-900">
                        Thành tiền: {formatVndCurrency(order.total_amount)}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
