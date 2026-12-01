import { MagentoCategory, MagentoProduct, WPPost, WPTerm } from '../types';

export type AppLanguage = 'vi' | 'en';

/**
 * Determine active request locale from `?lang=` query parameter or `Accept-Language` HTTP header.
 */
export function resolveRequestLocale(
  langParam?: string | null,
  acceptLanguageHeader?: string | null
): AppLanguage {
  const cleanParam = (langParam || '').trim().toLowerCase();
  if (cleanParam === 'en' || cleanParam.startsWith('en-')) return 'en';
  if (cleanParam === 'vi' || cleanParam.startsWith('vi-')) return 'vi';

  const cleanHeader = (acceptLanguageHeader || '').trim().toLowerCase();
  if (cleanHeader.startsWith('en')) return 'en';
  return 'vi';
}

/**
 * Bilingual Backend API Messages (Vietnamese & English)
 */
export const BILINGUAL_API_MESSAGES = {
  unauthorized_admin: {
    vi: 'Unauthorized: Yêu cầu Bearer ADMIN_TOKEN hợp lệ.',
    en: 'Unauthorized: Valid Bearer ADMIN_TOKEN is required.',
  },
  invalid_admin_login: {
    vi: 'Sai thông tin Gmail quản trị viên hoặc mật khẩu ADMIN_TOKEN.',
    en: 'Invalid administrator Gmail or ADMIN_TOKEN password.',
  },
  post_not_found: {
    vi: 'Không tìm thấy bài viết hoặc trang tĩnh.',
    en: 'Requested editorial post or static page was not found.',
  },
  missing_comment_fields: {
    vi: 'Vui lòng nhập đầy đủ Họ tên, Email và Nội dung bình luận.',
    en: 'Please provide your full name, email address, and comment content.',
  },
  comment_submitted_pending: {
    vi: 'Bình luận của bạn đã được ghi nhận và đang chờ Ban biên tập phê duyệt.',
    en: 'Your comment has been received and is awaiting editorial moderation.',
  },
  missing_order_fields: {
    vi: 'Vui lòng điền đầy đủ Họ tên, Số điện thoại, Địa chỉ và Sản phẩm.',
    en: 'Please complete customer name, phone number, shipping address, and cart items.',
  },
  invalid_tracking_query: {
    vi: 'Vui lòng nhập đầy đủ Mã đơn hàng (VD: AUR-2026-8801) hoặc Số điện thoại hợp lệ (10 chữ số).',
    en: 'Please enter a full Order Code (e.g., AUR-2026-8801) or a valid 10-digit phone number.',
  },
  webhook_synced: {
    vi: 'Đã đồng bộ giá/tồn kho từ Magento Webhook về D1 và xóa KV Edge Cache.',
    en: 'Synchronized price/inventory via Magento Webhook to D1 and purged KV Edge Cache.',
  },
} as const;

export function getApiMessage(
  key: keyof typeof BILINGUAL_API_MESSAGES,
  lang: AppLanguage
): string {
  return BILINGUAL_API_MESSAGES[key][lang] || BILINGUAL_API_MESSAGES[key].vi;
}

/**
 * Format price in VND with automatic USD reference conversion when viewing in English (`en`).
 */
export function formatBilingualCurrency(amountVnd: number, lang: AppLanguage): string {
  const safe = Number.isFinite(amountVnd) ? Math.round(amountVnd) : 0;
  if (lang === 'en') {
    const approxUsd = Math.max(1, Math.round(safe / 25000));
    return `$${approxUsd.toLocaleString('en-US')} (${safe.toLocaleString('vi-VN')} ₫)`;
  }
  return `${safe.toLocaleString('vi-VN')} ₫`;
}

/**
 * English Localization Map for Magento Categories
 */
const CATEGORY_EN_MAP: Record<string, { name: string; description: string }> = {
  all: {
    name: 'All Collections',
    description: 'Complete curated catalog of architectural pieces, horology, and acoustic instruments.',
  },
  living: {
    name: 'Architecture & Living',
    description: 'Counterweight brass desk lamps, Nordic modular shelving, and Tivoli travertine trays.',
  },
  horology: {
    name: 'Horology & Craft',
    description: 'Grade 5 Titanium automatic chronographs, Tuscan leather briefcases, and raw brass pens.',
  },
  audio: {
    name: 'Hi-Res Acoustics',
    description: 'CNC aluminum studio reference monitors and planar magnetic noise-cancelling headphones.',
  },
  coffee: {
    name: 'Coffee Rituals',
    description: 'Italian spring-lever espresso machines and Japanese Mino-Yaki black ceramic pour-over sets.',
  },
};

/**
 * English Localization Map for Magento Products by SKU
 */
const PRODUCT_EN_MAP: Record<
  string,
  { name: string; category_name: string; short_description: string }
