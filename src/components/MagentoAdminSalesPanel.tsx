import React, { useState } from 'react';
import {
  ShoppingBag,
  Package,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertCircle,
  Search,
  Truck,
  Check,
  XCircle,
  Edit3,
  Trash2,
  Activity,
  X,
  Download,
} from 'lucide-react';
import {
  MagentoOrder,
  MagentoProduct,
  MagentoSyncLog,
  OrderStatus,
  WPMediaItem,
} from '../types';
import {
  formatVndCurrency,
  formatEditorialDate,
  computeSalesAnalytics,
  buildOrdersAccountingCsv,
} from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface MagentoAdminSalesPanelProps {
  mode: 'magento-orders' | 'magento-catalog';
  adminToken: string;
  orders: MagentoOrder[];
  products: MagentoProduct[];
  syncLogs: MagentoSyncLog[];
  mediaList: WPMediaItem[];
  onRefreshAll: () => Promise<void>;
}

const STATUS_BADGE_MAP: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Chờ xác nhận',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  confirmed: {
    label: 'Đã xác nhận',
    className: 'bg-blue-100 text-blue-900 border-blue-300',
  },
  shipping: {
    label: 'Đang giao hàng',
    className: 'bg-purple-100 text-purple-900 border-purple-300',
  },
  completed: {
    label: 'Hoàn tất',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  cancelled: {
    label: 'Đã hủy',
    className: 'bg-red-100 text-red-800 border-red-300',
  },
};

