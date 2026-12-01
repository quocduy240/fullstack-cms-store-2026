import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import {
  INITIAL_COMMENTS,
  INITIAL_MAGENTO_CATEGORIES,
  INITIAL_MAGENTO_COUPONS,
  INITIAL_MAGENTO_ORDERS,
  INITIAL_MAGENTO_PRODUCTS,
  INITIAL_MEDIA,
  INITIAL_POSTS,
  INITIAL_SITE_OPTIONS,
  INITIAL_SYNC_LOGS,
  INITIAL_TERMS,
} from './src/data/seedData';
import {
  MagentoCart,
  MagentoOrder,
  MagentoProduct,
  MagentoSyncLog,
  WPComment,
  WPMediaItem,
  WPPost,
  WPSiteOptions,
  WPTerm,
} from './src/types';
import {
  buildRssXml,
  buildSitemapXml,
  calculateCartTotals,
  DEFAULT_ADMIN_EMAIL,
  filterAndMaskPublicTrackedOrders,
  filterAndSortMagentoProducts,
  generateVietnameseSlug,
  isValidOrderTrackingQuery,
  resolveAuthoritativeOrderItems,
  sanitizeEditorialHtml,
  validateAdminCredentials,
  validateMediaUpload,
} from './src/utils/wpHelpers';
import {
  resolveRequestLocale,
  getApiMessage,
  localizeCategory,
  localizeProduct,
  localizePost,
  localizeTerm,
} from './src/i18n/bilingual';