> = {
  'AUR-HOR-001': {
    name: 'Calibre 89 Grade 5 Titanium Mechanical Chronograph',
    category_name: 'Horology & Craft',
    short_description:
      'Hand-brushed Grade 5 Titanium case with Swiss column-wheel automatic movement and 72-hour power reserve.',
  },
  'AUR-AUD-002': {
    name: 'Acoustic Reference M1 CNC Studio Monitor Speaker',
    category_name: 'Hi-Res Acoustics',
    short_description:
      'Monoblock anodized aluminum acoustic chamber paired with North American walnut baffle and 24-bit/192kHz DAC.',
  },
  'AUR-COF-003': {
    name: 'Milano Lever Pro Mechanical Spring-Lever Espresso Machine',
    category_name: 'Coffee Rituals',
    short_description:
      'Authentic Italian 9-bar mechanical spring extraction system with dual copper boilers and rosewood handles.',
  },
  'AUR-LIV-004': {
    name: 'Atelier L1 Counterweight Solid Brass Architectural Desk Lamp',
    category_name: 'Architecture & Living',
    short_description:
      'Precision physical counterweight articulation with CRI 98+ natural spectrum LED (2700K–4000K).',
  },
  'AUR-HOR-005': {
    name: 'Tuscan Atelier Vegetable-Tanned Leather Briefcase',
    category_name: 'Horology & Craft',
    short_description:
      'Full-grain Vachetta leather from Tuscany with solid cast brass hardware and beeswax linen saddle stitching.',
  },
  'AUR-COF-006': {
    name: 'Mino-Yaki Japanese Black Ceramic Pour-Over Coffee Set',
    category_name: 'Coffee Rituals',
    short_description:
      '1,250°C kiln-fired Mino-Yaki ceramic dripper paired with hand-blown borosilicate server and brass stand.',
  },
  'AUR-LIV-007': {
    name: 'Nordic Modular White Oak & 304 Stainless Shelving System',
    category_name: 'Architecture & Living',
    short_description:
      '28mm European white oak planks with tensioned 304 stainless steel rods for tool-free modular assembly.',
  },
  'AUR-LIV-008': {
    name: 'Artisanal Ceramic & Tivoli Travertine Ultrasonic Diffuser',
    category_name: 'Architecture & Living',
    short_description:
      'Cold ultrasonic nebulization preserving the molecular integrity of cedarwood and amber essential oils.',
  },
  'AUR-HOR-009': {
    name: 'C36000 Solid Raw Brass Fountain Pen with 18K Gold Nib',
    category_name: 'Horology & Craft',
    short_description:
      'CNC-turned solid C36000 brass body that develops a unique natural patina over time, fitted with a German 18K gold nib.',
  },
  'AUR-AUD-010': {
    name: 'Planar Magnetic ANC Titanium H1 Reference Headphones',
    category_name: 'Hi-Res Acoustics',
    short_description:
      'Ultra-thin 50mm planar magnetic drivers with Grade 5 titanium headband and hand-stitched lambskin ear pads.',
  },
  'AUR-LIV-011': {
    name: 'Tivoli Travertine Monolith Valet Tray & Cast Brass Paperweight',
    category_name: 'Architecture & Living',
    short_description:
      'Carved from a single block of natural unfilled Tivoli travertine for displaying timepieces and fountain pens.',
  },
};

/**
 * English Localization Map for Editorial Posts by ID
 */
const POST_EN_MAP: Record<
  number,
  { title: string; excerpt: string; seo_title: string; seo_description: string }
> = {
  1: {
    title: 'The Philosophy of Natural Light & Unfilled Travertine in Contemporary Workspaces',
    excerpt:
      'Exploring how 3000K warm architectural lighting interacts with porous Tivoli travertine and solid walnut surfaces to foster deep creative focus.',
    seo_title: 'Natural Light & Travertine Architecture in Contemporary Workspaces',
    seo_description:
      'In-depth architectural study on CRI 98+ lighting, unfilled Italian travertine stone, and acoustic balance for creative studios.',
  },
  2: {
    title: 'Mechanical Mastery: Inside the Column-Wheel Chronograph & Grade 5 Titanium',
    excerpt:
      'Why independent watchmakers favor Grade 5 Titanium and vertical clutch column-wheel movements for generational durability.',
    seo_title: 'Column-Wheel Mechanical Chronograph & Grade 5 Titanium Horology',
    seo_description:
      'Technical analysis of Swiss column-wheel chronograph movements, hand-brushed Grade 5 Titanium cases, and acoustic resonance.',
  },
  3: {
    title: 'Cloudflare Edge Publishing: Combining WordPress CMS & Magento Headless on D1, KV & R2',
    excerpt:
      'A reference blueprint for sub-15ms global e-commerce and editorial delivery using Cloudflare Workers, D1 SQLite, KV Edge Cache, and R2 Media.',
    seo_title: 'Cloudflare Workers D1 KV R2 Architecture for WordPress & Magento Headless',
    seo_description:
      'How to unify relational WordPress content management and Magento GraphQL commerce at the Cloudflare network edge.',
  },
  4: {
    title: 'The Art of 9-Bar Spring Lever Extraction & Japanese Mino-Yaki Ceramics',
    excerpt:
      'How declining pressure profiles in mechanical spring-lever espresso machines unlock delicate floral aromatics in specialty arabica.',
    seo_title: '9-Bar Lever Espresso Extraction & Mino-Yaki Ceramic Pour-Over',
    seo_description:
      'Comparing mechanical spring-lever pressure profiling with high-fired Japanese Mino-Yaki ceramic pour-over rituals.',
  },
  5: {
    title: 'Room Acoustics & CNC Monoblock Aluminum Studio Reference Monitors',
    excerpt:
      'Eliminating cabinet diffraction and phase distortion by pairing CNC-machined aluminum enclosures with warm walnut acoustic waveguides.',
    seo_title: 'Studio Acoustics & CNC Aluminum Hi-Res Reference Monitors',
    seo_description:
      'Engineering breakdown of bi-amplified DSP studio monitors, planar magnetic transducers, and room acoustic treatment.',
  },
  6: {
    title: 'Living Patina: Raw C36000 Brass & Tuscan Vegetable-Tanned Vachetta Leather',
    excerpt:
      'Celebrating materials that age alongside their owner through oxidation, hand oils, and traditional beeswax linen saddle-stitching.',
    seo_title: 'Natural Patina on Solid Brass Fountain Pens & Tuscan Leather',
    seo_description:
      'Discover how raw C36000 brass and Italian vegetable-tanned full-grain leather evolve over decades of daily use.',
  },
  7: {
    title: 'About Aurelia Chronicle & Our Cloudflare Edge Publishing Platform',
    excerpt:
      'A bilingual monograph dedicated to contemporary architecture, horological craft, and serverless edge commerce on Cloudflare Workers, D1, KV & R2.',
    seo_title: 'About Us — Aurelia Chronicle & Magento Headless Edge Platform',
    seo_description:
      'Learn about Aurelia Chronicle’s editorial mission and Defense-in-Depth serverless architecture.',
  },
};

export function localizeCategory(cat: MagentoCategory, lang: AppLanguage): MagentoCategory {
  if (lang === 'vi') return cat;
  const en = CATEGORY_EN_MAP[cat.id];
  if (!en) return cat;
  return {
    ...cat,
    name: en.name,
    description: en.description,
  };
}

export function localizeProduct(prod: MagentoProduct, lang: AppLanguage): MagentoProduct {
  if (lang === 'vi') return prod;
  const en = PRODUCT_EN_MAP[prod.sku];
  const catEn = CATEGORY_EN_MAP[prod.category_id];
  if (!en) {
    return {
      ...prod,
      category_name: catEn ? catEn.name : prod.category_name,
    };
  }
  return {
    ...prod,
    name: en.name,
    category_name: en.category_name,
    short_description: en.short_description,
  };
}