export const MagentoAdminSalesPanel: React.FC<MagentoAdminSalesPanelProps> = ({
  mode,
  adminToken,
  orders,
  products,
  syncLogs,
  mediaList,
  onRefreshAll,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [skuSearch, setSkuSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [syncingWebhook, setSyncingWebhook] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleExportAccountingCsv = () => {
    const csvContent = '\uFEFF' + buildOrdersAccountingCsv(filteredOrders);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `so-cai-don-hang-aurelia-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'success',
      message: `Đã xuất báo cáo kế toán (${filteredOrders.length} đơn hàng) ra định dạng CSV chuẩn UTF-8.`,
    });
  };

  // Inline SKU Edit State
  const [editingProduct, setEditingProduct] = useState<MagentoProduct | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editOriginalPrice, setEditOriginalPrice] = useState<number>(0);
  const [editStockQty, setEditStockQty] = useState<number>(0);
  const [editImageUrl, setEditImageUrl] = useState<string>('');

  // New Product Modal State
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newSku, setNewSku] = useState('AUR-ARC-012');
  const [newName, setNewName] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('living');
  const [newPrice, setNewPrice] = useState(18500000);
  const [newOriginalPrice, setNewOriginalPrice] = useState(21000000);
  const [newStockQty, setNewStockQty] = useState(12);
  const [newShortDesc, setNewShortDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState(
    '/src/assets/images/product_desk_lamp_1796113306639.jpg'
  );

  const analytics = computeSalesAnalytics(orders, products);

  const handleUpdateOrderStatus = async (orderCode: string, nextStatus: OrderStatus) => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ order_code: orderCode, status: nextStatus }),
      });
      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `Đã cập nhật trạng thái đơn hàng ${orderCode} sang "${STATUS_BADGE_MAP[nextStatus].label}" trên Cloudflare D1.`,
        });
        await onRefreshAll();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Không thể cập nhật trạng thái đơn hàng.' });
    }
  };

  const handleTriggerMagentoWebhook = async (sku?: string, price?: number, stockQty?: number) => {
    setSyncingWebhook(true);
    try {
      const res = await fetch('/api/webhooks/magento', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          event_type: sku
            ? 'catalog.product.inventory_price_sync'
            : 'catalog.full_edge_cache_purge',
          sku: sku || 'ALL-SKUS',
          price,
          stock_qty: stockQty,
          payload: sku
            ? `Webhook đồng bộ SKU ${sku}: Giá ${formatVndCurrency(price || 0)}, Tồn kho ${stockQty ?? 0} — Đã xóa KV Cache.`
            : 'Đồng bộ toàn bộ danh mục Magento GraphQL & xóa bộ nhớ đệm Cloudflare KV Edge.',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: data.message || 'Đã đồng bộ Webhook Magento và xóa cache KV thành công.',
        });
        await onRefreshAll();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Lỗi gọi Webhook Magento (/api/webhooks/magento).' });
    } finally {
      setSyncingWebhook(false);
    }
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const res = await fetch(`/api/admin/products/${encodeURIComponent(editingProduct.sku)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        price: editPrice,
        original_price: editOriginalPrice,
        stock_qty: editStockQty,
        image_url: editImageUrl,
      }),
    });

    if (res.ok) {
      await handleTriggerMagentoWebhook(editingProduct.sku, editPrice, editStockQty);
      setEditingProduct(null);
    }
  };

  const handleCreateNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;

    const categoryLabels: Record<string, string> = {
      living: 'Kiến Trúc & Nội Thất',
      horology: 'Đồng Hồ & Chế Tác',
      audio: 'Âm Thanh Hi-Res',
      coffee: 'Văn Hóa Cà Phê',
    };

    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        sku: newSku.trim().toUpperCase(),
        name: newName.trim(),
        category_id: newCategoryId,
        category_name: categoryLabels[newCategoryId] || 'Kiến Trúc & Nội Thất',
        price: Number(newPrice),
        original_price: Number(newOriginalPrice),
        stock_qty: Number(newStockQty),
        image_url: newImageUrl,
        short_description:
          newShortDesc.trim() ||
          'Tác phẩm chế tác thủ công đồng bộ qua hệ thống Magento Headless & Cloudflare R2.',
      }),
    });

    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Đã thêm sản phẩm mới SKU ${newSku.toUpperCase()} vào danh mục Magento D1 và xóa KV Cache.`,
      });
      setIsNewModalOpen(false);
      setNewName('');
      setNewShortDesc('');
      await onRefreshAll();
    }
  };

  const handleDeleteProduct = async (sku: string) => {
    const res = await fetch(`/api/admin/products/${encodeURIComponent(sku)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Đã xóa mã SKU ${sku} khỏi danh mục Magento và làm mới KV Cache.`,
      });
      await onRefreshAll();
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (
      q &&
      !o.order_code.toLowerCase().includes(q) &&
      !o.customer_name.toLowerCase().includes(q) &&
      !o.customer_phone.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const filteredProducts = products.filter((p) => {
    if (onlyLowStock && p.stock_qty > 5) return false;
    const q = skuSearch.trim().toLowerCase();
    if (
      q &&
      !p.sku.toLowerCase().includes(q) &&
      !p.name.toLowerCase().includes(q) &&
      !p.category_name.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline font-medium ml-4"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Sales Analytics 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
          <div className="text-xs text-stone-500">Tổng Doanh Số Đặt Hàng (GMV)</div>
          <div className="text-xl font-mono-tabular font-bold text-stone-900">
            {formatVndCurrency(analytics.totalGmv)}
          </div>
          <div className="text-[11px] text-stone-500">
            Trên tổng số {analytics.totalOrders} đơn hàng D1
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
          <div className="text-xs text-stone-500">Doanh Thu Đã Hoàn Tất</div>
          <div className="text-xl font-mono-tabular font-bold text-emerald-800">
            {formatVndCurrency(analytics.completedRevenue)}
          </div>
          <div className="text-[11px] text-emerald-700">
            {analytics.statusBreakdown.completed} đơn đã bàn giao
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
          <div className="text-xs text-stone-500">Giá Trị Đơn Trung Bình (AOV)</div>
          <div className="text-xl font-mono-tabular font-bold text-stone-900">
            {formatVndCurrency(analytics.averageOrderValue)}
          </div>
          <div className="text-[11px] text-stone-500">
            Thanh toán VietQR & COD
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-1">
          <div className="text-xs text-stone-500">Đơn Chờ Duyệt & Tồn Kho Thấp</div>
          <div className="text-xl font-mono-tabular font-bold text-amber-900">
            {analytics.pendingOrdersCount} đơn · {analytics.lowStockCount} SKU
          </div>
          <div className="text-[11px] text-amber-800">
            Cần duyệt đơn hoặc nhập thêm kho
          </div>
        </div>
      </div>

      {mode === 'magento-orders' ? (
        /* ================================================================
         * TAB 1: MAGENTO ORDER MANAGEMENT SYSTEM (OMS)
         * ================================================================ */
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
            <div>
              <div className="text-xs font-mono-tabular uppercase text-amber-900 font-semibold">
                MAGENTO SALES & ORDER FULFILLMENT (CLOUDFLARE D1)
              </div>
              <h2 className="text-xl font-serif-display font-bold text-stone-900">
                Quản Lý Đơn Hàng & Vận Chuyển ({orders.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Tìm mã đơn, tên khách, SĐT..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                />
              </div>
              <button
                type="button"
                onClick={handleExportAccountingCsv}
                className="px-3.5 py-2 text-xs font-semibold bg-stone-900 hover:bg-amber-900 text-white rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất Sổ Cái Kế Toán (CSV)</span>
              </button>
            </div>
          </div>

          {/* Order Status Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `Tất cả (${orders.length})` },
                { id: 'pending', label: `Chờ xác nhận (${analytics.statusBreakdown.pending})` },
                { id: 'confirmed', label: `Đã xác nhận (${analytics.statusBreakdown.confirmed})` },
                { id: 'shipping', label: `Đang giao (${analytics.statusBreakdown.shipping})` },
                { id: 'completed', label: `Hoàn tất (${analytics.statusBreakdown.completed})` },
                { id: 'cancelled', label: `Đã hủy (${analytics.statusBreakdown.cancelled})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-stone-900 text-white font-semibold'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Orders List */}
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const badge = STATUS_BADGE_MAP[order.status] || STATUS_BADGE_MAP.pending;
              return (
                <div
                  key={order.order_code}
                  className="p-5 rounded-xl border border-stone-200 bg-[#FBF9F5]/60 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-mono-tabular font-bold text-stone-900">
                        {order.order_code}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-mono-tabular font-semibold rounded border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-mono-tabular bg-stone-200 text-stone-800 rounded">
                        {order.payment_method}
                      </span>
                      {order.coupon_code && (
                        <span className="px-2 py-0.5 text-[11px] font-mono-tabular bg-amber-100 text-amber-900 rounded">
                          Mã: {order.coupon_code}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-xs text-stone-500 font-mono-tabular">
                        {formatEditorialDate(order.created_at)}
                      </span>
                      <span className="text-base font-mono-tabular font-bold text-amber-900">
                        {formatVndCurrency(order.total_amount)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    <div className="lg:col-span-5 text-xs space-y-1 text-stone-700">
                      <div className="font-semibold text-stone-900">
                        {order.customer_name} ·{' '}
                        <span className="font-mono-tabular">{order.customer_phone}</span>
                      </div>
                      <div className="text-stone-600">{order.shipping_address}</div>
                      {order.notes && (
                        <div className="text-stone-500 italic">Ghi chú: {order.notes}</div>
                      )}
                    </div>

                    <div className="lg:col-span-4 text-xs space-y-1">
                      {order.items.map((item) => (
                        <div
                          key={item.sku}
                          className="flex items-center justify-between text-stone-700 font-mono-tabular"
                        >
                          <span className="truncate max-w-[210px]">
                            {item.qty}x {item.name}
                          </span>
                          <span className="font-semibold">
                            {formatVndCurrency(item.price * item.qty)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* 1-Click Order Fulfillment Actions */}
                    <div className="lg:col-span-3 flex flex-wrap items-center justify-end gap-2">
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.order_code, 'confirmed')}
                          className="px-3 py-1.5 text-xs font-semibold bg-blue-800 hover:bg-blue-900 text-white rounded-lg flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Duyệt đơn</span>
                        </button>
                      )}
                      {(order.status === 'pending' || order.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.order_code, 'shipping')}
                          className="px-3 py-1.5 text-xs font-semibold bg-purple-800 hover:bg-purple-900 text-white rounded-lg flex items-center gap-1"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Giao hàng</span>
                        </button>
                      )}
                      {order.status !== 'completed' && order.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.order_code, 'completed')}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Hoàn tất</span>
                        </button>
                      )}
                      {order.status !== 'cancelled' && order.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus(order.order_code, 'cancelled')}
                          className="px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Hủy</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ================================================================
         * TAB 2: MAGENTO CATALOG, SKU INVENTORY & WEBHOOK REALTIME SYNC
         * ================================================================ */
        <div className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-200">
              <div>
                <div className="text-xs font-mono-tabular uppercase text-amber-900 font-semibold">
                  MAGENTO HEADLESS CATALOG & INVENTORY MANAGEMENT
                </div>
                <h2 className="text-xl font-serif-display font-bold text-stone-900">
                  Danh Mục Sản Phẩm SKU & Đồng Bộ Tồn Kho ({products.length} SKU)
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={syncingWebhook}
                  onClick={() => handleTriggerMagentoWebhook()}
                  className="px-3.5 py-2 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingWebhook ? 'animate-spin' : ''}`} />
                  <span>Đồng Bộ Webhook Magento & Xóa KV Cache</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(true)}
                  className="px-3.5 py-2 text-xs font-semibold bg-amber-900 hover:bg-amber-950 text-white rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm Sản Phẩm SKU Mới</span>
                </button>
              </div>
            </div>

            {/* Search SKU input & Low Stock Quick Filter */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="relative w-full max-w-md">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={skuSearch}
                  onChange={(e) => setSkuSearch(e.target.value)}
                  placeholder="Tìm nhanh theo mã SKU hoặc tên sản phẩm..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setOnlyLowStock((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    onlyLowStock
                      ? 'bg-amber-900 text-white border-amber-900'
                      : 'bg-[#FBF9F5] text-stone-700 border-stone-300 hover:border-stone-500'
                  }`}
                >
                  Chỉ xem SKU sắp hết hàng (≤ 5)
                </button>
              </div>
            </div>

            {/* SKU Inventory Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 font-mono-tabular uppercase text-[11px]">
                    <th className="py-3 px-3">Sản Phẩm & SKU</th>
                    <th className="py-3 px-3">Danh Mục</th>
                    <th className="py-3 px-3">Giá Bán / Giá Gốc</th>
                    <th className="py-3 px-3">Tồn Kho D1</th>
                    <th className="py-3 px-3 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/70">
                  {filteredProducts.map((p) => (
                    <tr key={p.sku} className="hover:bg-stone-50/80">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                            <ResilientImage
                              src={p.image_url}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="font-mono-tabular font-bold text-amber-900">
                              {p.sku}
                            </div>
                            <div className="font-semibold text-stone-900 line-clamp-1 max-w-xs">
                              {p.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-stone-600">{p.category_name}</td>
                      <td className="py-3 px-3 font-mono-tabular">
                        <div className="font-bold text-stone-900">
                          {formatVndCurrency(p.price)}
                        </div>
                        {p.original_price > p.price && (
                          <div className="text-[11px] text-stone-400 line-through">
                            {formatVndCurrency(p.original_price)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {p.stock_qty <= 0 ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono-tabular bg-red-100 text-red-800 font-semibold">
                            Hết hàng (0)
                          </span>
                        ) : p.stock_qty <= 5 ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono-tabular bg-amber-100 text-amber-900 font-semibold">
                            Sắp hết ({p.stock_qty})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono-tabular bg-emerald-100 text-emerald-900 font-semibold">
                            Sẵn hàng ({p.stock_qty})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setEditPrice(p.price);
                              setEditOriginalPrice(p.original_price);
                              setEditStockQty(p.stock_qty);
                              setEditImageUrl(p.image_url);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-stone-300 hover:border-stone-900 text-stone-800 font-medium flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Giá & Kho</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.sku)}
                            aria-label={`Xóa SKU ${p.sku}`}
                            className="p-1.5 text-stone-400 hover:text-red-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Real-time Magento Webhook Sync Logs Table (D1 sync_logs) */}
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-900" />
                <h3 className="text-base font-serif-display font-bold text-stone-900">
                  Nhật Ký Đồng Bộ Webhook Magento & Xóa Cache KV (Bảng sync_logs)
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-stone-500">
                POST /api/webhooks/magento
              </span>
            </div>

            <div className="space-y-2">
              {syncLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg bg-[#FBF9F5] border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-stone-900 text-amber-300 font-mono-tabular text-[11px]">
                      {log.sku}
                    </span>
                    <span className="font-mono-tabular text-stone-500 text-[11px]">
                      [{log.event_type}]
                    </span>
                    <span className="text-stone-800">{log.payload}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px] text-emerald-800">
                    <span>KV Purged</span>
                    <span>·</span>
                    <span className="text-stone-500">{formatEditorialDate(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit SKU Price & Stock Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FBF9F5] border border-stone-300 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div>
                <div className="text-xs font-mono-tabular text-amber-900 font-bold">
                  {editingProduct.sku}
                </div>
                <h3 className="text-base font-serif-display font-bold text-stone-900">
                  Cập Nhật Giá Bán & Tồn Kho Magento
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 text-stone-500 hover:text-stone-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Giá bán ưu đãi (VNĐ)
                </label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Giá niêm yết gốc (VNĐ)
                </label>
                <input
                  type="number"
                  value={editOriginalPrice}
                  onChange={(e) => setEditOriginalPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Số lượng tồn kho thực tế (Đặt bằng 0 để chuyển sang Hết hàng)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editStockQty}
                  onChange={(e) => setEditStockQty(Number(e.target.value))}
                  className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Ảnh sản phẩm từ Cloudflare R2 CDN
                </label>
                <select
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg"
                >
                  {mediaList.map((m) => (
                    <option key={m.id} value={m.file_url}>
                      {m.file_name} ({m.alt_text.slice(0, 35)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-stone-300 rounded-lg text-stone-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-stone-900 hover:bg-amber-900 text-white font-semibold rounded-lg"
                >
                  Lưu & Đồng Bộ Webhook KV
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Magento SKU Modal */}
      {isNewModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FBF9F5] border border-stone-300 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-900" />
                <h3 className="text-base font-serif-display font-bold text-stone-900">
                  Thêm Sản Phẩm Mới Vào Magento Catalog
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1 text-stone-500 hover:text-stone-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">
                    Mã SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value.toUpperCase())}
                    placeholder="AUR-ARC-012"
                    className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">
                    Danh mục Magento
                  </label>
                  <select
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg"
                  >
                    <option value="living">Kiến Trúc & Nội Thất</option>
                    <option value="horology">Đồng Hồ & Chế Tác</option>
                    <option value="audio">Âm Thanh Hi-Res</option>
                    <option value="coffee">Văn Hóa Cà Phê</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Tên sản phẩm chế tác *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nhập tên sản phẩm..."
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">
                    Giá bán (VNĐ)
                  </label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">
                    Giá gốc (VNĐ)
                  </label>
                  <input
                    type="number"
                    value={newOriginalPrice}
                    onChange={(e) => setNewOriginalPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-800 mb-1">
                    Tồn kho
                  </label>
                  <input
                    type="number"
                    value={newStockQty}
                    onChange={(e) => setNewStockQty(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono-tabular bg-white border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Chọn ảnh sản phẩm từ Thư viện Cloudflare R2
                </label>
                <select
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg"
                >
                  {mediaList.map((m) => (
                    <option key={m.id} value={m.file_url}>
                      {m.file_name} — {m.alt_text.slice(0, 40)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-800 mb-1">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={newShortDesc}
                  onChange={(e) => setNewShortDesc(e.target.value)}
                  placeholder="Mô tả vật liệu, xuất xứ và thông số nổi bật..."
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 rounded-lg text-stone-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-900 hover:bg-amber-950 text-white font-semibold rounded-lg"
                >
                  Tạo Sản Phẩm SKU
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