export default defineConfig(() => {
  // In-memory simulation of Cloudflare D1, KV, and R2 for local preview on port 3000
  let d1Posts: WPPost[] = [...INITIAL_POSTS];
  let d1Terms: WPTerm[] = [...INITIAL_TERMS];
  let d1Comments: WPComment[] = [...INITIAL_COMMENTS];
  let d1Media: WPMediaItem[] = [...INITIAL_MEDIA];
  let d1Options: WPSiteOptions = { ...INITIAL_SITE_OPTIONS };
  let d1MagentoProducts: MagentoProduct[] = [...INITIAL_MAGENTO_PRODUCTS];
  let d1Orders: MagentoOrder[] = [...INITIAL_MAGENTO_ORDERS];
  let d1SyncLogs: MagentoSyncLog[] = [...INITIAL_SYNC_LOGS];

  const kvStore = new Map<string, string>();
  const r2Store = new Map<string, { buffer: Buffer; contentType: string; etag: string }>();

  const expectedAdminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const expectedAdminToken =
    process.env.ADMIN_TOKEN || crypto.randomBytes(16).toString('hex');

  function verifyBearerToken(authHeader?: string): boolean {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.slice(7).trim();
    if (token.length !== expectedAdminToken.length) return false;
    let mismatch = 0;
    for (let i = 0; i < token.length; i++) {
      mismatch |= token.charCodeAt(i) ^ expectedAdminToken.charCodeAt(i);
    }
    return mismatch === 0;
  }

  function recomputeTermCounts() {
    d1Terms = d1Terms.map((term) => {
      const count = d1Posts.filter(
        (p) =>
          p.status === 'publish' &&
          p.post_type === 'post' &&
          (p.categories.some((c) => c.id === term.id) || p.tags.some((t) => t.id === term.id))
      ).length;
      return { ...term, count };
    });
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'cloudflare-wordpress-worker-local-simulator',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (!req.url) return next();

            const url = new URL(req.url, 'http://localhost:3000');
            const pathname = url.pathname;
            const method = req.method || 'GET';

            const isApiOrXml =
              pathname.startsWith('/api/') ||
              pathname === '/sitemap.xml' ||
              pathname === '/rss.xml';

            if (!isApiOrXml) {
              return next();
            }

            const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
            let allowedOrigin = 'http://localhost:3000';
            if (reqOrigin) {
              try {
                const parsed = new URL(reqOrigin);
                if (
                  parsed.hostname === 'localhost' ||
                  parsed.hostname === '127.0.0.1' ||
                  parsed.hostname.endsWith('.run.app')
                ) {
                  allowedOrigin = reqOrigin;
                }
              } catch {
                allowedOrigin = 'http://localhost:3000';
              }
            }
            res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('X-Frame-Options', 'SAMEORIGIN');
            res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

            if (method === 'OPTIONS') {
              res.statusCode = 200;
              res.end();
              return;
            }

            const sendJson = (data: unknown, status = 200) => {
              res.statusCode = status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(data));
            };

            const readRawBody = (): Promise<Buffer> =>
              new Promise((resolve, reject) => {
                const chunks: Buffer[] = [];
                req.on('data', (chunk) =>
                  chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
                );
                req.on('end', () => resolve(Buffer.concat(chunks)));
                req.on('error', reject);
              });

            try {
              // Sitemap & RSS XML
              if (pathname === '/sitemap.xml' && method === 'GET') {
                const xml = buildSitemapXml('http://localhost:3000', d1Posts);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/xml; charset=utf-8');
                res.end(xml);
                return;
              }

              if (pathname === '/rss.xml' && method === 'GET') {
                const xml = buildRssXml('http://localhost:3000', d1Options, d1Posts);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
                res.end(xml);
                return;
              }

              const authHeader = req.headers['authorization'];
              const isAuthed = verifyBearerToken(
                typeof authHeader === 'string' ? authHeader : undefined
              );

              if (pathname === '/api/auth/verify' && method === 'POST') {
                const rawBuf = await readRawBody();
                let body: Record<string, unknown> = {};
                if (rawBuf.length > 0) {
                  try {
                    body = JSON.parse(rawBuf.toString('utf-8')) as Record<string, unknown>;
                  } catch {
                    body = {};
                  }
                }
                const headerToken =
                  typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
                    ? authHeader.slice(7).trim()
                    : '';
                const email = String(body.email || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
                const useServerEnvBootstrap = Boolean(body.use_server_env_token);
                const password =
                  useServerEnvBootstrap && email === expectedAdminEmail.trim().toLowerCase()
                    ? expectedAdminToken
                    : String(body.password || headerToken || '');

                const check = validateAdminCredentials({
                  email,
                  password,
                  expectedEmail: expectedAdminEmail,
                  expectedToken: expectedAdminToken,
                });

                return check.valid
                  ? sendJson({
                      success: true,
                      email: check.email,
                      session_token: expectedAdminToken,
                    })
                  : sendJson(
                      { success: false, error: check.error || 'Sai thông tin đăng nhập Admin' },
                      401
                    );
              }

              const isPublicCustomerMutation =
                (pathname === '/api/wp/comments' && method === 'POST') ||
                pathname.startsWith('/api/magento/cart') ||
                (pathname === '/api/orders' && method === 'POST');

              const requiresAdmin =
                pathname.startsWith('/api/admin/') ||
                pathname === '/api/upload' ||
                pathname === '/api/webhooks/magento' ||
                (['POST', 'PUT', 'DELETE'].includes(method) && !isPublicCustomerMutation);

              if (requiresAdmin && !isAuthed) {
                return sendJson(
                  { success: false, error: 'Unauthorized: Yêu cầu Bearer ADMIN_TOKEN hợp lệ' },
                  401
                );
              }

              // ==============================================================
              // PUBLIC WORDPRESS APIs
              // ==============================================================

              const reqLang = resolveRequestLocale(
                url.searchParams.get('lang'),
                typeof req.headers['accept-language'] === 'string'
                  ? req.headers['accept-language']
                  : undefined
              );

              if (pathname === '/api/wp/posts' && method === 'GET') {
                const page = Math.max(1, Number(url.searchParams.get('page') || 1));
                const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 20)));
                const categorySlug = (url.searchParams.get('category') || '').trim();
                const tagSlug = (url.searchParams.get('tag') || '').trim();
                const search = (url.searchParams.get('search') || '').trim().toLowerCase();
                const postType = (url.searchParams.get('post_type') || 'post').trim();

                let list = d1Posts
                  .filter((p) => p.status === 'publish')
                  .map((p) => localizePost(p, reqLang));
                if (postType !== 'all') {
                  list = list.filter((p) => p.post_type === postType);
                }
                if (categorySlug) {
                  list = list.filter((p) => p.categories.some((c) => c.slug === categorySlug));
                }
                if (tagSlug) {
                  list = list.filter((p) => p.tags.some((t) => t.slug === tagSlug));
                }
                if (search) {
                  list = list.filter(
                    (p) =>
                      p.title.toLowerCase().includes(search) ||
                      p.excerpt.toLowerCase().includes(search) ||
                      p.content.toLowerCase().includes(search)
                  );
                }

                const total = list.length;
                const totalPages = Math.max(1, Math.ceil(total / limit));
                const paginated = list.slice((page - 1) * limit, page * limit);
                const payload = {
                  locale: reqLang,
                  data: paginated,
                  meta: { total, page, limit, totalPages },
                };

                return sendJson({ source: 'D1_DATABASE', ...payload });
              }

              if (pathname.startsWith('/api/wp/posts/') && method === 'GET') {
                const slug = decodeURIComponent(pathname.replace('/api/wp/posts/', '').trim());
                const found = d1Posts.find((p) => p.slug === slug);
                if (!found) {
                  return sendJson({ error: getApiMessage('post_not_found', reqLang) }, 404);
                }

                // Increment view_count on D1
                found.view_count = (found.view_count || 0) + 1;
                kvStore.delete('wp:cache:posts:default');

                const approvedComments = d1Comments.filter(
                  (c) => c.post_id === found.id && c.status === 'approved'
                );

                const primaryCatSlug = found.categories[0]?.slug;
                const otherPublished = d1Posts.filter(
                  (p) => p.status === 'publish' && p.post_type === 'post' && p.id !== found.id
                );
                const related = primaryCatSlug
                  ? otherPublished
                      .filter((p) => p.categories.some((c) => c.slug === primaryCatSlug))
                      .slice(0, 3)
                  : otherPublished.slice(0, 3);

                return sendJson({
                  source: 'D1_DATABASE',
                  locale: reqLang,
                  data: localizePost(found, reqLang),
                  comments: approvedComments,
                  related: (related.length > 0 ? related : otherPublished.slice(0, 3)).map((p) =>
                    localizePost(p, reqLang)
                  ),
                });
              }

              if (pathname === '/api/wp/taxonomies' && method === 'GET') {
                recomputeTermCounts();
                const categories = d1Terms
                  .filter((t) => t.taxonomy === 'category')
                  .map((t) => localizeTerm(t, reqLang));
                const tags = d1Terms
                  .filter((t) => t.taxonomy === 'tag')
                  .map((t) => localizeTerm(t, reqLang));
                const payload = { locale: reqLang, categories, tags };
                return sendJson({ source: 'D1_DATABASE', ...payload });
              }

              if (pathname === '/api/wp/settings' && method === 'GET') {
                const cached = kvStore.get('wp:cache:settings');
                if (cached) {
                  return sendJson({ source: 'KV_CACHE', data: JSON.parse(cached) });
                }
                kvStore.set('wp:cache:settings', JSON.stringify(d1Options));
                return sendJson({ source: 'D1_DATABASE', data: d1Options });
              }

              if (pathname === '/api/wp/comments' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (body.honeypot) {
                  return sendJson({ error: 'Phát hiện spam tự động' }, 400);
                }
                if (
                  !body.post_id ||
                  !body.author_name?.trim() ||
                  !body.author_email?.trim() ||
                  !body.content?.trim()
                ) {
                  return sendJson(
                    { error: 'Vui lòng điền đầy đủ Họ tên, Email và Nội dung bình luận' },
                    400
                  );
                }

                const targetPost = d1Posts.find((p) => p.id === Number(body.post_id));
                const nextId =
                  d1Comments.length > 0 ? Math.max(...d1Comments.map((c) => c.id)) + 1 : 1;

                const cleanAuthor = String(body.author_name).replace(/<[^>]+>/g, '').trim();
                const cleanComment = String(body.content).replace(/<[^>]+>/g, '').trim();
                const textLower = cleanComment.toLowerCase();
                const isSpam =
                  textLower.includes('casino') ||
                  textLower.includes('viagra') ||
                  (textLower.match(/https?:\/\//g) || []).length > 2;

                const newComment: WPComment = {
                  id: nextId,
                  post_id: Number(body.post_id),
                  post_title: targetPost?.title || `Bài viết #${body.post_id}`,
                  post_slug: targetPost?.slug || '',
                  author_name: cleanAuthor,
                  author_email: String(body.author_email).trim(),
                  content: cleanComment,
                  status: isSpam ? 'spam' : 'pending',
                  created_at: new Date().toISOString(),
                };
                d1Comments.unshift(newComment);

                return sendJson(
                  {
                    success: true,
                    status: newComment.status,
                    message:
                      'Bình luận của bạn đã được gửi thành công và đang chờ Ban biên tập phê duyệt.',
                    data: newComment,
                  },
                  201
                );
              }

              // ==============================================================
              // ADMIN CMS APIs
              // ==============================================================

              if (pathname === '/api/admin/posts' && method === 'GET') {
                return sendJson({ source: 'D1_DATABASE', data: d1Posts });
              }

              if (pathname === '/api/admin/posts' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.title?.trim()) {
                  return sendJson({ error: 'Tiêu đề không được để trống' }, 400);
                }

                const nextId = d1Posts.length > 0 ? Math.max(...d1Posts.map((p) => p.id)) + 1 : 1;
                let finalSlug =
                  generateVietnameseSlug(body.slug || body.title) || `bai-viet-${nextId}`;
                if (d1Posts.some((p) => p.slug === finalSlug)) {
                  finalSlug = `${finalSlug}-${nextId}`;
                }

                const catIds: number[] = Array.isArray(body.category_ids)
                  ? body.category_ids.map(Number)
                  : [];
                const tagIds: number[] = Array.isArray(body.tag_ids)
                  ? body.tag_ids.map(Number)
                  : [];

                const categories = d1Terms.filter(
                  (t) => t.taxonomy === 'category' && catIds.includes(t.id)
                );
                const tags = d1Terms.filter((t) => t.taxonomy === 'tag' && tagIds.includes(t.id));

                const nowIso = new Date().toISOString();
                const newPost: WPPost = {
                  id: nextId,
                  title: String(body.title).trim(),
                  slug: finalSlug,
                  excerpt: String(body.excerpt || '').trim(),
                  content: sanitizeEditorialHtml(String(body.content || '')),
                  featured_image: String(
                    body.featured_image ||
                      '/src/assets/images/hero_flagship_interior_1796113302047.jpg'
                  ),
                  post_type: body.post_type === 'page' ? 'page' : 'post',
                  status: body.status || 'publish',
                  author_name: String(body.author_name || 'Ban Biên Tập Aurelia'),
                  view_count: 1,
                  seo_title: String(body.seo_title || body.title).trim(),
                  seo_description: String(body.seo_description || body.excerpt || '').trim(),
                  published_at: nowIso,
                  created_at: nowIso,
                  updated_at: nowIso,
                  categories,
                  tags,
                };

                d1Posts.unshift(newPost);
                recomputeTermCounts();
                kvStore.clear();
                return sendJson({ success: true, id: nextId, slug: finalSlug, data: newPost }, 201);
              }

              if (pathname.startsWith('/api/admin/posts/') && method === 'PUT') {
                const id = Number(pathname.replace('/api/admin/posts/', ''));
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!id || !body.title?.trim()) {
                  return sendJson({ error: 'Thiếu ID hoặc tiêu đề bài viết' }, 400);
                }

                const finalSlug =
                  generateVietnameseSlug(body.slug || body.title) || `bai-viet-${id}`;

                const catIds: number[] | undefined = Array.isArray(body.category_ids)
                  ? body.category_ids.map(Number)
                  : undefined;
                const tagIds: number[] | undefined = Array.isArray(body.tag_ids)
                  ? body.tag_ids.map(Number)
                  : undefined;

                d1Posts = d1Posts.map((p) => {
                  if (p.id !== id) return p;
                  return {
                    ...p,
                    title: String(body.title).trim(),
                    slug: finalSlug,
                    excerpt: String(body.excerpt ?? p.excerpt),
                    content: sanitizeEditorialHtml(String(body.content ?? p.content)),
                    featured_image: String(body.featured_image ?? p.featured_image),
                    post_type: body.post_type || p.post_type,
                    status: body.status || p.status,
                    author_name: String(body.author_name || p.author_name),
                    seo_title: String(body.seo_title ?? p.seo_title),
                    seo_description: String(body.seo_description ?? p.seo_description),
                    updated_at: new Date().toISOString(),
                    categories: catIds
                      ? d1Terms.filter((t) => t.taxonomy === 'category' && catIds.includes(t.id))
                      : p.categories,
                    tags: tagIds
                      ? d1Terms.filter((t) => t.taxonomy === 'tag' && tagIds.includes(t.id))
                      : p.tags,
                  };
                });

                recomputeTermCounts();
                kvStore.clear();
                return sendJson({ success: true, slug: finalSlug });
              }

              if (pathname.startsWith('/api/admin/posts/') && method === 'DELETE') {
                const id = Number(pathname.replace('/api/admin/posts/', ''));
                d1Posts = d1Posts.filter((p) => p.id !== id);
                d1Comments = d1Comments.filter((c) => c.post_id !== id);
                recomputeTermCounts();
                kvStore.clear();
                return sendJson({ success: true });
              }

              if (pathname === '/api/admin/terms' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.name?.trim()) {
                  return sendJson({ error: 'Thiếu tên chuyên mục hoặc thẻ' }, 400);
                }

                const nextId = d1Terms.length > 0 ? Math.max(...d1Terms.map((t) => t.id)) + 1 : 1;
                const finalSlug =
                  generateVietnameseSlug(body.slug || body.name) || `term-${nextId}`;

                const newTerm: WPTerm = {
                  id: nextId,
                  name: String(body.name).trim(),
                  slug: finalSlug,
                  taxonomy: body.taxonomy === 'tag' ? 'tag' : 'category',
                  description: String(body.description || '').trim(),
                  count: 0,
                };
                d1Terms.push(newTerm);
                kvStore.clear();
                return sendJson({ success: true, data: newTerm, slug: finalSlug }, 201);
              }

              if (pathname.startsWith('/api/admin/terms/') && method === 'DELETE') {
                const id = Number(pathname.replace('/api/admin/terms/', ''));
                d1Terms = d1Terms.filter((t) => t.id !== id);
                d1Posts = d1Posts.map((p) => ({
                  ...p,
                  categories: p.categories.filter((c) => c.id !== id),
                  tags: p.tags.filter((t) => t.id !== id),
                }));
                kvStore.clear();
                return sendJson({ success: true });
              }

              if (pathname === '/api/admin/comments' && method === 'GET') {
                return sendJson({ data: d1Comments });
              }

              if (pathname.startsWith('/api/admin/comments/') && method === 'PUT') {
                const id = Number(pathname.replace('/api/admin/comments/', ''));
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                d1Comments = d1Comments.map((c) =>
                  c.id === id ? { ...c, status: body.status || c.status } : c
                );
                return sendJson({ success: true });
              }

              if (pathname.startsWith('/api/admin/comments/') && method === 'DELETE') {
                const id = Number(pathname.replace('/api/admin/comments/', ''));
                d1Comments = d1Comments.filter((c) => c.id !== id);
                return sendJson({ success: true });
              }

              if (pathname === '/api/admin/media' && method === 'GET') {
                return sendJson({ data: d1Media });
              }

              if ((pathname === '/api/admin/media' || pathname === '/api/upload') && method === 'POST') {
                const raw = await readRawBody();
                const contentTypeHeader = String(req.headers['content-type'] || '');

                let fileBuffer = raw;
                let fileMime = 'image/jpeg';
                let originalName = `upload-${Date.now()}.jpg`;
                let ext = 'jpg';

                if (contentTypeHeader.includes('multipart/form-data')) {
                  const boundaryMatch = contentTypeHeader.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
                  const boundary = boundaryMatch ? boundaryMatch[1] || boundaryMatch[2] : '';
                  if (boundary) {
                    const boundaryBytes = Buffer.from(`--${boundary}`);
                    const startIdx = raw.indexOf(boundaryBytes);
                    if (startIdx !== -1) {
                      const headerEndIdx = raw.indexOf(Buffer.from('\r\n\r\n'), startIdx);
                      if (headerEndIdx !== -1) {
                        const partHeader = raw.subarray(startIdx, headerEndIdx).toString('utf-8');
                        const filenameMatch = partHeader.match(/filename="([^"]+)"/i);
                        if (filenameMatch && filenameMatch[1]) {
                          originalName = filenameMatch[1];
                          ext = originalName.split('.').pop() || 'jpg';
                        }
                        const mimeMatch = partHeader.match(/Content-Type:\s*([^\r\n]+)/i);
                        if (mimeMatch && mimeMatch[1]) {
                          fileMime = mimeMatch[1].trim();
                        }
                        const dataStart = headerEndIdx + 4;
                        const nextBoundaryIdx = raw.indexOf(
                          Buffer.from(`\r\n--${boundary}`),
                          dataStart
                        );
                        if (nextBoundaryIdx !== -1) {
                          fileBuffer = raw.subarray(dataStart, nextBoundaryIdx);
                        }
                      }
                    }
                  }
                }

                const validation = validateMediaUpload({
                  fileName: originalName,
                  mimeType: fileMime,
                  byteLength: fileBuffer.byteLength,
                });
                if (!validation.valid) {
                  return sendJson({ error: validation.error }, 400);
                }

                const fileKey = `uploads/${Date.now()}-${crypto.randomUUID()}.${validation.safeExt}`;
                const fileUrl = `/api/files/${fileKey}`;

                r2Store.set(fileKey, {
                  buffer: fileBuffer,
                  contentType: fileMime,
                  etag: `"${crypto.createHash('md5').update(fileBuffer).digest('hex')}"`,
                });

                const nextId = d1Media.length > 0 ? Math.max(...d1Media.map((m) => m.id)) + 1 : 1;
                const newMedia: WPMediaItem = {
                  id: nextId,
                  file_name: validation.safeName,
                  file_key: fileKey,
                  file_url: fileUrl,
                  file_type: fileMime,
                  file_size: fileBuffer.byteLength,
                  alt_text: validation.safeName.replace(/\.[^.]+$/, ''),
                  created_at: new Date().toISOString(),
                };
                d1Media.unshift(newMedia);

                return sendJson(
                  {
                    success: true,
                    id: nextId,
                    key: fileKey,
                    url: fileUrl,
                    data: newMedia,
                  },
                  201
                );
              }

              if (pathname.startsWith('/api/admin/media/') && method === 'DELETE') {
                const id = Number(pathname.replace('/api/admin/media/', ''));
                const target = d1Media.find((m) => m.id === id);
                if (target && !target.file_key.startsWith('seed/')) {
                  r2Store.delete(target.file_key);
                }
                d1Media = d1Media.filter((m) => m.id !== id);
                return sendJson({ success: true });
              }

              if (pathname === '/api/admin/settings' && method === 'PUT') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                d1Options = {
                  site_title: String(body.site_title || d1Options.site_title),
                  site_tagline: String(body.site_tagline ?? d1Options.site_tagline),
                  site_logo: String(body.site_logo ?? d1Options.site_logo),
                  navigation_menu: Array.isArray(body.navigation_menu)
                    ? body.navigation_menu
                    : d1Options.navigation_menu,
                  header_script: String(body.header_script ?? d1Options.header_script),
                  footer_script: String(body.footer_script ?? d1Options.footer_script),
                };
                kvStore.clear();
                return sendJson({ success: true, data: d1Options });
              }

              // ==============================================================
              // MAGENTO HEADLESS COMMERCE & SALES MANAGEMENT APIs
              // ==============================================================

              if (pathname === '/api/magento/categories' && method === 'GET') {
                const categoriesWithCounts = INITIAL_MAGENTO_CATEGORIES.map((cat) =>
                  localizeCategory(
                    {
                      ...cat,
                      product_count:
                        cat.id === 'all'
                          ? d1MagentoProducts.length
                          : d1MagentoProducts.filter((p) => p.category_id === cat.id).length,
                    },
                    reqLang
                  )
                );
                return sendJson({
                  source: 'MAGENTO_GRAPHQL_EDGE',
                  locale: reqLang,
                  data: categoriesWithCounts,
                });
              }

              if (pathname === '/api/magento/products' && method === 'GET') {
                const search = (url.searchParams.get('search') || '').trim();
                const categoryId = (url.searchParams.get('category_id') || 'all').trim();
                const sort = (url.searchParams.get('sort') || 'newest').trim();
                const page = Math.max(1, Number(url.searchParams.get('page') || 1));

                const cacheKey = `magento:cache:products:${reqLang}:${categoryId}:${sort}:${search.toLowerCase()}:${page}`;
                const cached = kvStore.get(cacheKey);
                if (cached) {
                  return sendJson({ source: 'KV_CACHE', ...JSON.parse(cached) });
                }

                const localizedList = d1MagentoProducts.map((p) => localizeProduct(p, reqLang));
                const filtered = filterAndSortMagentoProducts(localizedList, {
                  search,
                  categoryId,
                  sort,
                });

                const payload = {
                  locale: reqLang,
                  data: filtered,
                  coupons: INITIAL_MAGENTO_COUPONS,
                  pagination: { page, total: filtered.length },
                };
                kvStore.set(cacheKey, JSON.stringify(payload));
                return sendJson({ source: 'D1_MAGENTO_CATALOG', ...payload });
              }

              if (pathname === '/api/magento/cart' && method === 'POST') {
                const raw = await readRawBody();
                let body: { cart_id?: string } = {};
                if (raw.length > 0) {
                  try {
                    body = JSON.parse(raw.toString('utf-8'));
                  } catch {
                    body = {};
                  }
                }
                const cartId = body.cart_id || `m2-cart-${crypto.randomUUID().slice(0, 8)}`;
                const existing = kvStore.get(`magento:cart:${cartId}`);
                if (existing) {
                  return sendJson({ data: JSON.parse(existing) });
                }
                const emptyCart: MagentoCart = {
                  cart_id: cartId,
                  items: [],
                  coupon_code: null,
                  subtotal_amount: 0,
                  discount_amount: 0,
                  total_amount: 0,
                };
                kvStore.set(`magento:cart:${cartId}`, JSON.stringify(emptyCart));
                return sendJson({ data: emptyCart }, 201);
              }

              if (pathname === '/api/magento/cart/coupon' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                const resolved = resolveAuthoritativeOrderItems(
                  body.items || [],
                  d1MagentoProducts
                );
                const authoritativeItems = resolved.valid ? resolved.items : [];
                const totals = calculateCartTotals(
                  authoritativeItems,
                  body.coupon_code || null,
                  INITIAL_MAGENTO_COUPONS
                );
                if (totals.coupon_error) {
                  return sendJson(
                    { success: false, error: totals.coupon_error, ...totals },
                    400
                  );
                }
                return sendJson({ success: true, ...totals });
              }

              if (pathname === '/api/orders' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');

                if (
                  !body.customer_name?.trim() ||
                  !body.customer_phone?.trim() ||
                  !body.shipping_address?.trim() ||
                  !Array.isArray(body.items) ||
                  body.items.length === 0
                ) {
                  return sendJson(
                    { error: 'Vui lòng điền đầy đủ Họ tên, Số điện thoại, Địa chỉ và Sản phẩm.' },
                    400
                  );
                }

                const resolved = resolveAuthoritativeOrderItems(body.items, d1MagentoProducts);
                if (!resolved.valid) {
                  return sendJson({ error: resolved.error }, 400);
                }

                const totals = calculateCartTotals(
                  resolved.items,
                  body.coupon_code,
                  INITIAL_MAGENTO_COUPONS
                );
                const nextId =
                  d1Orders.length > 0 ? Math.max(...d1Orders.map((o) => o.id)) + 1 : 1;
                const orderCode = `AUR-2026-${8800 + nextId}`;
                const nowIso = new Date().toISOString();

                const newOrder: MagentoOrder = {
                  id: nextId,
                  order_code: orderCode,
                  customer_name: String(body.customer_name).replace(/<[^>]+>/g, '').trim(),
                  customer_phone: String(body.customer_phone).replace(/<[^>]+>/g, '').trim(),
                  customer_email: String(body.customer_email || '').replace(/<[^>]+>/g, '').trim(),
                  shipping_address: String(body.shipping_address).replace(/<[^>]+>/g, '').trim(),
                  payment_method: body.payment_method === 'VIETQR' ? 'VIETQR' : 'COD',
                  coupon_code: totals.applied_coupon,
                  subtotal_amount: totals.subtotal_amount,
                  discount_amount: totals.discount_amount,
                  total_amount: totals.total_amount,
                  status: 'pending',
                  items: resolved.items,
                  notes: String(body.notes || '').replace(/<[^>]+>/g, '').trim(),
                  created_at: nowIso,
                  updated_at: nowIso,
                };

                // Decrement product stock quantities in D1 catalog
                for (const item of newOrder.items) {
                  d1MagentoProducts = d1MagentoProducts.map((p) => {
                    if (p.sku === item.sku) {
                      const nextQty = Math.max(0, p.stock_qty - item.qty);
                      return {
                        ...p,
                        stock_qty: nextQty,
                        stock_status: nextQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
                      };
                    }
                    return p;
                  });
                }

                d1Orders = [newOrder, ...d1Orders];
                kvStore.clear();

                return sendJson(
                  {
                    success: true,
                    order_code: orderCode,
                    total_amount: totals.total_amount,
                    payment_method: newOrder.payment_method,
                    data: newOrder,
                  },
                  201
                );
              }

              if (pathname === '/api/orders/track' && method === 'GET') {
                const q = (url.searchParams.get('query') || '').trim();
                if (!isValidOrderTrackingQuery(q)) {
                  return sendJson(
                    {
                      error:
                        'Vui lòng nhập đầy đủ Mã đơn hàng (VD: AUR-2026-8801) hoặc Số điện thoại hợp lệ (10 chữ số).',
                      data: [],
                    },
                    400
                  );
                }
                const matched = filterAndMaskPublicTrackedOrders(d1Orders, q);
                return sendJson({ data: matched });
              }

              if (pathname === '/api/webhooks/magento' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                const sku = String(body.sku || 'ALL-SKUS').trim().toUpperCase();
                const eventType = String(body.event_type || 'catalog.product.realtime_sync');

                if (body.sku && (body.price !== undefined || body.stock_qty !== undefined)) {
                  d1MagentoProducts = d1MagentoProducts.map((p) => {
                    if (p.sku.toUpperCase() === sku) {
                      const nextQty =
                        body.stock_qty !== undefined ? Number(body.stock_qty) : p.stock_qty;
                      const nextPrice =
                        body.price !== undefined ? Number(body.price) : p.price;
                      return {
                        ...p,
                        price: nextPrice,
                        stock_qty: nextQty,
                        stock_status: nextQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
                      };
                    }
                    return p;
                  });
                }

                kvStore.clear();
                const nextLogId =
                  d1SyncLogs.length > 0 ? Math.max(...d1SyncLogs.map((l) => l.id)) + 1 : 1;
                const summaryPayload =
                  body.payload ||
                  `Magento GraphQL Webhook (${sku}): Đã đồng bộ giá/tồn kho về D1 và xóa toàn bộ KV Edge Cache.`;

                const newLog: MagentoSyncLog = {
                  id: nextLogId,
                  event_type: eventType,
                  sku,
                  payload: summaryPayload,
                  cache_purged: true,
                  created_at: new Date().toISOString(),
                };
                d1SyncLogs = [newLog, ...d1SyncLogs];

                return sendJson({
                  success: true,
                  sku,
                  cache_purged: true,
                  message: summaryPayload,
                  log: newLog,
                });
              }

              if (pathname === '/api/admin/orders' && method === 'GET') {
                return sendJson({ data: d1Orders });
              }

              if (pathname === '/api/admin/orders' && method === 'PUT') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.order_code || !body.status) {
                  return sendJson({ error: 'Thiếu mã đơn hàng hoặc trạng thái mới' }, 400);
                }

                d1Orders = d1Orders.map((o) =>
                  o.order_code === body.order_code
                    ? { ...o, status: body.status, updated_at: new Date().toISOString() }
                    : o
                );
                return sendJson({
                  success: true,
                  order_code: body.order_code,
                  status: body.status,
                });
              }

              if (pathname === '/api/admin/products' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.sku?.trim() || !body.name?.trim()) {
                  return sendJson({ error: 'Vui lòng nhập mã SKU và Tên sản phẩm' }, 400);
                }

                const sku = String(body.sku).trim().toUpperCase();
                const stockQty = Number(body.stock_qty ?? 10);
                const nextId =
                  d1MagentoProducts.length > 0
                    ? Math.max(...d1MagentoProducts.map((p) => p.id)) + 1
                    : 1;

                const newProd: MagentoProduct = {
                  id: nextId,
                  sku,
                  name: String(body.name).trim(),
                  category_id: String(body.category_id || 'living'),
                  category_name: String(body.category_name || 'Kiến Trúc & Nội Thất'),
                  price: Number(body.price || 10000000),
                  original_price: Number(body.original_price || body.price || 12000000),
                  stock_qty: stockQty,
                  stock_status: stockQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
                  image_url: String(
                    body.image_url || '/src/assets/images/product_desk_lamp_1796113306639.jpg'
                  ),
                  short_description: String(body.short_description || ''),
                  specs: body.specs || { 'Chất liệu': 'Chế tác thủ công chuẩn Atelier' },
                  is_new: true,
                };

                d1MagentoProducts = [newProd, ...d1MagentoProducts];
                kvStore.clear();
                return sendJson({ success: true, data: newProd }, 201);
              }

              if (pathname.startsWith('/api/admin/products/') && method === 'PUT') {
                const sku = decodeURIComponent(
                  pathname.replace('/api/admin/products/', '')
                ).toUpperCase();
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');

                d1MagentoProducts = d1MagentoProducts.map((p) => {
                  if (p.sku.toUpperCase() === sku) {
                    const nextQty =
                      body.stock_qty !== undefined ? Number(body.stock_qty) : p.stock_qty;
                    const nextPrice =
                      body.price !== undefined ? Number(body.price) : p.price;
                    const nextOriginalPrice =
                      body.original_price !== undefined
                        ? Number(body.original_price)
                        : p.original_price;
                    return {
                      ...p,
                      name: body.name ? String(body.name) : p.name,
                      price: nextPrice,
                      original_price: nextOriginalPrice,
                      stock_qty: nextQty,
                      stock_status: nextQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
                      image_url: body.image_url ? String(body.image_url) : p.image_url,
                      short_description:
                        body.short_description !== undefined
                          ? String(body.short_description)
                          : p.short_description,
                    };
                  }
                  return p;
                });

                kvStore.clear();
                return sendJson({ success: true, sku });
              }

              if (pathname.startsWith('/api/admin/products/') && method === 'DELETE') {
                const sku = decodeURIComponent(
                  pathname.replace('/api/admin/products/', '')
                ).toUpperCase();
                d1MagentoProducts = d1MagentoProducts.filter((p) => p.sku.toUpperCase() !== sku);
                kvStore.clear();
                return sendJson({ success: true, sku });
              }

              if (pathname === '/api/admin/sync-logs' && method === 'GET') {
                return sendJson({ data: d1SyncLogs });
              }

              if (pathname.startsWith('/api/files/') && method === 'GET') {
                const fileKey = pathname.replace('/api/files/', '');
                const obj = r2Store.get(fileKey);
                if (!obj) return sendJson({ error: 'Không tìm thấy file trên R2' }, 404);

                res.statusCode = 200;
                res.setHeader('Content-Type', obj.contentType);
                res.setHeader('ETag', obj.etag);
                res.setHeader('Cache-Control', 'public, max-age=86400');
                res.end(obj.buffer);
                return;
              }

              return sendJson({ error: 'API route not found' }, 404);
            } catch (err: unknown) {
              const message = err instanceof Error ? err.message : 'Server Error';
              return sendJson({ success: false, error: message }, 500);
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