export function localizePost(post: WPPost, lang: AppLanguage): WPPost {
  if (lang === 'vi') return post;
  const en = POST_EN_MAP[post.id];
  if (!en) return post;
  return {
    ...post,
    title: en.title,
    excerpt: en.excerpt,
    seo_title: en.seo_title,
    seo_description: en.seo_description,
  };
}

export function localizeTerm(term: WPTerm, lang: AppLanguage): WPTerm {
  if (lang === 'vi') return term;
  const map: Record<string, string> = {
    'kien-truc-khong-gian': 'Architecture & Space',
    'nghe-thuat-che-tac': 'Artisanal Craft',
    'cong-nghe-ha-tang-edge': 'Edge Infrastructure',
    'van-hoa-thuong-thuc': 'Tasting & Rituals',
  };
  return {
    ...term,
    name: map[term.slug] || term.name,
  };
}

/**
 * Top-level UI Chrome Dictionary (`VI` & `EN`)
 */
export const UI_TEXT = {
  vi: {
    navStorefront: 'Cửa Hàng Magento',
    navOrderTracking: 'Tra Cứu Đơn Hàng',
    navJournal: 'Tạp Chí (WordPress CMS)',
    navZpdGuide: 'Cẩm Nang Song Ngữ (ZPD)',
    navAbout: 'Về Chúng Tôi',
    cartButton: 'Giỏ hàng',
    adminLoginBtn: 'Quản trị (Admin)',
    adminDashboardBtn: 'Quản trị CMS & Magento',
    adminActiveBtn: 'Quản trị CMS & Magento',
    viewStoreBtn: 'Xem Cửa Hàng',
    viewStorefrontBtn: 'Xem Cửa Hàng',
    langSwitchTooltip: 'Chuyển đổi ngôn ngữ Giao diện & API Backend (VI / EN)',
    footerTagline:
      'Magento Headless Commerce & WordPress Edge CMS · Hỗ trợ Song ngữ Frontend & Backend (VI / EN)',
    footerAdminConfig: 'Cấu hình Admin (quocduy240@gmail.com)',
    footerAdminLogin: 'Đăng nhập Admin',
    heroBadge: 'MAGENTO 2 HEADLESS GRAPHQL · D1 OMS & R2 CDN',
    heroTitle: 'Tuyển Tập Chế Tác Thủ Công & Không Gian Đương Đại',
    heroSubtitle:
      'Mỗi tác phẩm trong danh mục Aurelia Atelier được đồng bộ thời gian thực từ Magento GraphQL qua bộ nhớ đệm biên Cloudflare KV — từ đồng hồ cơ Titanium cấp độ 5, loa phòng thu nhôm CNC đến máy pha Espresso cần gạt Ý.',
    activeCouponsLabel: 'Mã Ưu Đãi Magento Cart Price Rules Đang Áp Dụng:',
    trackD1OrderBtn: 'Tra cứu đơn hàng D1',
    showroomLabel: 'Showroom & Kho Flagship',
    showroomSub: 'Bảo hành chính hãng · Thanh toán COD & VietQR',
    readJournalBtn: 'Đọc Tạp Chí',
    searchPlaceholder: 'Tìm tên hoặc SKU (AUR-HOR-001)...',
    sortNewest: 'Sắp xếp: Tuyển tập mới nhất',
    sortPriceAsc: 'Giá: Thấp đến Cao',
    sortPriceDesc: 'Giá: Cao đến Thấp',
    showingCount: 'Hiển thị',
    productsLabel: 'sản phẩm chuẩn Magento Headless',
    filterInStockOnly: 'Chỉ hiển thị Sẵn hàng',
    filterSavedWishlist: 'Đã lưu',
    outOfStock: 'Hết hàng',
    inStockPrefix: 'Còn',
    specsBtn: 'Thông số',
    outOfStockBtn: 'Tạm hết hàng',
    addedToCartBtn: 'Đã thêm vào giỏ',
    addToCartBtn: 'Thêm vào giỏ',
  },
  en: {
    navStorefront: 'Magento Storefront',
    navOrderTracking: 'Order Tracking',
    navJournal: 'Editorial Journal (CMS)',
    navZpdGuide: 'Bilingual ZPD Handbook',
    navAbout: 'About Us',
    cartButton: 'Bag',
    adminLoginBtn: 'Admin Sign In',
    adminDashboardBtn: 'CMS & Magento Admin',
    adminActiveBtn: 'CMS & Magento Admin',
    viewStoreBtn: 'View Storefront',
    viewStorefrontBtn: 'View Storefront',
    langSwitchTooltip: 'Switch Frontend & Backend API Language (VI / EN)',
    footerTagline:
      'Magento Headless Commerce & WordPress Edge CMS · Bilingual Frontend & Backend (VI / EN)',
    footerAdminConfig: 'Admin Settings (quocduy240@gmail.com)',
    footerAdminLogin: 'Admin Sign In',
    heroBadge: 'MAGENTO 2 HEADLESS GRAPHQL · D1 OMS & R2 CDN',
    heroTitle: 'Curated Horology, Architectural Objects & Contemporary Acoustics',
    heroSubtitle:
      'Every piece in the Aurelia Atelier catalog is synchronized in real time from Magento GraphQL via Cloudflare KV Edge Cache — from Grade 5 Titanium mechanical chronographs and CNC studio monitors to Italian lever espresso machines.',
    activeCouponsLabel: 'Active Magento Cart Price Rules & Promo Codes:',
    trackD1OrderBtn: 'Track D1 Order',
    showroomLabel: 'Flagship Showroom & Vault',
    showroomSub: 'Official Warranty · COD & VietQR Instant Settlement',
    readJournalBtn: 'Read Journal',
    searchPlaceholder: 'Search name or SKU (AUR-HOR-001)...',
    sortNewest: 'Sort: Newest Releases',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    showingCount: 'Showing',
    productsLabel: 'Magento Headless catalog pieces',
    filterInStockOnly: 'In-Stock Only',
    filterSavedWishlist: 'Wishlist',
    outOfStock: 'Sold Out',
    inStockPrefix: 'In Stock:',
    specsBtn: 'Specs',
    outOfStockBtn: 'Out of Stock',
    addedToCartBtn: 'Added to Bag',
    addToCartBtn: 'Add to Bag',
  },
} as const;

