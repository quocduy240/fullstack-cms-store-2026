import { useEffect, useState, useCallback, useMemo } from 'react';
import { ShoppingBag, Globe, BookOpen } from 'lucide-react';
import {
  WPPost,
  WPTerm,
  WPComment,
  WPMediaItem,
  WPSiteOptions,
  WPNavMenuItem,
  MagentoProduct,
  MagentoCategory,
  MagentoCoupon,
  MagentoOrder,
  MagentoSyncLog,
  MagentoCartItem,
} from './types';
import {
  INITIAL_POSTS,
  INITIAL_TERMS,
  INITIAL_COMMENTS,
  INITIAL_MEDIA,
  INITIAL_SITE_OPTIONS,
  INITIAL_MAGENTO_PRODUCTS,
  INITIAL_MAGENTO_CATEGORIES,
  INITIAL_MAGENTO_COUPONS,
  INITIAL_MAGENTO_ORDERS,
  INITIAL_SYNC_LOGS,
} from './data/seedData';
import {
  AppLanguage,
  UI_TEXT,
  localizeProduct,
  localizeCategory,
  localizePost,
  localizeTerm,
} from './i18n/bilingual';
import { PublicPortalView } from './components/PublicPortalView';
import { SingleArticleView } from './components/SingleArticleView';
import { WPAdminDashboardView } from './components/WPAdminDashboardView';
import { AdminAuthModal } from './components/AdminAuthModal';
import { MagentoStorefrontView } from './components/MagentoStorefrontView';
import { MagentoCartDrawer } from './components/MagentoCartDrawer';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ZpdBilingualGuideView } from './components/ZpdBilingualGuideView';

