import React, { useState } from 'react';
import { ShoppingBag, Plus, Search, ArrowRight, Check, X } from 'lucide-react';
import { ProductItem, CartItem } from '../types';
import { formatVND } from '../utils/accounting';
import { HERO_BANNER_IMAGE } from '../data/seedData';
import { ResilientImage } from './ResilientImage';

interface StorefrontViewProps {
  items: ProductItem[];
  dataSource: string;
  cart: CartItem[];
  onAddToCart: (item: ProductItem, qty?: number) => void;
  onOpenCartDrawer: () => void;
  onNavigateTab: (tab: 'store' | 'cms' | 'orders' | 'accounting') => void;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  items,
  dataSource,
  cart,
  onAddToCart,
  onOpenCartDrawer,
  onNavigateTab,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất Cả');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [justAddedId, setJustAddedId] = useState<number | null>(null);

  const activeItems = items.filter((i) => i.status === 'active');
  const categories = ['Tất Cả', ...Array.from(new Set(activeItems.map((i) => i.category)))];

  const filteredItems = activeItems.filter((item) => {
    const matchesCategory = selectedCategory === 'Tất Cả' || item.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  const totalCartUnits = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleQuickAdd = (product: ProductItem) => {
    onAddToCart(product, 1);
    setJustAddedId(product.id);
    setTimeout(() => {
      setJustAddedId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  return (
    <div className="space-y-16 pb-20">
      {/* Section 1: Storefront Split Hero */}
      <section className="max-w-[1360px] mx-auto px-6 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#F3EFEA] border border-zinc-200/80 rounded-2xl overflow-hidden">
          <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="text-xs font-medium text-zinc-600 tracking-wide">
                Bộ Sưu Tập Kiến Trúc & Phong Cách Sống 2026 · D1 & R2 Edge Commerce
              </div>
              <h1
                className="font-serif-display text-zinc-900 font-semibold tracking-tight leading-[1.12]"
                style={{ fontSize: 'clamp(2.15rem, 3.5vw, 3.35rem)', textWrap: 'balance' }}
              >
                Chế Tác Tinh Xảo Cho Không Gian Làm Việc Đương Đại
              </h1>
              <p className="text-zinc-600 text-base leading-relaxed max-w-[60ch]">
                Mỗi thiết kế từ Aurelia Atelier được hoàn thiện từ vật liệu nguyên bản: đá Travertine tự nhiên, gỗ óc chó Bắc Mỹ và hợp kim Titanium cấp độ 5. Tích hợp trực tiếp với hệ thống quản trị tồn kho, đơn hàng và kế toán thời gian thực.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#featured-collection"
                  className="px-6 py-3 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Khám Phá Bộ Sưu Tập</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={onOpenCartDrawer}
                  className="px-5 py-3 text-sm font-semibold text-zinc-900 bg-white hover:bg-zinc-100 border border-zinc-300 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 text-amber-800" />
                  <span>Giỏ Hàng ({totalCartUnits})</span>
                </button>
              </div>

              <div className="pt-6 border-t border-zinc-300/70 grid grid-cols-3 gap-6 text-xs text-zinc-600">
                <div>
                  <div className="font-mono-tabular text-base font-semibold text-zinc-900">Miễn Phí</div>
                  <div>Giao hàng đơn từ 10.000.000 ₫</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-base font-semibold text-zinc-900">VAT 8%</div>
                  <div>Xuất hóa đơn tự động lên Sổ Cái</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-base font-semibold text-zinc-900">{dataSource}</div>
                  <div>Đồng bộ Cloudflare Edge</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[480px] bg-zinc-200">
            <ResilientImage
              src={HERO_BANNER_IMAGE}
              alt="Không gian trưng bày Aurelia Flagship"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-8">
              <div className="text-white max-w-md space-y-1">
                <div className="text-xs text-zinc-300">Tác phẩm tiêu điểm · AUR-FUR-06</div>
                <div className="text-lg font-serif-display font-medium">
                  Bàn Làm Việc Travertine & Gỗ Sồi Châu Âu — Chế tác giới hạn
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Product Catalog Grid */}
      <section id="featured-collection" className="max-w-[1360px] mx-auto px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-zinc-200">
          <div className="space-y-2">
            <div className="text-xs font-medium text-amber-900">01. Danh Mục Trưng Bày Chính Thức</div>
            <h2 className="text-2xl md:text-3xl font-serif-display font-semibold text-zinc-900">
              Sản Phẩm Tuyển Chọn
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Interactive Category Segmented Filter */}
            <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg overflow-x-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên hoặc mã SKU..."
                aria-label="Tìm kiếm sản phẩm"
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
              />
            </div>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="py-16 text-center bg-white border border-zinc-200 rounded-xl space-y-3">
            <p className="text-base font-medium text-zinc-800">Không tìm thấy sản phẩm phù hợp</p>
            <p className="text-xs text-zinc-500">
              Thử thay đổi từ khóa tìm kiếm hoặc chuyển sang danh mục khác, hoặc thêm sản phẩm mới trong CMS.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Tất Cả');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 rounded-lg"
            >
              Xem tất cả sản phẩm
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map((product) => {
              const isAdded = justAddedId === product.id;
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-zinc-200/90 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div>
                    {/* Product Image takes ~70% height ratio with 4:3 aspect */}
                    <div
                      onClick={() => setSelectedProduct(product)}
                      className="aspect-4/3 w-full bg-[#F3EFEA] overflow-hidden cursor-pointer relative"
                    >
                      <ResilientImage
                        src={product.image_url}
                        alt={product.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    </div>

                    {/* Clean Unboxed Metadata */}
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {product.stock > 0 ? `Sẵn có ${product.stock}` : 'Hết hàng'}
                        </span>
                      </div>

                      <h3
                        onClick={() => setSelectedProduct(product)}
                        className="text-base font-semibold text-zinc-900 group-hover:text-amber-900 transition-colors cursor-pointer line-clamp-1"
                      >
                        {product.title}
                      </h3>

                      <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>

                      {product.specs && (
                        <div className="text-xs text-zinc-500 pt-1">{product.specs}</div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 border-t border-zinc-100 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-zinc-400">Giá niêm yết</div>
                      <div className="text-[15px] font-semibold text-zinc-900 font-mono-tabular">
                        {formatVND(product.price)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="px-3 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Chi tiết
                      </button>
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => handleQuickAdd(product)}
                        aria-label={`Chọn mua ${product.title}`}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          isAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-900 hover:bg-zinc-800 text-white disabled:opacity-40'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Đã thêm</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Chọn mua</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Architectural Craftsmanship & ERP Integration Story */}
      <section className="max-w-[1360px] mx-auto px-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-8 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="text-xs font-medium text-amber-900">
              02. Kiến Trúc Vận Hành Hợp Nhất (Unified Commerce & Accounting)
            </div>
            <h2 className="text-2xl font-serif-display font-semibold text-zinc-900">
              Liên Kết Trực Tiếp Từ Cửa Hàng Đến Sổ Cái Kế Toán D1
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed max-w-[68ch]">
              Khác với các cửa hàng trực tuyến rời rạc, mỗi giao dịch đặt hàng trên Aurelia tự động cập nhật tồn kho sản phẩm, tính thuế GTGT (VAT 8%), ghi nhận giá vốn hàng bán (COGS) và lập chứng từ Phiếu Thu / Phiếu Chi trên cơ sở dữ liệu phân tán Cloudflare D1.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('cms')}
              className="px-4 py-2.5 text-xs font-semibold text-zinc-900 bg-[#F3EFEA] hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Mở CMS Sản Phẩm & R2
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="px-4 py-2.5 text-xs font-semibold text-zinc-900 bg-[#F3EFEA] hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Kiểm Tra Đơn Hàng
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('accounting')}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Xem Báo Cáo Kế Toán
            </button>
          </div>
        </div>
      </section>

      {/* Product Detail Contiguous Purchase Modal (PDP) */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-[#FAF8F5] border border-zinc-300 rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 bg-[#F3EFEA] aspect-4/3 md:aspect-auto">
              <ResilientImage
                src={selectedProduct.image_url}
                alt={selectedProduct.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-6 p-6 md:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-zinc-500">
                    {selectedProduct.category} · <span className="font-mono-tabular">{selectedProduct.sku}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    aria-label="Đóng chi tiết sản phẩm"
                    className="p-1 text-zinc-500 hover:text-zinc-900 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h3 className="text-xl font-serif-display font-semibold text-zinc-900">
                  {selectedProduct.title}
                </h3>

                <div className="text-xl font-mono-tabular font-semibold text-amber-900">
                  {formatVND(selectedProduct.price)}
                </div>

                <p className="text-sm text-zinc-600 leading-relaxed">{selectedProduct.description}</p>

                <div className="pt-3 border-t border-zinc-200 space-y-1.5 text-xs text-zinc-600">
                  <div>Thông số: {selectedProduct.specs || 'Tiêu chuẩn Flagship Aurelia'}</div>
                  <div className="font-mono-tabular">
                    Tồn kho khả dụng: {selectedProduct.stock} sản phẩm
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(selectedProduct, 1);
                    setSelectedProduct(null);
                    onOpenCartDrawer();
                  }}
                  className="w-full py-3 px-5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Thêm Vào Giỏ & Thanh Toán Ngay
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
