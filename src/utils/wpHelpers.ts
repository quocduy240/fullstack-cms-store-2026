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
 * Parse H2 and H3 headings from HTML or Markdown content to build an automatic Table of Contents,
 * and inject deterministic anchor IDs into HTML headings.
 */
export function extractTableOfContents(rawContent: string): {
  headings: TocHeading[];
  annotatedHtml: string;
} {
  const headings: TocHeading[] = [];
  if (!rawContent) {
    return { headings, annotatedHtml: '' };
  }

  let counter = 0;
  const annotatedHtml = rawContent.replace(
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
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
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