/**
 * Zone of Proximal Development (ZPD - Vùng Phát Triển Gần) Pedagogical Curriculum
 * Designed with Lev Vygotsky's 4-stage scaffolding structure:
 * 1. Actual Level (Vùng Hiện Tại - Đã Biết & Trực Quan)
 * 2. ZPD Zone I (Vùng Phát Triển Gần I - Giàn Giáo Có Hướng Dẫn Từng Bước)
 * 3. ZPD Zone II (Vùng Phát Triển Gần II - Vận Hành Liên Thông & Đồng Bộ Biên)
 * 4. Autonomous Mastery (Vùng Làm Chủ Độc Lập - Bảo Mật Chiều Sâu & Kiểm Định)
 */
export interface ZpdScaffoldingModule {
  id: string;
  zoneLevel: number;
  zoneBadgeVi: string;
  zoneBadgeEn: string;
  titleVi: string;
  titleEn: string;
  cognitiveGoalVi: string;
  cognitiveGoalEn: string;
  scaffoldingAnalogyVi: string;
  scaffoldingAnalogyEn: string;
  targetView: 'storefront' | 'order-tracking' | 'portal' | 'wp-admin';
  actionLabelVi: string;
  actionLabelEn: string;
  steps: Array<{
    stepNumber: string;
    titleVi: string;
    titleEn: string;
    detailVi: string;
    detailEn: string;
    apiEndpoint: string;
    proTipVi: string;
    proTipEn: string;
  }>;
}