type ViewMode =
  | 'storefront'
  | 'order-tracking'
  | 'portal'
  | 'single'
  | 'zpd-guide'
  | 'wp-admin';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('storefront');
  const [lang, setLang] = useState<AppLanguage>('vi');
  const t = UI_TEXT[lang];

  const [posts, setPosts] = useState<WPPost[]>(INITIAL_POSTS);
  const [dataSource, setDataSource] = useState<string>('D1_DATABASE');
  const [categories, setCategories] = useState<WPTerm[]>(
    INITIAL_TERMS.filter((term) => term.taxonomy === 'category')
  );
  const [tags, setTags] = useState<WPTerm[]>(
    INITIAL_TERMS.filter((term) => term.taxonomy === 'tag')
  );
  const [comments, setComments] = useState<WPComment[]>(INITIAL_COMMENTS);
  const [mediaList, setMediaList] = useState<WPMediaItem[]>(INITIAL_MEDIA);
  const [siteOptions, setSiteOptions] = useState<WPSiteOptions>(INITIAL_SITE_OPTIONS);

  // Magento Headless Commerce State
  const [magentoProducts, setMagentoProducts] = useState<MagentoProduct[]>(
    INITIAL_MAGENTO_PRODUCTS
  );
  const [magentoCategories, setMagentoCategories] = useState<MagentoCategory[]>(
    INITIAL_MAGENTO_CATEGORIES
  );
  const [magentoCoupons, setMagentoCoupons] = useState<MagentoCoupon[]>(
    INITIAL_MAGENTO_COUPONS
  );
  const [catalogSource, setCatalogSource] = useState<string>('D1_MAGENTO_CATALOG');
  const [magentoOrders, setMagentoOrders] = useState<MagentoOrder[]>(INITIAL_MAGENTO_ORDERS);
  const [magentoSyncLogs, setMagentoSyncLogs] = useState<MagentoSyncLog[]>(INITIAL_SYNC_LOGS);
  const [trackingQuery, setTrackingQuery] = useState<string>('AUR-2026-8801');

  // Magento Shopping Cart State
  const [cartId, setCartId] = useState<string>('m2-cart-edge');
  const [cartItems, setCartItems] = useState<MagentoCartItem[]>(() => [
    {
      sku: INITIAL_MAGENTO_PRODUCTS[0].sku,
      name: INITIAL_MAGENTO_PRODUCTS[0].name,
      price: INITIAL_MAGENTO_PRODUCTS[0].price,
      original_price: INITIAL_MAGENTO_PRODUCTS[0].original_price,
      qty: 1,
      image_url: INITIAL_MAGENTO_PRODUCTS[0].image_url,
      category_name: INITIAL_MAGENTO_PRODUCTS[0].category_name,
    },
  ]);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>('ATELIER15');
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  // Filtering & Active Single Post state
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePost, setActivePost] = useState<WPPost | null>(null);
  const [activePostComments, setActivePostComments] = useState<WPComment[]>([]);
  const [activeRelatedPosts, setActiveRelatedPosts] = useState<WPPost[]>([]);
  const [adminInitialEditPost, setAdminInitialEditPost] = useState<WPPost | null>(null);

  // Hold session bearer token strictly in JS memory (never persisted in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const fetchPublicContent = useCallback(async (activeLocale: AppLanguage = lang) => {
    try {
      const [postsRes, taxRes, settingsRes, magProdRes, magCatRes] = await Promise.all([
        fetch(`/api/wp/posts?post_type=all&limit=50&lang=${activeLocale}`, {
          headers: { 'Accept-Language': activeLocale },
        }),
        fetch(`/api/wp/taxonomies?lang=${activeLocale}`, {
          headers: { 'Accept-Language': activeLocale },
        }),
        fetch(`/api/wp/settings?lang=${activeLocale}`),
        fetch(`/api/magento/products?lang=${activeLocale}`, {
          headers: { 'Accept-Language': activeLocale },
        }),
        fetch(`/api/magento/categories?lang=${activeLocale}`, {
          headers: { 'Accept-Language': activeLocale },
        }),
      ]);

      if (postsRes.ok) {
        const pJson = await postsRes.json();
        if (Array.isArray(pJson.data) && pJson.data.length > 0) {
          setPosts(pJson.data);
          setDataSource(pJson.source || 'D1_DATABASE');
        }
      }

      if (taxRes.ok) {
        const tJson = await taxRes.json();
        if (Array.isArray(tJson.categories)) setCategories(tJson.categories);
        if (Array.isArray(tJson.tags)) setTags(tJson.tags);
      }

      if (settingsRes.ok) {
        const sJson = await settingsRes.json();
        if (sJson.data && sJson.data.site_title) {
          setSiteOptions(sJson.data);
        }
      }

      if (magProdRes.ok) {
        const mJson = await magProdRes.json();
        if (Array.isArray(mJson.data) && mJson.data.length > 0) {
          setMagentoProducts(mJson.data);
          setCatalogSource(mJson.source || 'D1_MAGENTO_CATALOG');
        }
        if (Array.isArray(mJson.coupons) && mJson.coupons.length > 0) {
          setMagentoCoupons(mJson.coupons);
        }
      }

      if (magCatRes.ok) {
        const cJson = await magCatRes.json();
        if (Array.isArray(cJson.data) && cJson.data.length > 0) {
          setMagentoCategories(cJson.data);
        }
      }
    } catch {
      // Automatic Rich Seed Fallback
    }
  }, [lang]);

  const fetchAdminData = useCallback(async (token: string | null) => {
    if (!token) return;
    try {
      const [admPostsRes, admCommentsRes, admMediaRes, admOrdersRes, admLogsRes] =
        await Promise.all([
          fetch('/api/admin/posts', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/comments', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/media', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/orders', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/sync-logs', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

      if (admPostsRes.ok) {
        const json = await admPostsRes.json();
        if (Array.isArray(json.data)) setPosts(json.data);
      }
      if (admCommentsRes.ok) {
        const json = await admCommentsRes.json();
        if (Array.isArray(json.data)) setComments(json.data);
      }
      if (admMediaRes.ok) {
        const json = await admMediaRes.json();
        if (Array.isArray(json.data)) setMediaList(json.data);
      }
      if (admOrdersRes.ok) {
        const json = await admOrdersRes.json();
        if (Array.isArray(json.data)) setMagentoOrders(json.data);
      }
      if (admLogsRes.ok) {
        const json = await admLogsRes.json();
        if (Array.isArray(json.data)) setMagentoSyncLogs(json.data);
      }
    } catch {
      // Fallback to seed admin collections
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await fetchPublicContent(lang);
    if (adminToken) {
      await fetchAdminData(adminToken);
    }
  }, [fetchPublicContent, fetchAdminData, adminToken, lang]);

  useEffect(() => {
    refreshAll();
    // Initialize anonymous Magento cart ID in KV
    fetch('/api/magento/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.data?.cart_id) {
          setCartId(json.data.cart_id);
        }
      })
      .catch(() => {});
  }, [refreshAll]);

  // Deterministic Bilingual Localization projections for instant VI ⇄ EN switching
  const localizedProducts = useMemo(
    () => magentoProducts.map((p) => localizeProduct(p, lang)),
    [magentoProducts, lang]
  );
  const localizedMagentoCategories = useMemo(
    () => magentoCategories.map((c) => localizeCategory(c, lang)),
    [magentoCategories, lang]
  );
  const localizedPosts = useMemo(
    () => posts.map((p) => localizePost(p, lang)),
    [posts, lang]
  );
  const localizedWpCategories = useMemo(
    () => categories.map((c) => localizeTerm(c, lang)),
    [categories, lang]
  );
  const localizedWpTags = useMemo(
    () => tags.map((tItem) => localizeTerm(tItem, lang)),
    [tags, lang]
  );

  const handleAddToCart = (product: MagentoProduct, qty = 1) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.sku === product.sku);
      if (existing) {
        return prev.map((item) =>
          item.sku === product.sku ? { ...item, qty: item.qty + qty } : item
        );
      }
      return [
        ...prev,
        {
          sku: product.sku,
          name: product.name,
          price: product.price,
          original_price: product.original_price,
          qty,
          image_url: product.image_url,
          category_name: product.category_name,
        },
      ];
    });
  };

  const handleUpdateCartQty = (sku: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.sku !== sku));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => (item.sku === sku ? { ...item, qty: nextQty } : item))
    );
  };

  const handleRemoveCartItem = (sku: string) => {
    setCartItems((prev) => prev.filter((item) => item.sku !== sku));
  };

  const handleOpenPostBySlug = async (slug: string) => {
    try {
      const res = await fetch(
        `/api/wp/posts/${encodeURIComponent(slug)}?lang=${lang}`,
        { headers: { 'Accept-Language': lang } }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setActivePost(localizePost(json.data, lang));
          setActivePostComments(Array.isArray(json.comments) ? json.comments : []);
          setActiveRelatedPosts(
            Array.isArray(json.related)
              ? json.related.map((p: WPPost) => localizePost(p, lang))
              : []
          );
          setViewMode('single');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          await fetchPublicContent(lang);
          return;
        }
      }
    } catch {
      // Fallback to in-memory seed post
    }

    const fallback = localizedPosts.find((p) => p.slug === slug);
    if (fallback) {
      setActivePost({ ...fallback, view_count: fallback.view_count + 1 });
      setActivePostComments(
        comments.filter((c) => c.post_id === fallback.id && c.status === 'approved')
      );
      setActiveRelatedPosts(
        localizedPosts
          .filter((p) => p.id !== fallback.id && p.post_type === 'post')
          .slice(0, 3)
      );
      setViewMode('single');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavMenuClick = (item: WPNavMenuItem) => {
    if (item.type === 'home' || item.slug === '/') {
      setSelectedCategory('');
      setSelectedTag('');
      setSearchQuery('');
      setViewMode('portal');
      return;
    }
    if (item.type === 'category') {
      setSelectedCategory(item.slug);
      setSelectedTag('');
      setViewMode('portal');
      return;
    }
    if (item.type === 'page') {
      handleOpenPostBySlug(item.slug);
      return;
    }
  };

  // Filtered posts for Portal View
  const filteredPosts = localizedPosts.filter((p) => {
    if (p.status !== 'publish' || p.post_type !== 'post') return false;
    if (selectedCategory && !p.categories.some((c) => c.slug === selectedCategory)) {
      return false;
    }
    if (selectedTag && !p.tags.some((tItem) => tItem.slug === selectedTag)) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (
      q &&
      !p.title.toLowerCase().includes(q) &&
      !p.excerpt.toLowerCase().includes(q) &&
      !p.content.toLowerCase().includes(q) &&
      !p.author_name.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const totalCartItems = cartItems.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-stone-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-xs border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-6 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#storefront"
            onClick={(e) => {
              e.preventDefault();
              setViewMode('storefront');
            }}
            className="text-xl font-serif-display font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            {siteOptions.site_title}
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center gap-5 text-sm font-medium text-stone-600 overflow-x-auto"
          >
            <a
              href="#cua-hang-magento"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('storefront');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                viewMode === 'storefront'
                  ? 'text-stone-900 border-b-2 border-stone-900 font-semibold'
                  : 'hover:text-stone-900'
              }`}
            >
              {t.navStorefront}
            </a>

            <a
              href="#tra-cuu-don-hang"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('order-tracking');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                viewMode === 'order-tracking'
                  ? 'text-stone-900 border-b-2 border-stone-900 font-semibold'
                  : 'hover:text-stone-900'
              }`}
            >
              {t.navOrderTracking}
            </a>

            <a
              href="#tap-chi-cms"
              onClick={(e) => {
                e.preventDefault();
                handleNavMenuClick({ label: t.navJournal, slug: '/', type: 'home' });
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                viewMode === 'portal'
                  ? 'text-stone-900 border-b-2 border-stone-900 font-semibold'
                  : 'hover:text-stone-900'
              }`}
            >
              {t.navJournal}
            </a>

            <a
              href="#cam-nang-song-ngu-zpd"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('zpd-guide');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 flex items-center gap-1.5 ${
                viewMode === 'zpd-guide'
                  ? 'text-amber-900 border-b-2 border-amber-900 font-semibold'
                  : 'hover:text-stone-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-800" />
              <span>{t.navZpdGuide}</span>
            </a>

            <a
              href="#ve-chung-toi"
              onClick={(e) => {
                e.preventDefault();
                handleOpenPostBySlug('ve-chung-toi');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                viewMode === 'single' && activePost?.slug === 've-chung-toi'
                  ? 'text-stone-900 border-b-2 border-stone-900 font-semibold'
                  : 'hover:text-stone-900'
              }`}
            >
              {t.navAbout}
            </a>
          </nav>

          {/* Zone 3: Bilingual VI/EN Switcher + Cart Trigger & Primary Admin Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'vi' ? 'en' : 'vi'))}
              aria-label="Chuyển đổi ngôn ngữ Song ngữ VI / EN"
              className="px-2.5 py-2 text-xs font-mono-tabular font-semibold rounded-lg border border-stone-300 bg-white hover:border-stone-900 text-stone-900 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-amber-900" />
              <span className={lang === 'vi' ? 'text-amber-900 font-bold' : 'text-stone-400'}>
                VI
              </span>
              <span className="text-stone-300">|</span>
              <span className={lang === 'en' ? 'text-amber-900 font-bold' : 'text-stone-400'}>
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Mở giỏ hàng Magento"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-300 bg-white hover:border-stone-900 text-stone-900 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-900" />
              <span>{t.cartButton}</span>
              <span className="px-1.5 py-0.2 rounded bg-stone-900 text-amber-300 font-mono-tabular text-[11px]">
                {totalCartItems}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (adminToken) {
                  setAdminInitialEditPost(null);
                  setViewMode(viewMode === 'wp-admin' ? 'storefront' : 'wp-admin');
                } else {
                  setIsAdminModalOpen(true);
                }
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'wp-admin'
                  ? 'bg-amber-900 text-white hover:bg-amber-950'
                  : adminToken
                  ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              {viewMode === 'wp-admin'
                ? t.viewStorefrontBtn
                : adminToken
                ? t.adminActiveBtn
                : t.adminLoginBtn}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {viewMode === 'storefront' && (
          <MagentoStorefrontView
            products={localizedProducts}
            categories={localizedMagentoCategories}
            coupons={magentoCoupons}
            catalogSource={catalogSource}
            lang={lang}
            onAddToCart={handleAddToCart}
            onOpenOrderTracking={() => setViewMode('order-tracking')}
            onOpenJournal={() => setViewMode('portal')}
            onOpenZpdGuide={() => setViewMode('zpd-guide')}
          />
        )}

        {viewMode === 'order-tracking' && (
          <OrderTrackingView
            initialQuery={trackingQuery}
            fallbackOrders={magentoOrders}
            onBackToStore={() => setViewMode('storefront')}
          />
        )}

        {viewMode === 'portal' && (
          <PublicPortalView
            posts={filteredPosts}
            categories={localizedWpCategories}
            tags={localizedWpTags}
            siteOptions={siteOptions}
            dataSource={dataSource}
            selectedCategory={selectedCategory}
            selectedTag={selectedTag}
            searchQuery={searchQuery}
            onSelectCategory={(slug) => {
              setSelectedCategory(slug);
              setSelectedTag('');
            }}
            onSelectTag={(slug) => {
              setSelectedTag(slug);
              setSelectedCategory('');
            }}
            onSearchChange={setSearchQuery}
            onOpenPost={handleOpenPostBySlug}
          />
        )}

        {viewMode === 'single' && activePost && (
          <SingleArticleView
            post={localizePost(activePost, lang)}
            comments={activePostComments}
            relatedPosts={activeRelatedPosts.map((p) => localizePost(p, lang))}
            magentoProducts={localizedProducts}
            siteOptions={siteOptions}
            adminToken={adminToken}
            onBack={() => setViewMode('portal')}
            onSelectPost={handleOpenPostBySlug}
            onSelectCategory={(slug) => setSelectedCategory(slug)}
            onSelectTag={(slug) => setSelectedTag(slug)}
            onEditInAdmin={(post) => {
              setAdminInitialEditPost(post);
              setViewMode('wp-admin');
            }}
            onAddToCart={handleAddToCart}
          />
        )}

        {viewMode === 'zpd-guide' && (
          <ZpdBilingualGuideView
            lang={lang}
            onChangeLang={setLang}
            onNavigateView={(target) => {
              if (target === 'wp-admin') {
                if (adminToken) {
                  setViewMode('wp-admin');
                } else {
                  setIsAdminModalOpen(true);
                }
              } else {
                setViewMode(target);
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {viewMode === 'wp-admin' && adminToken && (
          <WPAdminDashboardView
            adminToken={adminToken}
            posts={localizedPosts}
            categories={localizedWpCategories}
            tags={localizedWpTags}
            comments={comments}
            mediaList={mediaList}
            siteOptions={siteOptions}
            orders={magentoOrders}
            products={localizedProducts}
            syncLogs={magentoSyncLogs}
            initialSection="magento-orders"
            initialEditPost={adminInitialEditPost}
            onRefreshAll={refreshAll}
            onViewPostInPublic={handleOpenPostBySlug}
          />
        )}
      </main>

      {/* Editorial & Commerce Footer */}
      <footer className="border-t border-stone-200 bg-[#F3EFEA] py-8 px-6 text-xs text-stone-600">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            {siteOptions.site_title} · {t.footerTagline}
          </div>
          <div className="flex items-center gap-4 font-mono-tabular text-stone-500">
            <button
              type="button"
              onClick={() => setViewMode('zpd-guide')}
              className="hover:text-stone-900 underline font-medium text-amber-900"
            >
              {t.navZpdGuide}
            </button>
            <span>·</span>
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:underline">
              Sitemap.xml
            </a>
            <span>·</span>
            <a href="/rss.xml" target="_blank" rel="noreferrer" className="hover:underline">
              RSS 2.0
            </a>
            <span>·</span>
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="hover:text-stone-900 underline"
            >
              {adminToken ? t.footerAdminConfig : t.footerAdminLogin}
            </button>
          </div>
        </div>
      </footer>

      {/* Magento Slide-over Cart & Checkout Drawer */}
      <MagentoCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartId={cartId}
        items={cartItems}
        coupons={magentoCoupons}
        appliedCoupon={appliedCoupon}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyCoupon={setAppliedCoupon}
        onClearCart={() => setCartItems([])}
        onOrderCreated={async (orderCode) => {
          setIsCartOpen(false);
          setTrackingQuery(orderCode);
          await refreshAll();
          setViewMode('order-tracking');
        }}
      />

      {/* Admin Gmail + ADMIN_TOKEN Modal */}
      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        adminToken={adminToken}
        onAuthenticated={async (token) => {
          setAdminToken(token);
          await fetchAdminData(token);
          setViewMode('wp-admin');
        }}
        onLogout={() => {
          setAdminToken(null);
          setViewMode('storefront');
        }}
      />
    </div>
  );
}
