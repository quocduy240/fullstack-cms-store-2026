import React, { useState } from 'react';
import { Lock, CheckCircle2, Truck, FileText, Trash2, AlertCircle } from 'lucide-react';
import { OrderRecord, OrderLineItem, OrderStatus, PaymentStatus } from '../types';
import { formatVND } from '../utils/accounting';

interface OrdersManagementViewProps {
  orders: OrderRecord[];
  adminToken: string | null;
  onRequestAuth: () => void;
  onRefreshAll: () => Promise<void>;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  Confirmed: 'Đã xác nhận',
  Shipping: 'Đang vận chuyển',
  Delivered: 'Đã giao thành công',
  Cancelled: 'Đã hủy',
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Chưa thanh toán (Công nợ)',
  paid: 'Đã thu tiền (Đã hạch toán)',
  refunded: 'Đã hoàn tiền',
};

export const OrdersManagementView: React.FC<OrdersManagementViewProps> = ({
  orders,
  adminToken,
  onRequestAuth,
  onRefreshAll,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const filteredOrders = orders.filter((o) =>
    filterStatus === 'ALL' ? true : o.order_status === filterStatus
  );

  const handleUpdateOrder = async (
    order: OrderRecord,
    updates: { order_status?: OrderStatus; payment_status?: PaymentStatus }
  ) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }

    setUpdatingId(order.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/orders?id=${order.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(updates),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const msg =
          updates.payment_status === 'paid'
            ? `Đã xác nhận thu tiền đơn ${order.order_code} và tự động kết chuyển Phiếu Thu + Giá vốn (COGS) vào Sổ Cái Kế Toán.`
            : `Đã cập nhật trạng thái đơn hàng ${order.order_code}.`;
        setFeedback(msg);
        await onRefreshAll();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteOrder = async (order: OrderRecord) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }

    const res = await fetch(`/api/orders?id=${order.id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    if (res.ok) {
      setFeedback(`Đã xóa đơn hàng ${order.order_code} khỏi bảng orders trên D1.`);
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      await onRefreshAll();
    }
  };

  const parseLineItems = (jsonStr: string): OrderLineItem[] => {
    try {
      const parsed = JSON.parse(jsonStr);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <div className="text-xs font-medium text-amber-900">
            Điều Phối Đơn Hàng Đa Kênh · Tự Động Đối Soát Công Nợ & Kết Chuyển Sổ Cái
          </div>
          <h1 className="text-2xl md:text-3xl font-serif-display font-semibold text-zinc-900 mt-1">
            Quản Lý Đơn Hàng & Vận Chuyển (OMS)
          </h1>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg overflow-x-auto">
          {[
            { id: 'ALL', label: `Tất cả (${orders.length})` },
            { id: 'pending', label: 'Chờ xác nhận' },
            { id: 'Confirmed', label: 'Đã xác nhận' },
            { id: 'Shipping', label: 'Đang giao' },
            { id: 'Delivered', label: 'Hoàn tất' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filterStatus === tab.id
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-semibold underline">
            Đóng
          </button>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3.5 px-4">Mã Đơn · Ngày Lập</th>
                <th className="py-3.5 px-4">Khách Hàng & Địa Chỉ</th>
                <th className="py-3.5 px-4">Thanh Toán</th>
                <th className="py-3.5 px-4">Trạng Thái Vận Đơn</th>
                <th className="py-3.5 px-4 text-right">Tổng Tiền (Có VAT)</th>
                <th className="py-3.5 px-4 text-right">Giá Vốn (COGS)</th>
                <th className="py-3.5 px-4 text-right">Điều Phối (Admin)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {filteredOrders.map((order) => {
                const lines = parseLineItems(order.items_json);
                return (
                  <tr key={order.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="font-mono-tabular font-semibold text-zinc-900 hover:text-amber-900 underline"
                      >
                        {order.order_code}
                      </button>
                      <div className="text-zinc-500 font-mono-tabular mt-0.5">
                        {order.created_at.slice(0, 10)} · {lines.length} mặt hàng
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-zinc-900">{order.customer_name}</div>
                      <div className="text-zinc-500 font-mono-tabular">{order.customer_phone}</div>
                      <div className="text-zinc-500 truncate">{order.shipping_address}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-900">{order.payment_method}</div>
                      <div
                        className={`mt-0.5 font-medium ${
                          order.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-zinc-900">
                        {ORDER_STATUS_LABELS[order.order_status] || order.order_status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-zinc-900">
                      {formatVND(order.total_amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-zinc-600">
                      {formatVND(order.total_cogs)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {adminToken ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {order.payment_status !== 'paid' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() =>
                                handleUpdateOrder(order, {
                                  payment_status: 'paid',
                                  order_status: order.order_status === 'pending' ? 'Confirmed' : order.order_status,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap shrink-0"
                            >
                              Thu Tiền & Ghi Sổ
                            </button>
                          )}

                          {order.order_status === 'pending' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => handleUpdateOrder(order, { order_status: 'Confirmed' })}
                              className="px-2.5 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-md whitespace-nowrap shrink-0"
                            >
                              Duyệt Đơn
                            </button>
                          )}

                          {order.order_status === 'Confirmed' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() => handleUpdateOrder(order, { order_status: 'Shipping' })}
                              className="px-2.5 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>Giao Hàng</span>
                            </button>
                          )}

                          {order.order_status === 'Shipping' && (
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() =>
                                handleUpdateOrder(order, {
                                  order_status: 'Delivered',
                                  payment_status: 'paid',
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-md whitespace-nowrap shrink-0"
                            >
                              Hoàn Tất Giao
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            aria-label={`Xem hóa đơn ${order.order_code}`}
                            className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-zinc-100 rounded-md"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order)}
                            aria-label={`Xóa đơn ${order.order_code}`}
                            className="p-1.5 text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequestAuth}
                          className="text-xs text-amber-900 hover:underline inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Mở khóa Admin</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Invoice Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-[#FAF8F5] border border-zinc-300 rounded-2xl p-6 md:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-zinc-200">
              <div>
                <div className="text-xs text-zinc-500">CHỨNG TỪ HÓA ĐƠN BÁN HÀNG KIÊM PHIẾU XUẤT KHO</div>
                <h2 className="text-xl font-serif-display font-semibold text-zinc-900 mt-0.5">
                  Đơn Hàng #{selectedOrder.order_code}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-lg"
              >
                Đóng
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-white border border-zinc-200 rounded-xl space-y-1">
                <div className="font-semibold text-zinc-900">Thông Tin Khách Hàng</div>
                <div>Họ tên: {selectedOrder.customer_name}</div>
                <div className="font-mono-tabular">SĐT: {selectedOrder.customer_phone}</div>
                {selectedOrder.customer_email && <div>Email: {selectedOrder.customer_email}</div>}
                <div>Địa chỉ: {selectedOrder.shipping_address}</div>
              </div>
              <div className="p-4 bg-white border border-zinc-200 rounded-xl space-y-1">
                <div className="font-semibold text-zinc-900">Trạng Thái Hạch Toán</div>
                <div>Phương thức: {selectedOrder.payment_method}</div>
                <div>
                  Thanh toán:{' '}
                  <span className="font-semibold">
                    {PAYMENT_STATUS_LABELS[selectedOrder.payment_status]}
                  </span>
                </div>
                <div>
                  Vận chuyển:{' '}
                  <span className="font-semibold">
                    {ORDER_STATUS_LABELS[selectedOrder.order_status]}
                  </span>
                </div>
                <div>Ghi chú: {selectedOrder.note || 'Không có'}</div>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                    <th className="py-2.5 px-4">Sản Phẩm</th>
                    <th className="py-2.5 px-4 text-right">SL</th>
                    <th className="py-2.5 px-4 text-right">Đơn Giá</th>
                    <th className="py-2.5 px-4 text-right">Thành Tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {parseLineItems(selectedOrder.items_json).map((line, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-zinc-900">{line.title}</div>
                        <div className="text-zinc-500 font-mono-tabular">{line.sku}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">{line.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">{formatVND(line.price)}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                        {formatVND(line.price * line.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 text-xs">
              <div className="text-zinc-500 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-800 shrink-0" />
                <span>Giá vốn xuất kho (COGS): {formatVND(selectedOrder.total_cogs)}</span>
              </div>
              <div className="space-y-1 text-right font-mono-tabular">
                <div>Tạm tính: {formatVND(selectedOrder.subtotal)}</div>
                {selectedOrder.discount_amount > 0 && (
                  <div className="text-emerald-700">Chiết khấu: -{formatVND(selectedOrder.discount_amount)}</div>
                )}
                <div>Thuế VAT (8%): {formatVND(selectedOrder.tax_amount)}</div>
                <div className="text-base font-semibold text-zinc-900">
                  Tổng cộng: {formatVND(selectedOrder.total_amount)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
