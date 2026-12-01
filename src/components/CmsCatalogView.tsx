import React, { useState } from 'react';
import { Plus, Edit3, Trash2, UploadCloud, Lock, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ProductItem } from '../types';
import { formatVND } from '../utils/accounting';
import { ResilientImage } from './ResilientImage';

interface CmsCatalogViewProps {
  items: ProductItem[];
  dataSource: string;
  adminToken: string | null;
  onRequestAuth: () => void;
  onRefreshItems: () => Promise<void>;
}

export const CmsCatalogView: React.FC<CmsCatalogViewProps> = ({
  items,
  dataSource,
  adminToken,
  onRequestAuth,
  onRefreshItems,
}) => {
  const [editingItem, setEditingItem] = useState<ProductItem | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Nội Thất & Kiến Trúc');
  const [price, setPrice] = useState('15000000');
  const [costPrice, setCostPrice] = useState('9000000');
  const [stock, setStock] = useState('12');
  const [specs, setSpecs] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('/src/assets/images/product_desk_lamp_1796113306639.jpg');
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>('active');

  const [uploadingR2, setUploadingR2] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const openCreateForm = () => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    setEditingItem(null);
    setTitle('');
    setSku(`AUR-CMS-${Math.floor(100 + Math.random() * 900)}`);
    setCategory('Nội Thất & Kiến Trúc');
    setPrice('18500000');
    setCostPrice('10500000');
    setStock('15');
    setSpecs('Chế tác thủ công · Bảo hành 36 tháng');
    setDescription('');
    setImageUrl('/src/assets/images/product_desk_lamp_1796113306639.jpg');
    setStatus('active');
    setIsFormOpen(true);
  };

  const openEditForm = (item: ProductItem) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    setEditingItem(item);
    setTitle(item.title);
    setSku(item.sku);
    setCategory(item.category);
    setPrice(String(item.price));
    setCostPrice(String(item.cost_price));
    setStock(String(item.stock));
    setSpecs(item.specs || '');
    setDescription(item.description || '');
    setImageUrl(item.image_url || '');
    setStatus(item.status || 'active');
    setIsFormOpen(true);
  };

  const handleR2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!adminToken) {
      onRequestAuth();
      return;
    }

    setUploadingR2(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setImageUrl(data.url);
        setFeedback({
          type: 'success',
          message: `Đã tải ảnh lên Cloudflare R2 thành công: ${data.key}`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'Lỗi khi tải file lên R2 Bucket.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Không thể kết nối tới endpoint POST /api/upload.',
      });
    } finally {
      setUploadingR2(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) {
      onRequestAuth();
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập tên sản phẩm.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      title: title.trim(),
      sku: sku.trim(),
      category,
      price: Number(price) || 0,
      cost_price: Number(costPrice) || 0,
      stock: Number(stock) || 0,
      specs: specs.trim(),
      description: description.trim(),
      image_url: imageUrl.trim(),
      status,
    };

    try {
      const endpoint = editingItem ? `/api/items?id=${editingItem.id}` : '/api/items';
      const method = editingItem ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: editingItem
            ? `Đã cập nhật sản phẩm #${editingItem.id} trên D1 & xóa cache KV.`
            : 'Đã thêm sản phẩm mới vào D1 Database & xóa cache KV.',
        });
        setIsFormOpen(false);
        await onRefreshItems();
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'Không thể lưu sản phẩm.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Lỗi kết nối tới Cloudflare Worker API (/api/items).',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: ProductItem) => {
    if (!adminToken) {
      onRequestAuth();
      return;
    }

    try {
      const res = await fetch(`/api/items?id=${item.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: `Đã xóa sản phẩm "${item.title}" khỏi D1 Database và làm mới KV Cache.`,
        });
        await onRefreshItems();
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'Không thể xóa sản phẩm.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Lỗi kết nối khi xóa sản phẩm.',
      });
    }
  };

  const totalInventoryCost = items.reduce((s, i) => s + i.cost_price * Math.max(0, i.stock), 0);
  const totalRetailValue = items.reduce((s, i) => s + i.price * Math.max(0, i.stock), 0);

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Header & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <div className="text-xs font-medium text-amber-900">
            Cloudflare D1 (items) · KV Cache ({dataSource}) · R2 Storage (fullstack-cms-store-2026-r2)
          </div>
          <h1 className="text-2xl md:text-3xl font-serif-display font-semibold text-zinc-900 mt-1">
            Quản Trị CMS Sản Phẩm & Tồn Kho
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRefreshItems}
            className="px-3.5 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Đồng bộ D1/KV</span>
          </button>

          {adminToken ? (
            <button
              type="button"
              onClick={openCreateForm}
              className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Sản Phẩm Mới</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestAuth}
              className="px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-700/30 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Mở Khóa Quyền Thêm / Sửa / Xóa & R2</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-zinc-200 rounded-xl">
          <div className="text-xs text-zinc-500">Tổng Mã Sản Phẩm (SKU)</div>
          <div className="text-2xl font-mono-tabular font-semibold text-zinc-900 mt-1">
            {items.length} mã
          </div>
          <div className="text-xs text-zinc-500 mt-1">Nguồn phản hồi: {dataSource}</div>
        </div>
        <div className="p-5 bg-white border border-zinc-200 rounded-xl">
          <div className="text-xs text-zinc-500">Tổng Đơn Vị Tồn Kho</div>
          <div className="text-2xl font-mono-tabular font-semibold text-zinc-900 mt-1">
            {items.reduce((s, i) => s + Math.max(0, i.stock), 0)} sản phẩm
          </div>
          <div className="text-xs text-zinc-500 mt-1">Trừ tồn tự động khi có đơn hàng</div>
        </div>
        <div className="p-5 bg-white border border-zinc-200 rounded-xl">
          <div className="text-xs text-zinc-500">Giá Trị Kho Theo Giá Vốn (COGS)</div>
          <div className="text-2xl font-mono-tabular font-semibold text-zinc-900 mt-1">
            {formatVND(totalInventoryCost)}
          </div>
          <div className="text-xs text-zinc-500 mt-1">Tài sản ngắn hạn trên Bảng CĐKT</div>
        </div>
        <div className="p-5 bg-white border border-zinc-200 rounded-xl">
          <div className="text-xs text-zinc-500">Giá Trị Kho Theo Giá Niêm Yết</div>
          <div className="text-2xl font-mono-tabular font-semibold text-amber-900 mt-1">
            {formatVND(totalRetailValue)}
          </div>
          <div className="text-xs text-zinc-500 mt-1">
            Lợi nhuận gộp kỳ vọng: {formatVND(totalRetailValue - totalInventoryCost)}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-semibold underline">
            Đóng
          </button>
        </div>
      )}

      {/* Create / Edit Modal Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveItem}
          className="p-6 bg-white border border-zinc-300 rounded-xl space-y-5 shadow-md"
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
            <h2 className="text-base font-semibold text-zinc-900">
              {editingItem ? `Chỉnh Sửa Sản Phẩm #${editingItem.id}` : 'Thêm Sản Phẩm Mới Vào Cloudflare D1'}
            </h2>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Đóng biểu mẫu
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cms-title" className="block text-xs font-medium text-zinc-700 mb-1">
                Tên sản phẩm *
              </label>
              <input
                id="cms-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đồng Hồ Cơ Titanium"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="cms-sku" className="block text-xs font-medium text-zinc-700 mb-1">
                Mã SKU *
              </label>
              <input
                id="cms-sku"
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="cms-category" className="block text-xs font-medium text-zinc-700 mb-1">
                Danh mục
              </label>
              <select
                id="cms-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              >
                <option value="Nội Thất & Kiến Trúc">Nội Thất & Kiến Trúc</option>
                <option value="Đồng Hồ & Phụ Kiện">Đồng Hồ & Phụ Kiện</option>
                <option value="Âm Thanh & Công Nghệ">Âm Thanh & Công Nghệ</option>
                <option value="Không Gian Sống">Không Gian Sống</option>
              </select>
            </div>

            <div>
              <label htmlFor="cms-price" className="block text-xs font-medium text-zinc-700 mb-1">
                Giá bán niêm yết (VND) *
              </label>
              <input
                id="cms-price"
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="cms-cost" className="block text-xs font-medium text-zinc-700 mb-1">
                Giá vốn COGS (VND) *
              </label>
              <input
                id="cms-cost"
                type="number"
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="cms-stock" className="block text-xs font-medium text-zinc-700 mb-1">
                Số lượng tồn kho *
              </label>
              <input
                id="cms-stock"
                type="number"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cms-specs" className="block text-xs font-medium text-zinc-700 mb-1">
                Thông số chất liệu / Kỹ thuật
              </label>
              <input
                id="cms-specs"
                type="text"
                value={specs}
                onChange={(e) => setSpecs(e.target.value)}
                placeholder="VD: Titanium Grade 5 · Sapphire nguyên khối"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="cms-image" className="block text-xs font-medium text-zinc-700 mb-1">
                Đường dẫn ảnh hoặc Tải file trực tiếp lên Cloudflare R2 (/api/upload)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="cms-image"
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono-tabular"
                />
                <label className="px-3 py-2 text-xs font-semibold text-zinc-800 bg-[#F3EFEA] hover:bg-zinc-200 border border-zinc-300 rounded-lg cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <UploadCloud className="w-4 h-4 text-amber-800" />
                  <span>{uploadingR2 ? 'Đang tải...' : 'Upload R2'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleR2Upload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="cms-desc" className="block text-xs font-medium text-zinc-700 mb-1">
              Mô tả chi tiết sản phẩm
            </label>
            <textarea
              id="cms-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-lg"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg"
            >
              {saving ? 'Đang lưu vào D1...' : editingItem ? 'Lưu Cập Nhật' : 'Tạo Sản Phẩm'}
            </button>
          </div>
        </form>
      )}

      {/* High-Density Data Table */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3.5 px-4">Sản Phẩm</th>
                <th className="py-3.5 px-4">Mã SKU · Danh Mục</th>
                <th className="py-3.5 px-4 text-right">Giá Bán</th>
                <th className="py-3.5 px-4 text-right">Giá Vốn (COGS)</th>
                <th className="py-3.5 px-4 text-right">Lãi Gộp / ĐV</th>
                <th className="py-3.5 px-4 text-right">Tồn Kho</th>
                <th className="py-3.5 px-4 text-right">Thao Tác (Admin)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {items.map((item) => {
                const unitMargin = item.price - item.cost_price;
                const marginPct = item.price > 0 ? Math.round((unitMargin / item.price) * 100) : 0;
                return (
                  <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F3EFEA] shrink-0 border border-zinc-200">
                          <ResilientImage
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 max-w-xs">
                          <div className="font-semibold text-zinc-900 truncate">{item.title}</div>
                          <div className="text-zinc-500 truncate">{item.specs || item.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono-tabular font-medium text-zinc-900">{item.sku}</div>
                      <div className="text-zinc-500">{item.category}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-zinc-900">
                      {formatVND(item.price)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-zinc-600">
                      {formatVND(item.cost_price)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700">
                      +{formatVND(unitMargin)} ({marginPct}%)
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-zinc-900">
                      {item.stock}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {adminToken ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            aria-label={`Sửa ${item.title}`}
                            className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-md inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            aria-label={`Xóa ${item.title}`}
                            className="px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequestAuth}
                          className="text-xs text-amber-900 hover:underline inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Yêu cầu Token</span>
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
    </div>
  );
};
