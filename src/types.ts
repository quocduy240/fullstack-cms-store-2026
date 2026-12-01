export type PostType = 'post' | 'page';
export type PostStatus = 'publish' | 'draft' | 'trash';

export interface WPTerm {
  id: number;
  name: string;
  slug: string;
  taxonomy: 'category' | 'tag';
  description: string;
  count?: number;
}

export interface WPComment {
  id: number;
  post_id: number;
  post_title?: string;
  post_slug?: string;
  author_name: string;
  author_email: string;
  content: string;
  status: 'approved' | 'pending' | 'spam';
  created_at: string;
}

export interface WPMediaItem {
  id: number;
  file_name: string;
  file_key: string;
  file_url: string;
  file_type: string;
  file_size: number;
  alt_text: string;
  created_at: string;
}

export interface WPNavMenuItem {
  label: string;
  slug: string;
  type: 'home' | 'category' | 'page' | 'custom';
}

export interface WPSiteOptions {
  site_title: string;
  site_tagline: string;
  site_logo: string;
  navigation_menu: WPNavMenuItem[];
  header_script: string;
  footer_script: string;
}

export interface WPPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image: string;
  post_type: PostType;
  status: PostStatus;
  author_name: string;
  view_count: number;
  seo_title: string;
  seo_description: string;
  published_at: string;
  created_at: string;
  updated_at: string;
  categories: WPTerm[];
  tags: WPTerm[];
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface SeoAnalysisResult {
  score: 'good' | 'warning' | 'poor';
  titleLength: number;
  descriptionLength: number;
  wordCount: number;
  readingTimeMinutes: number;
  recommendations: string[];
}

// ============================================================================
// MAGENTO HEADLESS E-COMMERCE & SALES MANAGEMENT TYPES
// ============================================================================

export type StockStatus = 'IN_STOCK' | 'OUT_OF_STOCK';
export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled';
export type PaymentMethod = 'COD' | 'VIETQR';

export interface MagentoCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  product_count?: number;
}

export interface MagentoProduct {
  id: number;
  sku: string;
  name: string;
  category_id: string;
  category_name: string;
  price: number;
  original_price: number;
  stock_status: StockStatus;
  stock_qty: number;
  image_url: string;
  short_description: string;
  specs: Record<string, string>;
  is_new?: boolean;
}

export interface MagentoCartItem {
  sku: string;
  name: string;
  price: number;
  original_price: number;
  qty: number;
  image_url: string;
  category_name: string;
}

export interface MagentoCart {
  cart_id: string;
  items: MagentoCartItem[];
  coupon_code: string | null;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
}

export interface MagentoCoupon {
  code: string;
  discount_percent: number;
  max_discount: number;
  min_order_amount: number;
  description: string;
}

export interface MagentoOrder {
  id: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  payment_method: PaymentMethod;
  coupon_code: string | null;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  status: OrderStatus;
  items: MagentoCartItem[];
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface MagentoSyncLog {
  id: number;
  event_type: string;
  sku: string;
  payload: string;
  cache_purged: boolean;
  created_at: string;
}

export interface SalesAnalyticsSummary {
  totalOrders: number;
  totalGmv: number;
  completedRevenue: number;
  averageOrderValue: number;
  pendingOrdersCount: number;
  shippingOrdersCount: number;
  lowStockCount: number;
  statusBreakdown: Record<OrderStatus, number>;
}

