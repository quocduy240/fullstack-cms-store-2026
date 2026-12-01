import {
  TocHeading,
  SeoAnalysisResult,
  WPPost,
  WPSiteOptions,
  MagentoCartItem,
  MagentoCoupon,
  MagentoProduct,
  MagentoOrder,
  SalesAnalyticsSummary,
  OrderStatus,
} from '../types';

/**
 * Convert Vietnamese string into SEO-friendly URL slug.
 */
export function generateVietnameseSlug(input: string): string {
  if (!input || !input.trim()) return '';
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Deterministically sanitize untrusted or editorial HTML to prevent Stored/Reflected XSS.
 * - Strips executable/embedded tags (<script>, <iframe>, <object>, <embed>, <form>, <style>, <svg>, <link>, <meta>, <base>)
 * - Removes inline event handlers (on*=)
 * - Neutralizes dangerous URI schemes (javascript:, vbscript:, data:text/html)
 */
export function sanitizeEditorialHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  return rawHtml
    // 1. Remove paired dangerous tags and their inner content
    .replace(
      /<\s*(script|iframe|object|embed|form|style|svg|math|applet|frame|frameset)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      ''
    )
    // 2. Remove self-closing or unclosed dangerous tags
    .replace(
      /<\s*\/?\s*(script|iframe|object|embed|form|style|svg|math|applet|frame|frameset|link|meta|base|input|button|textarea|select)\b[^>]*>/gi,
      ''
    )
    // 3. Strip inline DOM event handlers (e.g., onerror=, onclick=, onload=)
    .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // 4. Neutralize javascript:, vbscript:, and data: protocols in href/src/action/xlink:href
    .replace(
      /(\b(?:href|src|action|formaction|poster|data)\s*=\s*["']?)\s*(?:javascript|vbscript|data)\s*:[^"'\s>]*/gi,
      '$1#blocked-unsafe-url'
    );
}

/**
 * Parse H2 and H3 headings from HTML or Markdown content to build an automatic Table of Contents,
 * sanitize HTML against XSS, and inject deterministic anchor IDs into HTML headings.
 */
export function extractTableOfContents(rawContent: string): {
  headings: TocHeading[];
  annotatedHtml: string;
} {
  const headings: TocHeading[] = [];
  if (!rawContent) {
    return { headings, annotatedHtml: '' };
  }

  const cleanHtml = sanitizeEditorialHtml(rawContent);
  let counter = 0;
  const annotatedHtml = cleanHtml.replace(
    /<h([23])(?:\s+[^>]*)?>([\s\S]*?)<\/h\1>/gi,
    (_fullMatch, levelStr, innerHtml) => {
      counter += 1;
      const level = Number(levelStr) as 2 | 3;
      const plainText = innerHtml.replace(/<[^>]+>/g, '').trim();
      const baseSlug = generateVietnameseSlug(plainText) || `muc-${counter}`;
      const id = `${baseSlug}-${counter}`;
      headings.push({ id, text: plainText, level });
      return `<h${level} id="${id}">${innerHtml}</h${level}>`;
    }
  );

  return { headings, annotatedHtml };
}

/**
 * Compute Yoast-style SEO metrics and actionable recommendations for a post or page.
 */
export function analyzePostSeo(params: {
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  content: string;
}): SeoAnalysisResult {
  const effectiveTitle = (params.seoTitle || params.title || '').trim();
  const effectiveDesc = (params.seoDescription || '').trim();
  const plainContent = (params.content || '').replace(/<[^>]+>/g, ' ').trim();
  const words = plainContent ? plainContent.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const titleLength = effectiveTitle.length;
  const descriptionLength = effectiveDesc.length;

  const recommendations: string[] = [];
  let points = 0;

  if (titleLength >= 35 && titleLength <= 65) {
    points += 1;
  } else if (titleLength < 35) {
    recommendations.push('Tiêu đề SEO hơi ngắn (nên từ 35–65 ký tự để tối ưu hiển thị trên Google).');
  } else {
    recommendations.push('Tiêu đề SEO vượt quá 65 ký tự, có thể bị cắt bớt trên trang kết quả tìm kiếm.');
  }

  if (descriptionLength >= 100 && descriptionLength <= 165) {
    points += 1;
  } else if (descriptionLength < 100) {
    recommendations.push('Thẻ Meta Description cần chi tiết hơn (khuyến nghị 100–160 ký tự).');
  } else {
    recommendations.push('Thẻ Meta Description dài quá 165 ký tự.');
  }

  if (params.slug && params.slug.length >= 5 && !params.slug.includes('--')) {
    points += 1;
  } else {
    recommendations.push('Đường dẫn tĩnh (Slug) cần ngắn gọn, chuẩn tiếng Việt không dấu.');
  }

  if (wordCount >= 80) {
    points += 1;
  } else {
    recommendations.push('Nội dung bài viết còn ngắn (nên đạt tối thiểu 80 từ và có thẻ tiêu đề phụ H2/H3).');
  }

  const score: SeoAnalysisResult['score'] =
    points >= 3 ? 'good' : points === 2 ? 'warning' : 'poor';

  return {
    score,
    titleLength,
    descriptionLength,
    wordCount,
    readingTimeMinutes,
    recommendations,
  };
}

/**
 * Format file size in bytes into human-readable KB / MB.
 */
export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Format ISO date string into Vietnamese editorial date.
 */
export function formatEditorialDate(isoStr: string): string {
  if (!isoStr) return '01/12/2026';
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr.slice(0, 10);
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return isoStr.slice(0, 10);
  }
}

/**
 * Generate standard XML Sitemap from published posts and pages.
 */
export function buildSitemapXml(baseUrl: string, posts: WPPost[]): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const published = posts.filter((p) => p.status === 'publish');

  const urls = [
    `  <url>\n    <loc>${cleanBase}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...published.map((p) => {
      const lastMod = (p.updated_at || p.published_at || new Date().toISOString()).slice(0, 10);
      const priority = p.post_type === 'page' ? '0.8' : '0.9';
      return `  <url>\n    <loc>${cleanBase}/bai-viet/${p.slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
    }),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

/**
 * Generate standard RSS 2.0 XML Feed from published posts.
 */
export function buildRssXml(baseUrl: string, options: WPSiteOptions, posts: WPPost[]): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const publishedPosts = posts.filter((p) => p.status === 'publish' && p.post_type === 'post');

  const escapeXml = (str: string) =>
    (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const itemsXml = publishedPosts
    .map((p) => {
      const pubDate = new Date(p.published_at || Date.now()).toUTCString();
      return `    <item>\n      <title>${escapeXml(p.title)}</title>\n      <link>${cleanBase}/bai-viet/${p.slug}</link>\n      <guid isPermaLink="true">${cleanBase}/bai-viet/${p.slug}</guid>\n      <description>${escapeXml(p.excerpt || p.seo_description)}</description>\n      <author>${escapeXml(p.author_name)}</author>\n      <pubDate>${pubDate}</pubDate>\n    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>${escapeXml(options.site_title)}</title>\n    <link>${cleanBase}/</link>\n    <description>${escapeXml(options.site_tagline)}</description>\n    <language>vi-VN</language>\n${itemsXml}\n  </channel>\n</rss>`;
}

export const DEFAULT_ADMIN_EMAIL = 'quocduy240@gmail.com';

/**
 * Validate Admin login credentials: Gmail address must match expectedEmail (quocduy240@gmail.com)
 * and password must match expectedToken (env.ADMIN_TOKEN) using constant-time character comparison.
 */
export function validateAdminCredentials(params: {
  email: string;
  password: string;
  expectedEmail?: string;
  expectedToken: string;
}): { valid: boolean; email?: string; error?: string } {
  const allowedEmail = (params.expectedEmail || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const inputEmail = (params.email || '').trim().toLowerCase();
  const inputPassword = (params.password || '').trim();
  const targetToken = (params.expectedToken || '').trim();

  if (!inputEmail) {
    return { valid: false, error: 'Vui lòng nhập địa chỉ Gmail quản trị viên.' };
  }

  if (inputEmail !== allowedEmail) {
    return {
      valid: false,
      error: `Email không có quyền Quản trị. Vui lòng đăng nhập bằng ${allowedEmail}.`,
    };
  }

  if (!inputPassword) {
    return { valid: false, error: 'Vui lòng nhập mật khẩu (biến ADMIN_TOKEN).' };
  }

  if (!targetToken || inputPassword.length !== targetToken.length) {
    return { valid: false, error: 'Mật khẩu không khớp với biến môi trường ADMIN_TOKEN.' };
  }

  let mismatch = 0;
  for (let i = 0; i < inputPassword.length; i++) {
    mismatch |= inputPassword.charCodeAt(i) ^ targetToken.charCodeAt(i);
  }

  if (mismatch !== 0) {
    return { valid: false, error: 'Mật khẩu không khớp với biến môi trường ADMIN_TOKEN.' };
  }

  return { valid: true, email: allowedEmail };
}

/**
 * Validate uploaded media file against an explicit raster image MIME/extension allowlist
 * and a 5MB size cap to block SVG/HTML stored XSS and oversized DoS payloads.
 */
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateMediaUpload(params: {
  fileName: string;
  mimeType: string;
  byteLength: number;
}): { valid: boolean; safeExt: string; safeName: string; error?: string } {
  const rawName = (params.fileName || '').trim();
  const mime = (params.mimeType || '').trim().toLowerCase();
  const ext = (rawName.split('.').pop() || '').trim().toLowerCase();

  if (!rawName || params.byteLength <= 0) {
    return { valid: false, safeExt: 'jpg', safeName: 'upload.jpg', error: 'File tải lên trống hoặc không hợp lệ.' };
  }

  if (params.byteLength > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      safeExt: 'jpg',
      safeName: 'upload.jpg',
      error: 'Dung lượng file vượt quá giới hạn bảo mật 5MB.',
    };
  }

  if (!ALLOWED_IMAGE_MIMES.has(mime) || !ALLOWED_IMAGE_EXTS.has(ext)) {
    return {
      valid: false,
      safeExt: 'jpg',
      safeName: 'upload.jpg',
      error: 'Chỉ chấp nhận định dạng ảnh an toàn (JPG, PNG, WEBP, GIF). Từ chối SVG/HTML/Script.',
    };
  }

  const baseSlug =
    generateVietnameseSlug(rawName.replace(/\.[^.]+$/, '')) || `media-${Date.now()}`;
  return {
    valid: true,
    safeExt: ext === 'jpeg' ? 'jpg' : ext,
    safeName: `${baseSlug}.${ext === 'jpeg' ? 'jpg' : ext}`,
  };
}

// ============================================================================
// MAGENTO HEADLESS COMMERCE & SALES ANALYTICS PURE LOGIC
// ============================================================================

export function formatVndCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')} ₫`;
}

export function calculateDiscountPercent(price: number, originalPrice: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

/**
 * Server-Side Authoritative Order Item Resolution:
 * Looks up each requested SKU in the server's D1 catalog, enforces positive integer quantities
 * and stock availability, and overwrites any client-supplied price with the authoritative D1 price.
 */
export function resolveAuthoritativeOrderItems(
  requestedItems: Array<{ sku?: string; qty?: number }>,
  catalogProducts: MagentoProduct[]
): {
  valid: boolean;
  items: MagentoCartItem[];
  error?: string;
} {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { valid: false, items: [], error: 'Giỏ hàng không có sản phẩm nào.' };
  }

  const catalogBySku = new Map<string, MagentoProduct>();
  for (const prod of catalogProducts) {
    catalogBySku.set(prod.sku.toUpperCase(), prod);
  }

  const resolved: MagentoCartItem[] = [];

  for (const reqItem of requestedItems) {
    const sku = String(reqItem?.sku || '').trim().toUpperCase();
    const qty = Number(reqItem?.qty);

    if (!sku || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return {
        valid: false,
        items: [],
        error: `Số lượng sản phẩm không hợp lệ cho mã SKU "${sku || 'UNKNOWN'}" (yêu cầu số nguyên từ 1 đến 50).`,
      };
    }

    const catalogProd = catalogBySku.get(sku);
    if (!catalogProd) {
      return {
        valid: false,
        items: [],
        error: `Mã sản phẩm SKU "${sku}" không tồn tại trên hệ thống D1.`,
      };
    }

    if (catalogProd.stock_status === 'OUT_OF_STOCK' || catalogProd.stock_qty < qty) {
      return {
        valid: false,
        items: [],
        error: `Sản phẩm "${catalogProd.name}" (${sku}) không đủ tồn kho (còn ${catalogProd.stock_qty} sản phẩm).`,
      };
    }

    resolved.push({
      sku: catalogProd.sku,
      name: catalogProd.name,
      price: catalogProd.price,
      original_price: catalogProd.original_price,
      qty,
      image_url: catalogProd.image_url,
      category_name: catalogProd.category_name,
    });
  }

  return { valid: true, items: resolved };
}

/**
 * Prevent BOLA / IDOR substring enumeration on public order tracking (`GET /api/orders/track`)
 * and mask sensitive customer PII on unauthenticated public lookup responses.
 */
export function isValidOrderTrackingQuery(rawQuery: string): boolean {
  const clean = (rawQuery || '').trim();
  if (!clean) return false;
  const isOrderCode = /^AUR-\d{4}-\d{4,}$/i.test(clean);
  const normalizedPhone = clean.replace(/[\s.-]/g, '');
  const isFullPhone = /^0\d{8,10}$/.test(normalizedPhone);
  return isOrderCode || isFullPhone;
}

export function maskOrderPiiForPublicTracking(order: MagentoOrder): MagentoOrder {
  const phone = (order.customer_phone || '').trim();
  const maskedPhone =
    phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-3)}` : phone;

  const email = (order.customer_email || '').trim();
  const maskedEmail = email.includes('@')
    ? `${email.slice(0, 2)}***@${email.split('@')[1]}`
    : '';

  return {
    ...order,
    customer_phone: maskedPhone,
    customer_email: maskedEmail,
  };
}

export function filterAndMaskPublicTrackedOrders(
  orders: MagentoOrder[],
  rawQuery: string
): MagentoOrder[] {
  const clean = (rawQuery || '').trim();
  if (!isValidOrderTrackingQuery(clean)) {
    return [];
  }
  const upper = clean.toUpperCase();
  const normalizedPhone = clean.replace(/[\s.-]/g, '');

  return orders
    .filter(
      (o) =>
        o.order_code.toUpperCase() === upper ||
        o.customer_phone.replace(/[\s.-]/g, '') === normalizedPhone
    )
    .map(maskOrderPiiForPublicTracking);
}

export function calculateCartTotals(
  items: MagentoCartItem[],
  couponCode: string | null | undefined,
  coupons: MagentoCoupon[]
): {
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  applied_coupon: string | null;
  coupon_error?: string;
} {
  const subtotal = items.reduce((sum, item) => {
    const safePrice = Math.max(0, Number(item.price) || 0);
    const safeQty = Math.max(0, Math.floor(Number(item.qty) || 0));
    return sum + safePrice * safeQty;
  }, 0);
  const rawCode = (couponCode || '').trim().toUpperCase();

  if (!rawCode) {
    return {
      subtotal_amount: subtotal,
      discount_amount: 0,
      total_amount: subtotal,
      applied_coupon: null,
    };
  }

  const matched = coupons.find((c) => c.code.toUpperCase() === rawCode);
  if (!matched) {
    return {
      subtotal_amount: subtotal,
      discount_amount: 0,
      total_amount: subtotal,
      applied_coupon: null,
      coupon_error: `Mã giảm giá "${rawCode}" không tồn tại hoặc đã hết hạn.`,
    };
  }

  if (subtotal < matched.min_order_amount) {
    return {
      subtotal_amount: subtotal,
      discount_amount: 0,
      total_amount: subtotal,
      applied_coupon: null,
      coupon_error: `Mã "${matched.code}" yêu cầu đơn hàng tối thiểu ${formatVndCurrency(
        matched.min_order_amount
      )}.`,
    };
  }

  const rawDiscount = Math.round((subtotal * matched.discount_percent) / 100);
  const discount = Math.min(rawDiscount, matched.max_discount);
  const total = Math.max(0, subtotal - discount);

  return {
    subtotal_amount: subtotal,
    discount_amount: discount,
    total_amount: total,
    applied_coupon: matched.code,
  };
}

export function filterAndSortMagentoProducts(
  products: MagentoProduct[],
  params: {
    search?: string;
    categoryId?: string;
    sort?: 'newest' | 'price_asc' | 'price_desc' | string;
  }
): MagentoProduct[] {
  let list = [...products];
  const categoryId = (params.categoryId || '').trim();
  const search = (params.search || '').trim().toLowerCase();
  const sort = params.sort || 'newest';

  if (categoryId && categoryId !== 'all') {
    list = list.filter((p) => p.category_id === categoryId);
  }

  if (search) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.short_description.toLowerCase().includes(search) ||
        p.category_name.toLowerCase().includes(search)
    );
  }

  if (sort === 'price_asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (sort === 'price_desc') {
    list.sort((a, b) => b.price - a.price);
  } else {
    list.sort((a, b) => {
      if (Boolean(b.is_new) !== Boolean(a.is_new)) {
        return b.is_new ? 1 : -1;
      }
      return a.id - b.id;
    });
  }

  return list;
}

export function computeSalesAnalytics(
  orders: MagentoOrder[],
  products: MagentoProduct[]
): SalesAnalyticsSummary {
  const statusBreakdown: Record<OrderStatus, number> = {
    pending: 0,
    confirmed: 0,
    shipping: 0,
    completed: 0,
    cancelled: 0,
  };

  let totalGmv = 0;
  let completedRevenue = 0;
  let activeOrdersCount = 0;

  for (const order of orders) {
    const st = order.status || 'pending';
    statusBreakdown[st] = (statusBreakdown[st] || 0) + 1;
    if (st !== 'cancelled') {
      totalGmv += order.total_amount;
      activeOrdersCount += 1;
    }
    if (st === 'completed') {
      completedRevenue += order.total_amount;
    }
  }

  const averageOrderValue = activeOrdersCount > 0 ? Math.round(totalGmv / activeOrdersCount) : 0;
  const lowStockCount = products.filter((p) => p.stock_qty <= 5).length;

  return {
    totalOrders: orders.length,
    totalGmv,
    completedRevenue,
    averageOrderValue,
    pendingOrdersCount: statusBreakdown.pending,
    shippingOrdersCount: statusBreakdown.shipping,
    lowStockCount,
    statusBreakdown,
  };
}

/**
 * Upgrade 1: Shoppable Editorial Content ("Shop the Story")
 * Matches an editorial WordPress post with the most contextually relevant Magento catalog products.
 */
export function matchEditorialShoppableProducts(
  post: WPPost,
  products: MagentoProduct[],
  limit = 2
): MagentoProduct[] {
  if (!post || !Array.isArray(products) || products.length === 0) return [];

  const textCorpus = `${post.title} ${post.excerpt} ${post.slug} ${post.categories
    .map((c) => c.slug)
    .join(' ')} ${post.tags.map((t) => t.slug).join(' ')}`.toLowerCase();

  let targetCategory = '';
  if (
    textCorpus.includes('dong-ho') ||
    textCorpus.includes('titanium') ||
    textCorpus.includes('chronograph') ||
    textCorpus.includes('but-may') ||
    textCorpus.includes('da-thuoc')
  ) {
    targetCategory = 'horology';
  } else if (
    textCorpus.includes('ca-phe') ||
    textCorpus.includes('espresso') ||
    textCorpus.includes('mino-yaki') ||
    textCorpus.includes('pour-over')
  ) {
    targetCategory = 'coffee';
  } else if (
    textCorpus.includes('am-thanh') ||
    textCorpus.includes('acoustic') ||
    textCorpus.includes('hi-res') ||
    textCorpus.includes('loa')
  ) {
    targetCategory = 'audio';
  } else {
    targetCategory = 'living';
  }

  const inStockFirst = [...products].sort((a, b) => b.stock_qty - a.stock_qty);
  const matched = inStockFirst.filter((p) => p.category_id === targetCategory);
  if (matched.length >= limit) {
    return matched.slice(0, limit);
  }
  const others = inStockFirst.filter((p) => p.category_id !== targetCategory);
  return [...matched, ...others].slice(0, limit);
}

/**
 * Upgrade 2: Accounting Ledger CSV Generator with CSV Formula Injection Protection
 * Safely escapes cells starting with =, +, -, @, \t, \r so spreadsheets cannot execute formulas.
 */
export function sanitizeCsvCell(val: unknown): string {
  const raw = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  const safeFormula = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

export function buildOrdersAccountingCsv(orders: MagentoOrder[]): string {
  const headers = [
    'Mã Đơn Hàng',
    'Ngày Đặt',
    'Khách Hàng',
    'Số Điện Thoại',
    'Thanh Toán',
    'Mã Giảm Giá',
    'Tạm Tính (VND)',
    'Chiết Khấu (VND)',
    'Thực Thu (VND)',
    'Trạng Thái',
    'Chi Tiết SKU',
  ];

  const rows = orders.map((o) => {
    const skuSummary = o.items.map((i) => `${i.sku} x${i.qty}`).join('; ');
    return [
      sanitizeCsvCell(o.order_code),
      sanitizeCsvCell(formatEditorialDate(o.created_at)),
      sanitizeCsvCell(o.customer_name),
      sanitizeCsvCell(o.customer_phone),
      sanitizeCsvCell(o.payment_method),
      sanitizeCsvCell(o.coupon_code || 'NONE'),
      sanitizeCsvCell(o.subtotal_amount),
      sanitizeCsvCell(o.discount_amount),
      sanitizeCsvCell(o.total_amount),
      sanitizeCsvCell(o.status.toUpperCase()),
      sanitizeCsvCell(skuSummary),
    ].join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