export const ZPD_SCAFFOLDING_MODULES: ZpdScaffoldingModule[] = [
  {
    id: 'zpd-level-1',
    zoneLevel: 1,
    zoneBadgeVi: 'BẬC 1 · VÙNG HIỆN TẠI (ACTUAL DEVELOPMENTAL LEVEL)',
    zoneBadgeEn: 'STAGE 1 · ACTUAL DEVELOPMENTAL LEVEL (FOUNDATION)',
    titleVi: 'Trải Nghiệm Mua Sắm Magento Headless & Tra Cứu Đơn Hàng Minh Bạch',
    titleEn: 'Magento Headless Shopping Flow & Privacy-Safe Order Tracking',
    cognitiveGoalVi:
      'Làm quen với các thao tác thương mại điện tử quen thuộc (Lọc danh mục, Live Search 300ms, Giỏ hàng, Áp mã giảm giá và Tra cứu vận đơn) trước khi khám phá tầng hạ tầng Cloudflare bên dưới.',
    cognitiveGoalEn:
      'Build confidence through familiar e-commerce interactions (Category filtering, 300ms Live Search, Cart Drawer, Coupon Rules, and Order Tracking) before inspecting the underlying Cloudflare Edge engine.',
    scaffoldingAnalogyVi:
      'Ví dụ trực quan: Giống như bước vào một phòng trưng bày đồng hồ và nội thất cao cấp — bạn ngắm nhìn sản phẩm trên kệ (KV Edge Cache phản hồi tức thì) và khi thanh toán, nhân viên kiểm tra giá gốc trong sổ cái két sắt (Cloudflare D1).',
    scaffoldingAnalogyEn:
      'Visual Analogy: Like entering a flagship horology showroom — you browse display pieces effortlessly (served from KV Edge Cache) while checkout verifies authoritative prices inside the vault ledger (Cloudflare D1).',
    targetView: 'storefront',
    actionLabelVi: 'Thực Hành Ngay Tại Cửa Hàng Magento',
    actionLabelEn: 'Practice Live on Magento Storefront',
    steps: [
      {
        stepNumber: '1.1',
        titleVi: 'Tìm kiếm tức thì (300ms Debounce) & Lọc Danh mục / Sẵn hàng',
        titleEn: '300ms Debounced Live Search & In-Stock / Wishlist Filtering',
        detailVi:
          'Nhập tên sản phẩm hoặc mã SKU (VD: AUR-HOR-001) vào thanh tìm kiếm. Hệ thống đợi 300ms sau khi bạn ngừng gõ rồi mới truy vấn bộ nhớ đệm Cloudflare KV (TTL 10 phút), giúp giao diện mượt mà và tiết kiệm tải cơ sở dữ liệu.',
        detailEn:
          'Type a product name or SKU (e.g., AUR-HOR-001). The UI waits 300ms after keystrokes stop before querying Cloudflare KV Edge Cache (10-minute TTL), delivering instant results without overloading the database.',
        apiEndpoint: 'GET /api/magento/products?search=AUR-HOR-001&lang=vi|en',
        proTipVi: 'Mẹo thực hành: Nhấn biểu tượng Trái tim trên thẻ sản phẩm để lưu vào Danh sách Yêu thích (Wishlist).',
        proTipEn: 'Hands-on Tip: Click the Heart icon on any product card to bookmark it into your Atelier Wishlist.',
      },
      {
        stepNumber: '1.2',
        titleVi: 'Áp dụng Mã Ưu Đãi Magento Cart Price Rules & Thanh Toán VietQR / COD',
        titleEn: 'Applying Magento Cart Price Rules & VietQR / COD Checkout',
        detailVi:
          'Mở Giỏ hàng ở góc phải trên cùng, chọn một trong 3 mã giảm giá (AURELIA10 giảm 10%, ATELIER15 giảm 15%, VIP2026 giảm 20%). Máy chủ tự động đối chiếu điều kiện đơn tối thiểu và mức giảm tối đa từ danh mục D1.',
        detailEn:
          'Open the slide-over Cart Drawer and apply a promo coupon (AURELIA10 for 10% off, ATELIER15 for 15% off, or VIP2026 for 20% off). The backend validates minimum order thresholds and discount caps against authoritative D1 prices.',
        apiEndpoint: 'POST /api/magento/cart/coupon & POST /api/orders',
        proTipVi: 'Mẹo bảo mật: Máy chủ luôn lấy giá chuẩn từ bảng magento_products trên D1, bỏ qua mọi giá gửi từ trình duyệt.',
        proTipEn: 'Security Note: The server always resolves SKU prices from D1 magento_products, ignoring client-submitted prices.',
      },
      {
        stepNumber: '1.3',
        titleVi: 'Tra cứu hành trình đơn hàng 4 bước bảo vệ quyền riêng tư (PII Masking)',
        titleEn: '4-Stage Order Journey Lookup with Automatic PII Masking',
        detailVi:
          'Chuyển sang tab "Tra Cứu Đơn Hàng", nhập đúng mã đơn (VD: AUR-2026-8801) hoặc số điện thoại 10 chữ số (0903128456). Hệ thống hiển thị tiến trình 4 bước và tự động che một phần SĐT/Email để bảo vệ thông tin khách hàng.',
        detailEn:
          'Open "Order Tracking" and enter an exact order code (e.g., AUR-2026-8801) or full 10-digit phone number (0903128456). The 4-stage progress bar appears with masked phone/email fields to prevent public PII harvesting.',
        apiEndpoint: 'GET /api/orders/track?query=AUR-2026-8801',
        proTipVi: 'Thử nghiệm mô phạm: Hãy thử nhập chỉ 1 ký tự "0" — hệ thống sẽ từ chối ngay để chống lỗi liệt kê dữ liệu BOLA.',
        proTipEn: 'Pedagogical Test: Try searching a single character "0" — the API blocks substring enumeration (BOLA protection).',
      },
    ],
  },
  {
    id: 'zpd-level-2',
    zoneLevel: 2,
    zoneBadgeVi: 'BẬC 2 · VÙNG PHÁT TRIỂN GẦN I (GUIDED EDITORIAL & COMMERCE SCAFFOLDING)',
    zoneBadgeEn: 'STAGE 2 · PROXIMAL ZONE I (EDITORIAL CMS & SHOPPABLE STORYTELLING)',
    titleVi: 'Kết Nối Tạp Chí WordPress CMS Với Thương Mại Điện Tử ("Shop the Story")',
    titleEn: 'Bridging WordPress Editorial CMS with Commerce ("Shop the Story")',
    cognitiveGoalVi:
      'Hiểu cách một bài viết chuyên khảo (WordPress Post/Page) không chỉ truyền tải kiến thức mà còn tự động tạo mục lục H2/H3, chấm điểm Yoast SEO và nhúng sản phẩm Magento liên quan để chuyển đổi độc giả thành khách hàng.',
    cognitiveGoalEn:
      'Understand how long-form editorial articles automatically generate H2/H3 tables of contents, evaluate Yoast SEO metrics, and embed contextually matched Magento products to convert readers into buyers.',
    scaffoldingAnalogyVi:
      'Giàn giáo tư duy: Từ việc "đọc một bài báo thông thường", hệ thống nâng đỡ bạn lên tư duy "Editorial Commerce" — mỗi thẻ H2/H3 là một điểm neo tri thức, và mỗi bài viết tự động gắn kết với các SKU thực tế trong kho D1.',
    scaffoldingAnalogyEn:
      'Cognitive Scaffolding: Moving from passive reading to "Editorial Commerce" — every H2/H3 heading becomes a navigable anchor, and every article dynamically pairs with live D1 inventory SKUs.',
    targetView: 'portal',
    actionLabelVi: 'Khám Phá Tạp Chí & Shop the Story',
    actionLabelEn: 'Explore Editorial Journal & Shop the Story',
    steps: [
      {
        stepNumber: '2.1',
        titleVi: 'Đọc bài viết chuyên khảo & Mục lục tự động (Auto-TOC)',
        titleEn: 'Reading Long-Form Monographs & Automatic Table of Contents',
        detailVi:
          'Mở tab "Tạp Chí (WordPress CMS)" và chọn một bài viết bất kỳ. Hệ thống tự động trích xuất các thẻ tiêu đề <h2> và <h3> để dựng thanh Mục lục bên trái, đồng thời tăng bộ đếm view_count trực tiếp trên Cloudflare D1.',
        detailEn:
          'Open "Editorial Journal (CMS)" and select any article. The parser extracts <h2> and <h3> headings into a sticky Table of Contents while atomically incrementing view_count in Cloudflare D1.',
        apiEndpoint: 'GET /api/wp/posts/:slug?lang=vi|en',
        proTipVi: 'Cơ chế chống XSS: Mọi nội dung HTML đều đi qua bộ lọc sanitizeEditorialHtml trước khi hiển thị.',
        proTipEn: 'XSS Safeguard: All editorial HTML passes through sanitizeEditorialHtml before rendering.',
      },
      {
        stepNumber: '2.2',
        titleVi: 'Mua sản phẩm trực tiếp từ bài viết ("Tác Phẩm Trong Bài - Shop the Story")',
        titleEn: 'Purchasing Featured Artifacts Directly Inside Articles ("Shop the Story")',
        detailVi:
          'Tại cột bên trái của bài viết, khung "Tác Phẩm Trong Bài (Shop the Story)" tự động đối chiếu chủ đề bài viết (Đồng hồ, Âm thanh, Cà phê, Kiến trúc) để hiển thị đúng 2 sản phẩm Magento kèm nút "Mua Ngay Từ Bài Viết".',
        detailEn:
          'In the article sidebar, the "Shop the Story" widget analyzes article taxonomies and keywords (Horology, Audio, Coffee, Architecture) to embed 2 matching Magento SKUs with 1-click "Buy from Article" buttons.',
        apiEndpoint: 'matchEditorialShoppableProducts(post, magentoProducts)',
        proTipVi: 'Tác động kinh doanh: Giảm 60% số bước chuyển trang từ lúc đọc cảm hứng đến lúc đưa sản phẩm vào giỏ.',
        proTipEn: 'Conversion Impact: Eliminates friction between editorial inspiration and cart addition.',
      },
      {
        stepNumber: '2.3',
        titleVi: 'Thảo luận độc giả có kiểm duyệt chống Spam (Pending Moderation)',
        titleEn: 'Reader Discussions with Automated Anti-Spam Moderation',
        detailVi:
          'Cuối mỗi bài viết, độc giả có thể gửi bình luận. Bình luận mới được lưu ở trạng thái "Pending (Chờ duyệt)" trên D1 và chỉ xuất hiện công khai sau khi Quản trị viên phê duyệt trong WP-Admin.',
        detailEn:
          'At the bottom of each post, readers can submit comments. New submissions default to "pending" status in D1 and only appear publicly after administrator approval in WP-Admin.',
        apiEndpoint: 'POST /api/wp/comments',
        proTipVi: 'Lọc tự động: Các bình luận chứa nhiều liên kết lạ hoặc từ khóa spam sẽ tự động chuyển vào mục Spam.',
        proTipEn: 'Auto-Filter: Submissions containing excessive URLs or spam keywords are automatically flagged as spam.',
      },
    ],
  },
  {
    id: 'zpd-level-3',
    zoneLevel: 3,
    zoneBadgeVi: 'BẬC 3 · VÙNG PHÁT TRIỂN GẦN II (ADMIN OMS, WEBHOOK & ACCOUNTING LEDGER)',
    zoneBadgeEn: 'STAGE 3 · PROXIMAL ZONE II (ADMIN OMS, WEBHOOK SYNC & ACCOUNTING CSV)',
    titleVi: 'Làm Chủ Quản Trị Bán Hàng Magento OMS, Kho SKU, R2 Media & Sổ Cái Kế Toán',
    titleEn: 'Mastering Magento OMS, SKU Inventory, R2 Media CDN & Accounting CSV Export',
    cognitiveGoalVi:
      'Bước sang vai trò Quản trị viên (quocduy240@gmail.com): Điều phối vòng đời đơn hàng, cập nhật giá/tồn kho kích hoạt Webhook xóa cache KV, tải ảnh lên R2 và xuất báo cáo kế toán CSV.',
    cognitiveGoalEn:
      'Step into the Administrator role (quocduy240@gmail.com): Orchestrate order fulfillment, update SKU prices/stock with real-time KV cache invalidation, upload R2 media, and export accounting CSV ledgers.',
    scaffoldingAnalogyVi:
      'Giàn giáo vận hành: Khi bạn đổi giá một chiếc đồng hồ trong Admin, khách hàng toàn cầu vẫn có thể thấy giá cũ nếu bộ nhớ đệm KV chưa xóa. Vì vậy, nút "Lưu & Đồng bộ Webhook KV" giúp bạn vừa ghi D1, vừa xóa KV Cache, vừa ghi nhật ký sync_logs chỉ trong 1 thao tác.',
    scaffoldingAnalogyEn:
      'Operational Scaffolding: When you update a watch price in Admin, edge caches could serve stale prices unless purged. Clicking "Save & Sync KV Webhook" atomically updates D1, purges KV Edge Cache, and records an audit entry in sync_logs.',
    targetView: 'wp-admin',
    actionLabelVi: 'Mở Bảng Điều Khiển Quản Trị (Admin)',
    actionLabelEn: 'Open Admin Control Center',
    steps: [
      {
        stepNumber: '3.1',
        titleVi: 'Đăng nhập Quản trị viên an toàn qua phiên bộ nhớ RAM (In-Memory Session)',
        titleEn: 'Secure Administrator Sign-In via In-Memory Bearer Session',
        detailVi:
          'Nhấn nút "Quản trị (Admin)" ở góc phải thanh điều hướng, xác thực bằng Gmail quocduy240@gmail.com. Khóa phiên ADMIN_TOKEN được đối chiếu trên máy chủ và chỉ giữ trong bộ nhớ RAM của React (không lưu vào localStorage/sessionStorage).',
        detailEn:
          'Click "Admin Sign In" in the top bar and authenticate with quocduy240@gmail.com. The session token is verified server-side and held exclusively in React memory (never persisted to localStorage or sessionStorage).',
        apiEndpoint: 'POST /api/auth/verify',
        proTipVi: 'Bạn có thể để trống ô mật khẩu trong môi trường Preview để máy chủ tự động cấp phiên từ biến môi trường Server.',
        proTipEn: 'In preview mode, you can leave the password blank to bootstrap the session directly from the server environment.',
      },
      {
        stepNumber: '3.2',
        titleVi: 'Duyệt đơn hàng 1 chạm & Xuất Sổ Cái Kế Toán CSV chống Formula Injection',
        titleEn: '1-Click Order Fulfillment & Formula-Safe Accounting CSV Export',
        detailVi:
          'Trong mục "Đơn hàng Magento (OMS)", nhấn "Duyệt đơn → Giao hàng → Hoàn tất" để cập nhật trạng thái đơn trên D1. Nhấn "Xuất Sổ Cái Kế Toán (CSV)" để tải bảng kê doanh thu chuẩn UTF-8 mở trực tiếp trên Excel/Google Sheets.',
        detailEn:
          'In "Magento Orders (OMS)", use 1-click fulfillment buttons (Approve → Ship → Complete) and click "Export Accounting Ledger (CSV)" to download a UTF-8 BOM spreadsheet with built-in CSV formula injection escaping.',
        apiEndpoint: 'PUT /api/admin/orders & buildOrdersAccountingCsv()',
        proTipVi: 'Bảo mật CSV: Mọi ô bắt đầu bằng ký tự =, +, -, @ đều được thêm dấu nháy đơn để ngăn thực thi mã độc trên Excel.',
        proTipEn: 'Spreadsheet Safety: Cells starting with =, +, -, or @ are automatically prefixed to prevent Excel formula execution.',
      },
      {
        stepNumber: '3.3',
        titleVi: 'Quản lý Kho SKU, Lọc Tồn Kho Thấp (≤ 5) & Đồng bộ Webhook Magento',
        titleEn: 'SKU Inventory Management, Low-Stock Filtering (≤ 5) & Webhook Sync',
        detailVi:
          'Trong mục "Sản phẩm & Kho SKU", bật bộ lọc "Chỉ xem SKU sắp hết hàng (≤ 5)" để phát hiện ngay các mặt hàng cần nhập thêm. Khi chỉnh sửa giá hoặc tồn kho, hệ thống tự động gọi /api/webhooks/magento để xóa cache KV.',
        detailEn:
          'In "Catalog & SKU Inventory", toggle "Low-Stock SKUs Only (≤ 5)" to spot items needing replenishment. Saving price or stock changes automatically triggers /api/webhooks/magento to purge stale KV caches.',
        apiEndpoint: 'PUT /api/admin/products/:sku & POST /api/webhooks/magento',
        proTipVi: 'Mọi lần đồng bộ đều được lưu vết minh bạch trong bảng Nhật Ký Đồng Bộ (sync_logs).',
        proTipEn: 'Every synchronization event is permanently audited in the D1 sync_logs table.',
      },
    ],
  },
  {
    id: 'zpd-level-4',
    zoneLevel: 4,
    zoneBadgeVi: 'BẬC 4 · VÙNG LÀM CHỦ ĐỘC LẬP (AUTONOMOUS EDGE ARCHITECTURE & SECURITY)',
    zoneBadgeEn: 'STAGE 4 · AUTONOMOUS MASTERY (CLOUDFLARE EDGE & DEFENSE-IN-DEPTH)',
    titleVi: 'Kiến Trúc Cloudflare Full-Stack (Workers · D1 · KV · R2) & Phòng Thủ Chiều Sâu',
    titleEn: 'Cloudflare Full-Stack Blueprint (Workers · D1 · KV · R2) & Defense-in-Depth',
    cognitiveGoalVi:
      'Nắm vững bức tranh tổng thể: Cách 4 mảnh ghép Cloudflare phối hợp với nhau và 5 chốt chặn bảo mật (Zero Client Price Trust, BOLA Exact Match, HTML Sanitizer, R2 MIME Allowlist, Constant-Time Auth) bảo vệ toàn diện hệ thống.',
    cognitiveGoalEn:
      'Master the complete system blueprint: How Cloudflare Workers, D1, KV, and R2 interlock, and how 5 Defense-in-Depth controls protect every entry point.',
    scaffoldingAnalogyVi:
      'Tư duy kiến trúc sư: Bạn không còn nhìn ứng dụng như các trang rời rạc, mà nhìn thấy luồng dữ liệu khép kín: Request → Origin-Checked CORS → Constant-Time Auth → KV Edge Cache (Đọc nhanh) → D1 SQLite (Ghi chuẩn xác) → R2 Object Storage (Lưu ảnh an toàn).',
    scaffoldingAnalogyEn:
      'Architect Mindset: View the system as a unified pipeline: Request → Origin-Checked CORS → Constant-Time Auth → KV Edge Cache (Fast Reads) → D1 SQLite (Authoritative Writes) → R2 Object Storage (Validated Media).',
    targetView: 'storefront',
    actionLabelVi: 'Làm Bài Kiểm Tra Làm Chủ Kiến Trúc (Bên Dưới)',
    actionLabelEn: 'Take the Interactive Mastery Check Below',
    steps: [
      {
        stepNumber: '4.1',
        titleVi: 'Phân tầng lưu trữ: Khi nào dùng D1, khi nào dùng KV, khi nào dùng R2?',
        titleEn: 'Storage Tiering: When to Use D1 vs. KV vs. R2',
        detailVi:
          '• Cloudflare D1 (SQLite quan hệ): Lưu dữ liệu cần tính toàn vẹn cao (9 bảng: posts, terms, post_terms, comments, media, options, magento_products, orders, sync_logs).\n• Cloudflare KV (Key-Value biên): Lưu cache JSON danh sách bài viết & catalog sản phẩm (TTL 600 giây) để giảm 90% truy vấn SQL.\n• Cloudflare R2 (Object Storage): Lưu trữ file ảnh gốc dung lượng lớn, phục vụ qua đường dẫn /api/files/uploads/*.',
        detailEn:
          '• Cloudflare D1 (Relational SQLite): Stores authoritative transactional records across 9 tables.\n• Cloudflare KV (Edge Key-Value): Caches serialized post lists and product catalogs (600s TTL) for sub-15ms reads.\n• Cloudflare R2 (Object Storage): Stores validated raster image binaries served via /api/files/uploads/*.',
        apiEndpoint: 'env.DB (D1) · env.KV (KV) · env.R2 (R2)',
        proTipVi: 'Quy tắc vàng: Mọi thao tác Ghi (POST/PUT/DELETE) trên D1 đều phải gọi purgeWpCaches hoặc xóa key KV tương ứng.',
        proTipEn: 'Golden Rule: Every D1 mutation (POST/PUT/DELETE) immediately invalidates affected KV cache keys.',
      },
      {
        stepNumber: '4.2',
        titleVi: '5 Chốt chặn Bảo mật Phòng thủ Chiều sâu (Defense-in-Depth Checklist)',
        titleEn: '5 Defense-in-Depth Security Guardrails',
        detailVi:
          '1. resolveAuthoritativeOrderItems: Chặn sửa giá giỏ hàng từ client.\n2. isValidOrderTrackingQuery & maskOrderPiiForPublicTracking: Chặn lỗi BOLA liệt kê đơn hàng và ẩn SĐT/Email.\n3. sanitizeEditorialHtml: Khử hoàn toàn mã độc XSS (<script>, onerror=, javascript:).\n4. validateMediaUpload: Chặn tải lên file .svg/.html chứa mã độc, giới hạn 5MB.\n5. validateAdminCredentials: So sánh chuỗi thời gian hằng số (Constant-Time XOR) chống Timing Attack.',
        detailEn:
          '1. resolveAuthoritativeOrderItems: Prevents client-side price tampering.\n2. isValidOrderTrackingQuery & maskOrderPiiForPublicTracking: Blocks BOLA order enumeration and masks PII.\n3. sanitizeEditorialHtml: Neutralizes stored/reflected XSS payloads.\n4. validateMediaUpload: Enforces raster image allowlist (blocks SVG/HTML XSS) and 5MB cap.\n5. validateAdminCredentials: Uses constant-time bitwise comparison against timing attacks.',
        apiEndpoint: 'src/utils/wpHelpers.ts & src/worker.ts',
        proTipVi: 'Toàn bộ 5 chốt chặn này đều được kiểm định tự động qua 13 bài kiểm thử đơn vị (node:test).',
        proTipEn: 'All 5 security guardrails are continuously verified via 13 automated unit tests.',
      },
    ],
  },
];

