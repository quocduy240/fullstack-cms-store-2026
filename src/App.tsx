import { useEffect, useState, useCallback } from 'react';
import { ProductItem, OrderRecord, LedgerEntry, CartItem } from './types';
import { INITIAL_ITEMS, INITIAL_ORDERS, INITIAL_LEDGER } from './data/seedData';
import { StorefrontView } from './components/StorefrontView';
import { CmsCatalogView } from './components/CmsCatalogView';
import { OrdersManagementView } from './components/OrdersManagementView';
import { AccountingLedgerView } from './components/AccountingLedgerView';
import { AdminAuthModal } from './components/AdminAuthModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';

type ActiveTab = 'store' | 'cms' | 'orders' | 'accounting';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('store');
  const [items, setItems] = useState<ProductItem[]>(INITIAL_ITEMS);
  const [itemsSource, setItemsSource] = useState<string>('D1_DATABASE');
  const [orders, setOrders] = useState<OrderRecord[]>(INITIAL_ORDERS);
  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);

  const [cart, setCart] = useState<CartItem[]>([
    { product: INITIAL_ITEMS[0], quantity: 1 },
  ]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('ADMIN_TOKEN');
    } catch {
      return null;
    }
  });
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const fetchItems = useCallback(async () => {
    try {
      const res = await fetch('/api/items');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data)) {
          setItems(json.data);
          setItemsSource(json.source || 'D1_DATABASE');
        }
      }
    } catch {
      // Fallback to seed items if offline
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data)) {
          setOrders(json.data);
        }
      }
    } catch {
      // Fallback to seed orders
    }
  }, []);

  const fetchLedger = useCallback(async () => {
    try {
      const res = await fetch('/api/ledger');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data)) {
          setLedger(json.data);
        }
      }
    } catch {
      // Fallback to seed ledger
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await Promise.all([fetchItems(), fetchOrders(), fetchLedger()]);
  }, [fetchItems, fetchOrders, fetchLedger]);

  useEffect(() => {
    refreshAllData();
  }, [refreshAllData]);

  const handleAddToCart = (product: ProductItem, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + qty } : c
        );
      }
      return [...prev, { product, quantity: qty }];
    });
  };

  const handleUpdateCartQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === productId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: number) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-zinc-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-xs border-b border-zinc-200">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#store"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('store');
            }}
            className="text-xl font-serif-display font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
          >
            AURELIA ATELIER
          </a>

          {/* Zone 2: 4 concise single-line text navigation links */}
          <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600 overflow-x-auto">
            <a
              href="#store"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('store');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeTab === 'store'
                  ? 'text-zinc-900 border-b-2 border-zinc-900 font-semibold'
                  : 'hover:text-zinc-900'
              }`}
            >
              Cửa Hàng
            </a>
            <a
              href="#cms"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('cms');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeTab === 'cms'
                  ? 'text-zinc-900 border-b-2 border-zinc-900 font-semibold'
                  : 'hover:text-zinc-900'
              }`}
            >
              CMS Sản Phẩm
            </a>
            <a
              href="#orders"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('orders');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeTab === 'orders'
                  ? 'text-zinc-900 border-b-2 border-zinc-900 font-semibold'
                  : 'hover:text-zinc-900'
              }`}
            >
              Đơn Hàng ({orders.length})
            </a>
            <a
              href="#accounting"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('accounting');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeTab === 'accounting'
                  ? 'text-zinc-900 border-b-2 border-zinc-900 font-semibold'
                  : 'hover:text-zinc-900'
              }`}
            >
              Kế Toán
            </a>
          </nav>

          {/* Zone 3: 1 primary action button ("Quản trị (Admin)") */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                adminToken
                  ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800'
              }`}
            >
              {adminToken ? 'Quản trị (Đã mở khóa)' : 'Quản trị (Admin)'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'store' && (
          <StorefrontView
            items={items}
            dataSource={itemsSource}
            cart={cart}
            onAddToCart={handleAddToCart}
            onOpenCartDrawer={() => setIsCartOpen(true)}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'cms' && (
          <CmsCatalogView
            items={items}
            dataSource={itemsSource}
            adminToken={adminToken}
            onRequestAuth={() => setIsAdminModalOpen(true)}
            onRefreshItems={fetchItems}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersManagementView
            orders={orders}
            adminToken={adminToken}
            onRequestAuth={() => setIsAdminModalOpen(true)}
            onRefreshAll={refreshAllData}
          />
        )}

        {activeTab === 'accounting' && (
          <AccountingLedgerView
            items={items}
            orders={orders}
            ledger={ledger}
            adminToken={adminToken}
            onRequestAuth={() => setIsAdminModalOpen(true)}
            onRefreshAll={refreshAllData}
          />
        )}
      </main>

      {/* Clean Architectural Footer */}
      <footer className="border-t border-zinc-200 bg-[#F3EFEA] py-8 px-6 text-xs text-zinc-600">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            AURELIA ATELIER · Hệ Thống Bán Hàng, CMS, Quản Lý Đơn Hàng & Kế Toán Tài Chính
          </div>
          <div className="flex items-center gap-4 font-mono-tabular text-zinc-500">
            <span>Project: fullstack-cms-store-2026</span>
            <span>·</span>
            <span>D1 · KV · R2</span>
          </div>
        </div>
      </footer>

      {/* Admin Token Authentication Modal */}
      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        adminToken={adminToken}
        onAuthenticated={(token) => setAdminToken(token)}
        onLogout={() => setAdminToken(null)}
      />

      {/* Slide-Over Cart & Checkout Drawer */}
      <CartCheckoutDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onOrderSuccess={refreshAllData}
      />
    </div>
  );
}
