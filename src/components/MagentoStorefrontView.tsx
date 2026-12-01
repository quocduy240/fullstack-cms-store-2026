import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  Eye,
  Tag,
  X,
  ArrowUpRight,
  Layers,
  ShieldCheck,
  Heart,
  BookOpen,
} from 'lucide-react';
import {
  MagentoCategory,
  MagentoProduct,
  MagentoCoupon,
} from '../types';
import {
  calculateDiscountPercent,
  filterAndSortMagentoProducts,
} from '../utils/wpHelpers';
import {
  AppLanguage,
  UI_TEXT,
  formatBilingualCurrency,
} from '../i18n/bilingual';
import { ResilientImage } from './ResilientImage';

interface MagentoStorefrontViewProps {
  products: MagentoProduct[];
  categories: MagentoCategory[];
  coupons: MagentoCoupon[];
  catalogSource: string;
  lang?: AppLanguage;
  onAddToCart: (product: MagentoProduct, qty?: number) => void;
  onOpenOrderTracking: () => void;
  onOpenJournal: () => void;
  onOpenZpdGuide?: () => void;
}

export const MagentoStorefrontView: React.FC<MagentoStorefrontViewProps> = ({
  products,
  categories,
  coupons,
  catalogSource,
  lang = 'vi',
  onAddToCart,
  onOpenOrderTracking,
  onOpenJournal,
  onOpenZpdGuide,
}) => {
  const t = UI_TEXT[lang];
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [rawSearch, setRawSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [quickViewProduct, setQuickViewProduct] = useState<MagentoProduct | null>(null);
  const [addedSkuToast, setAddedSkuToast] = useState<string | null>(null);
  const [wishlistSkus, setWishlistSkus] = useState<string[]>(['AUR-HOR-001']);
  const [onlyWishlist, setOnlyWishlist] = useState<boolean>(false);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);

  const toggleWishlist = (sku: string) => {
    setWishlistSkus((prev) =>
      prev.includes(sku) ? prev.filter((item) => item !== sku) : [...prev, sku]
    );
  };

  // 300ms Debounce for Live Search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(rawSearch);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [rawSearch]);

  const baseDisplayedProducts = filterAndSortMagentoProducts(products, {
    search: debouncedSearch,
    categoryId: selectedCategory,
    sort: sortBy,
  });

  const displayedProducts = baseDisplayedProducts.filter((p) => {
    if (onlyWishlist && !wishlistSkus.includes(p.sku)) return false;
    if (onlyInStock && (p.stock_status === 'OUT_OF_STOCK' || p.stock_qty <= 0)) return false;
    return true;
  });

  const handleQuickAdd = (product: MagentoProduct) => {
    if (product.stock_status === 'OUT_OF_STOCK' || product.stock_qty <= 0) return;
    onAddToCart(product, 1);
    setAddedSkuToast(product.sku);
    window.setTimeout(() => {
      setAddedSkuToast((prev) => (prev === product.sku ? null : prev));
    }, 1800);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-10">
      {/* Editorial Flagship Storefront Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-900 text-stone-100">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-amber-300">
                <span>{t.heroBadge}</span>
                <span>·</span>
                <span>KV ({catalogSource})</span>
                <span>·</span>
                <span>LOCALE: {lang.toUpperCase()}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-serif-display font-semibold tracking-tight leading-[1.15] text-white">
                {t.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-stone-300 max-w-2xl leading-relaxed">
                {t.heroSubtitle}
              </p>
            </div>

            {/* Active Promo Coupons Strip */}
            <div className="pt-2 space-y-3">
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.activeCouponsLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className="px-3 py-1.5 rounded-lg bg-stone-800/90 border border-stone-700 text-xs flex items-center gap-2"
                  >
                    <span className="font-mono-tabular font-semibold text-amber-300">
                      {c.code}
                    </span>
                    <span className="text-stone-300">
                      {lang === 'en' ? `Save ${c.discount_percent}%` : `Giảm ${c.discount_percent}%`}
                    </span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={onOpenOrderTracking}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-800/40 hover:bg-amber-800/60 border border-amber-600/40 text-xs font-medium text-amber-200 transition-colors flex items-center gap-1"
                >
                  <span>{t.trackD1OrderBtn}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                {onOpenZpdGuide && (
                  <button
                    type="button"
                    onClick={onOpenZpdGuide}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-900/50 hover:bg-emerald-800/70 border border-emerald-500/40 text-xs font-medium text-emerald-200 transition-colors flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t.navZpdGuide}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[360px] bg-stone-800">
            <ResilientImage
              src="/src/assets/images/hero_flagship_interior_1796113302047.jpg"
              alt="Aurelia Atelier Flagship Showroom"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-transparent flex items-end p-6">
              <div className="flex items-center justify-between w-full text-xs text-stone-200">
                <div>
                  <div className="font-semibold text-white">{t.showroomLabel}</div>
                  <div className="text-stone-300">{t.showroomSub}</div>
                </div>
                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white font-medium transition-colors"
                >
                  {t.readJournalBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mega-Menu Category Filter + 300ms Live Search + Sort Toolbar */}
      <section className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Bộ lọc danh mục Magento"
            className="flex flex-wrap items-center gap-2"
          >
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const count =
                cat.id === 'all'
                  ? products.length
                  : products.filter((p) => p.category_id === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-stone-900 text-white font-semibold'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span
                    className={`font-mono-tabular text-[11px] px-1.5 py-0.2 rounded ${
                      isSelected ? 'bg-stone-700 text-amber-300' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Search (300ms debounce) & Sort Select */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5" />
              <input
                type="search"
                value={rawSearch}
                onChange={(e) => setRawSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full pl-9 pr-8 py-2 text-xs bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
              />
              {rawSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setRawSearch('');
                    setDebouncedSearch('');
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-stone-500 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc')
                }
                aria-label="Sắp xếp sản phẩm"
                className="px-3 py-2 text-xs font-medium bg-[#FBF9F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 text-stone-800"
              >
                <option value="newest">{t.sortNewest}</option>
                <option value="price_asc">{t.sortPriceAsc}</option>
                <option value="price_desc">{t.sortPriceDesc}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Active Filter Summary + Quick Stock & Wishlist Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500 pt-2 border-t border-stone-100">
          <div>
            {t.showingCount}{' '}
            <strong className="font-mono-tabular text-stone-900">{displayedProducts.length}</strong> /{' '}
            <span className="font-mono-tabular">{products.length}</span> {t.productsLabel}
            {debouncedSearch && (
              <span>
                {' '}
                — <strong className="text-stone-900">"{debouncedSearch}"</strong>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyInStock((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1 ${
                onlyInStock
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-[#FBF9F5] text-stone-700 border-stone-300 hover:border-stone-500'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.filterInStockOnly}</span>
            </button>
            <button
              type="button"
              onClick={() => setOnlyWishlist((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1 ${
                onlyWishlist
                  ? 'bg-amber-900 text-white border-amber-900'
                  : 'bg-[#FBF9F5] text-stone-700 border-stone-300 hover:border-stone-500'
              }`}
            >
              <Heart className="w-3 h-3" />
              <span>
                {t.filterSavedWishlist} ({wishlistSkus.length})
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Product Grid (3 Columns Desktop, Max 4 Data Points per Card) */}
      {displayedProducts.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-medium text-stone-800">
            {lang === 'en'
              ? 'No products match the active filter criteria.'
              : 'Không tìm thấy sản phẩm khớp với bộ lọc hiện tại.'}
          </p>
          <p className="text-xs text-stone-500">
            {lang === 'en'
              ? 'Try searching by SKU (e.g., AUR-HOR-001, AUR-COF-003) or reset to All Curated Collections.'
              : 'Hãy thử tìm theo mã SKU (ví dụ: AUR-HOR-001, AUR-COF-003) hoặc chuyển về Tất Cả Tuyển Tập.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setRawSearch('');
              setDebouncedSearch('');
              setOnlyInStock(false);
              setOnlyWishlist(false);
            }}
            className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white rounded-lg hover:bg-stone-800"
          >
            {lang === 'en' ? 'View All Products' : 'Xem toàn bộ sản phẩm'}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedProducts.map((product) => {
            const discountPercent = calculateDiscountPercent(
              product.price,
              product.original_price
            );
            const isOutOfStock =
              product.stock_status === 'OUT_OF_STOCK' || product.stock_qty <= 0;
            const isJustAdded = addedSkuToast === product.sku;

            return (
              <article
                key={product.sku}
                className="group bg-white border border-stone-200/90 hover:border-stone-400 rounded-xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs"
              >
                <div>
                  {/* 1. Product Image Container (4:3 Uniform Aspect Ratio + Discount & Stock Status) */}
                  <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                    <ResilientImage
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500 cursor-pointer"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      {discountPercent > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-mono-tabular font-semibold bg-amber-900 text-white rounded">
                          -{discountPercent}%
                        </span>
                      )}
                      {product.is_new && (
                        <span className="px-2 py-0.5 text-[11px] font-mono-tabular font-medium bg-stone-900/90 text-amber-200 rounded">
                          NEW
                        </span>
                      )}
                    </div>

                    <div className="absolute top-3 right-3">
                      {isOutOfStock ? (
                        <span className="px-2.5 py-1 text-[11px] font-mono-tabular font-medium bg-red-950/90 text-red-200 rounded flex items-center gap-1">
                          <XCircle className="w-3 h-3" />
                          <span>{t.outOfStock}</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 text-[11px] font-mono-tabular font-medium bg-white/95 text-emerald-900 border border-stone-200 rounded flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                          <span>
                            {t.inStockPrefix} {product.stock_qty}
                          </span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.sku)}
                      aria-label={`Lưu yêu thích ${product.name}`}
                      className={`absolute bottom-3 left-3 p-1.5 rounded-lg border transition-colors shadow-xs ${
                        wishlistSkus.includes(product.sku)
                          ? 'bg-amber-900 text-white border-amber-900'
                          : 'bg-white/95 text-stone-700 hover:text-amber-900 border-stone-200'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(product)}
                      aria-label={`Xem thông số kỹ thuật ${product.name}`}
                      className="absolute bottom-3 right-3 px-2.5 py-1.5 text-xs font-medium bg-white/95 hover:bg-stone-900 text-stone-900 hover:text-white rounded-lg border border-stone-200 transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t.specsBtn}</span>
                    </button>
                  </div>

                  {/* 2. SKU & Category Meta + 3. Product Title & Short Description */}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-stone-500 font-mono-tabular">
                      <span className="text-amber-900 font-semibold">{product.sku}</span>
                      <span>{product.category_name}</span>
                    </div>

                    <h2
                      onClick={() => setQuickViewProduct(product)}
                      className="text-base font-serif-display font-semibold text-stone-900 group-hover:text-amber-900 transition-colors line-clamp-2 cursor-pointer"
                    >
                      {product.name}
                    </h2>

                    <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                      {product.short_description}
                    </p>
                  </div>
                </div>

                {/* 4. Price & Add-to-Cart Action Footer */}
                <div className="px-5 pb-5 pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-mono-tabular font-bold text-stone-900">
                      {formatBilingualCurrency(product.price, lang)}
                    </div>
                    {product.original_price > product.price && (
                      <div className="text-xs font-mono-tabular text-stone-400 line-through">
                        {formatBilingualCurrency(product.original_price, lang)}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => handleQuickAdd(product)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isOutOfStock
                        ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                        : isJustAdded
                        ? 'bg-emerald-800 text-white'
                        : 'bg-stone-900 hover:bg-amber-900 text-white'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>
                      {isOutOfStock
                        ? t.outOfStockBtn
                        : isJustAdded
                        ? t.addedToCartBtn
                        : t.addToCartBtn}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Product Technical Specifications Quick-View Modal */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickview-title"
        >
          <div className="bg-[#FBF9F5] border border-stone-300 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-stone-100 relative min-h-[260px]">
                <ResilientImage
                  src={quickViewProduct.image_url}
                  alt={quickViewProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-tabular font-semibold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded">
                      SKU: {quickViewProduct.sku}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuickViewProduct(null)}
                      aria-label="Đóng chi tiết sản phẩm"
                      className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div>
                    <div className="text-xs text-stone-500 mb-1">
                      {quickViewProduct.category_name}
                    </div>
                    <h3
                      id="quickview-title"
                      className="text-xl font-serif-display font-bold text-stone-900 leading-snug"
                    >
                      {quickViewProduct.name}
                    </h3>
                  </div>

                  <div className="flex items-baseline gap-3">
                    <span className="text-2xl font-mono-tabular font-bold text-stone-900">
                      {formatBilingualCurrency(quickViewProduct.price, lang)}
                    </span>
                    {quickViewProduct.original_price > quickViewProduct.price && (
                      <span className="text-sm font-mono-tabular text-stone-400 line-through">
                        {formatBilingualCurrency(quickViewProduct.original_price, lang)}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed">
                    {quickViewProduct.short_description}
                  </p>

                  {/* Technical Specs Table */}
                  <div className="border-t border-stone-200 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-amber-900" />
                      <span>
                        {lang === 'en'
                          ? 'Technical Craftsmanship Specifications'
                          : 'Thông Số Chế Tác Kỹ Thuật'}
                      </span>
                    </div>
                    <dl className="grid grid-cols-1 gap-1.5 text-xs">
                      {Object.entries(quickViewProduct.specs || {}).map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-center justify-between py-1 border-b border-stone-200/60"
                        >
                          <dt className="text-stone-500">{k}</dt>
                          <dd className="font-medium text-stone-900 text-right">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-4">
                  <div className="text-xs text-stone-600 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {quickViewProduct.stock_qty > 0
                        ? lang === 'en'
                          ? `In stock at warehouse (${quickViewProduct.stock_qty} units)`
                          : `Sẵn hàng tại kho (${quickViewProduct.stock_qty} sản phẩm)`
                        : t.outOfStockBtn}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={quickViewProduct.stock_qty <= 0}
                    onClick={() => {
                      onAddToCart(quickViewProduct, 1);
                      setQuickViewProduct(null);
                    }}
                    className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-stone-900 hover:bg-amber-900 disabled:bg-stone-300 text-white transition-colors flex items-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t.addToCartBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