export interface ZpdQuizQuestion {
  id: string;
  questionVi: string;
  questionEn: string;
  options: Array<{
    id: string;
    textVi: string;
    textEn: string;
    isCorrect: boolean;
    explanationVi: string;
    explanationEn: string;
  }>;
}

export const ZPD_MASTERY_QUIZ: ZpdQuizQuestion[] = [
  {
    id: 'q1',
    questionVi:
      'Câu 1 (Tư duy Bảo mật Giỏ hàng): Nếu một người dùng can thiệp mã nguồn trình duyệt và gửi request POST /api/orders với giá đồng hồ AUR-HOR-001 là 1 VNĐ (thay vì 68.500.000 VNĐ), máy chủ Cloudflare Worker sẽ xử lý như thế nào?',
    questionEn:
      'Question 1 (Checkout Price Integrity): If a user tampers with browser requests and sends POST /api/orders with SKU AUR-HOR-001 priced at 1 VND (instead of 68,500,000 VND), how does the Cloudflare Worker respond?',
    options: [
      {
        id: 'a',
        textVi: 'Chấp nhận giá 1 VNĐ vì dữ liệu giỏ hàng được gửi từ phía trình duyệt.',
        textEn: 'Accepts 1 VND because cart totals are calculated on the client.',
        isCorrect: false,
        explanationVi:
          'Chưa chính xác. Tin tưởng giá gửi từ trình duyệt là lỗ hổng logic kinh doanh nghiêm trọng.',
        explanationEn:
          'Incorrect. Trusting client-submitted prices is a critical business logic vulnerability.',
      },
      {
        id: 'b',
        textVi:
          'Hàm resolveAuthoritativeOrderItems tự động tra cứu lại mã SKU AUR-HOR-001 trong bảng magento_products trên D1, áp dụng giá gốc chuẩn 68.500.000 VNĐ và kiểm tra tồn kho thực tế.',
        textEn:
          'resolveAuthoritativeOrderItems looks up SKU AUR-HOR-001 in D1 magento_products, enforces the authoritative 68,500,000 VND price, and verifies available stock.',
        isCorrect: true,
        explanationVi:
          'Chính xác! Máy chủ chỉ sử dụng mã SKU và số lượng hợp lệ từ client, còn đơn giá và tồn kho luôn lấy trực tiếp từ cơ sở dữ liệu Cloudflare D1.',
        explanationEn:
          'Correct! The backend only reads the requested SKU and validated integer quantity, resolving the true price and stock from Cloudflare D1.',
      },
    ],
  },
  {
    id: 'q2',
    questionVi:
      'Câu 2 (Tư duy Đồng bộ Biên KV & D1): Khi Quản trị viên cập nhật giá sản phẩm hoặc xuất bản bài viết mới, tại sao hệ thống phải thực hiện xóa bộ nhớ đệm Cloudflare KV (Cache Purge)?',
    questionEn:
      'Question 2 (Edge Cache Coherence): When an Administrator updates a SKU price or publishes a new article, why must the Worker purge keys in Cloudflare KV?',
    options: [
      {
        id: 'a',
        textVi:
          'Để đảm bảo khách truy cập nhận ngay dữ liệu mới nhất từ D1 thay vì đọc phải bản lưu tạm (stale cache) trong thời gian chờ TTL 10 phút.',
        textEn:
          'To ensure visitors immediately receive fresh D1 data rather than stale cached responses during the 10-minute TTL window.',
        isCorrect: true,
        explanationVi:
          'Chính xác! Cơ chế Write-Through Cache Invalidation giúp kết hợp tốc độ đọc siêu nhanh của KV với tính chính xác tức thì của D1.',
        explanationEn:
          'Correct! Write-triggered cache invalidation combines sub-15ms KV read performance with immediate D1 consistency.',
      },
      {
        id: 'b',
        textVi: 'Vì Cloudflare D1 không thể lưu dữ liệu nếu không xóa KV trước.',
        textEn: 'Because Cloudflare D1 cannot execute SQL statements unless KV is empty.',
        isCorrect: false,
        explanationVi:
          'Chưa chính xác. D1 và KV là hai dịch vụ độc lập; việc xóa KV là để làm mới bộ nhớ đệm ở biên mạng.',
        explanationEn:
          'Incorrect. D1 and KV are independent bindings; purging KV prevents stale cache reads at the edge.',
      },
    ],
  },
  {
    id: 'q3',
    questionVi:
      'Câu 3 (Chống BOLA & Bảo vệ PII): Tại sao API tra cứu đơn hàng công khai (GET /api/orders/track) từ chối truy vấn ngắn như "?query=0" và che một phần số điện thoại (090****456)?',
    questionEn:
      'Question 3 (BOLA & PII Protection): Why does GET /api/orders/track reject short substring queries like "?query=0" and mask phone numbers (090****456)?',
    options: [
      {
        id: 'a',
        textVi:
          'Để ngăn kẻ tấn công dò quét hàng loạt đơn hàng của người khác (BOLA/IDOR Enumeration) và bảo vệ thông tin cá nhân của khách hàng trên trang công khai.',
        textEn:
          'To prevent attackers from enumerating all customer orders via wildcard substrings (BOLA/IDOR) and protect customer PII on unauthenticated pages.',
        isCorrect: true,
        explanationVi:
          'Hoàn toàn chính xác! Yêu cầu khớp chính xác Mã đơn hàng hoặc SĐT 10 số kết hợp PII Masking giúp bảo mật dữ liệu khách hàng tuyệt đối.',
        explanationEn:
          'Spot on! Enforcing exact order code / 10-digit phone format plus PII masking prevents unauthorized data harvesting.',
      },
      {
        id: 'b',
        textVi: 'Vì cơ sở dữ liệu SQL không hỗ trợ tìm kiếm chuỗi ngắn.',
        textEn: 'Because SQL databases cannot search short strings.',
        isCorrect: false,
        explanationVi:
          'Chưa chính xác. SQL hỗ trợ tìm chuỗi con, nhưng trong tra cứu đơn hàng công khai, cho phép tìm chuỗi con sẽ làm lộ toàn bộ đơn hàng.',
        explanationEn:
          'Incorrect. SQL supports substring matching, but allowing it on public order lookup would leak every customer’s orders.',
      },
    ],
  },
];
