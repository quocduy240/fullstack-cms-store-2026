import { TocHeading, SeoAnalysisResult, WPPost, WPSiteOptions } from '../types';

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

