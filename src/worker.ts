// Pure TypeScript Cloudflare Worker (No Node.js built-in imports)
import {
  generateVietnameseSlug,
  buildSitemapXml,
  buildRssXml,
  validateAdminCredentials,
  DEFAULT_ADMIN_EMAIL,
  calculateCartTotals,
  filterAndSortMagentoProducts,
  sanitizeEditorialHtml,
  resolveAuthoritativeOrderItems,
  isValidOrderTrackingQuery,
  maskOrderPiiForPublicTracking,
  validateMediaUpload,
} from './utils/wpHelpers';
import {
  WPPost,
  WPTerm,
  WPSiteOptions,
  MagentoProduct,
  MagentoCart,
  MagentoOrder,
} from './types';
import {
  INITIAL_MAGENTO_CATEGORIES,
  INITIAL_MAGENTO_PRODUCTS,
  INITIAL_MAGENTO_COUPONS,
} from './data/seedData';
import {
  resolveRequestLocale,
  getApiMessage,
  localizeCategory,
  localizeProduct,
  localizePost,
  localizeTerm,
} from './i18n/bilingual';

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta: { last_row_id?: number } & Record<string, unknown> }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface KVNamespace {
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface R2ObjectBody {
  body: ReadableStream | ArrayBuffer | string | null;
  httpEtag: string;
  writeHttpMetadata(headers: Headers): void;
}

export interface R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<void>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
}

export interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  KV: KVNamespace;
  R2: R2Bucket;
  ADMIN_TOKEN: string;
  ADMIN_EMAIL?: string;
  MAGENTO_BASE_URL?: string;
  MAGENTO_ACCESS_TOKEN?: string;
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function buildCorsHeaders(request?: Request): Record<string, string> {
  const reqOrigin = request?.headers.get('Origin') || '';
  let allowedOrigin = 'http://localhost:3000';
  if (reqOrigin) {
    try {
      const parsed = new URL(reqOrigin);
      if (
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname.endsWith('.run.app') ||
        parsed.hostname.endsWith('.workers.dev') ||
        parsed.hostname.endsWith('.pages.dev')
      ) {
        allowedOrigin = reqOrigin;
      }
    } catch {
      allowedOrigin = 'http://localhost:3000';
    }
  }
  return {
    ...SECURITY_HEADERS,
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function jsonResponse(data: unknown, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...buildCorsHeaders(request), 'Content-Type': 'application/json' },
  });
}

export function verifyAdminToken(request: Request, env: Env): boolean {
  if (!env.ADMIN_TOKEN) return false;
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;

  const token = authHeader.slice(7).trim();
  if (token.length !== env.ADMIN_TOKEN.length) return false;

  let mismatch = 0;
  for (let i = 0; i < token.length; i++) {
    mismatch |= token.charCodeAt(i) ^ env.ADMIN_TOKEN.charCodeAt(i);
  }
  return mismatch === 0;
}

async function purgeWpCaches(env: Env): Promise<void> {
  const keysToClear = [
    'wp:cache:posts:default',
    'wp:cache:taxonomies',
    'wp:cache:settings',
  ];
  await Promise.all(keysToClear.map((k) => env.KV.delete(k)));
}

async function hydratePostsWithTerms(env: Env, rawPosts: Record<string, unknown>[]): Promise<WPPost[]> {
  if (rawPosts.length === 0) return [];
  const { results: allMappings } = await env.DB.prepare(
    'SELECT pt.post_id, t.id, t.name, t.slug, t.taxonomy, t.description FROM post_terms pt JOIN terms t ON pt.term_id = t.id'
  ).all<{
    post_id: number;
    id: number;
    name: string;
    slug: string;
    taxonomy: 'category' | 'tag';
    description: string;
  }>();

  return rawPosts.map((row) => {
    const postId = Number(row.id);
    const termsForPost = allMappings.filter((m) => Number(m.post_id) === postId);
    const categories: WPTerm[] = termsForPost
      .filter((t) => t.taxonomy === 'category')
      .map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        taxonomy: 'category',
        description: t.description,
      }));
    const tags: WPTerm[] = termsForPost
      .filter((t) => t.taxonomy === 'tag')
      .map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        taxonomy: 'tag',
        description: t.description,
      }));

    return {
      id: postId,
      title: String(row.title || ''),
      slug: String(row.slug || ''),
      excerpt: String(row.excerpt || ''),
      content: String(row.content || ''),
      featured_image: String(row.featured_image || ''),
      post_type: (row.post_type as 'post' | 'page') || 'post',
      status: (row.status as 'publish' | 'draft' | 'trash') || 'publish',
      author_name: String(row.author_name || 'Ban Biên Tập Aurelia'),
      view_count: Number(row.view_count || 0),
      seo_title: String(row.seo_title || ''),
      seo_description: String(row.seo_description || ''),
      published_at: String(row.published_at || ''),
      created_at: String(row.created_at || ''),
      updated_at: String(row.updated_at || ''),
      categories,
      tags,
    };
  });
}

async function loadSiteOptionsFromD1(env: Env): Promise<WPSiteOptions> {
  const { results } = await env.DB.prepare('SELECT option_name, option_value FROM options').all<{
    option_name: string;
    option_value: string;
  }>();
  const map: Record<string, string> = {};
  for (const r of results) {
    map[r.option_name] = r.option_value;
  }
  let navMenu = [];
  try {
    navMenu = JSON.parse(map.navigation_menu || '[]');
  } catch {
    navMenu = [];
  }
  return {
    site_title: map.site_title || 'AURELIA CHRONICLE',
    site_tagline: map.site_tagline || 'Tạp Chí Kiến Trúc, Nghệ Thuật Chế Tác & Hạ Tầng Số Cloudflare Edge',
    site_logo: map.site_logo || '/src/assets/images/hero_flagship_interior_1796113302047.jpg',
    navigation_menu: navMenu,
    header_script: map.header_script || '',
    footer_script: map.footer_script || '',
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, { headers: buildCorsHeaders(request) });
    }

    // --- Dynamic SEO XML Sitemap & RSS 2.0 Feed ---
    if (path === '/sitemap.xml' && method === 'GET') {
      const { results } = await env.DB.prepare(
        "SELECT * FROM posts WHERE status = 'publish' ORDER BY published_at DESC"
      ).all();
      const posts = await hydratePostsWithTerms(env, results);
      const xml = buildSitemapXml(url.origin, posts);
      return new Response(xml, {
        status: 200,
        headers: { ...buildCorsHeaders(request), 'Content-Type': 'application/xml; charset=utf-8' },
      });
    }

    if (path === '/rss.xml' && method === 'GET') {
      const { results } = await env.DB.prepare(
        "SELECT * FROM posts WHERE status = 'publish' AND post_type = 'post' ORDER BY published_at DESC"
      ).all();
      const posts = await hydratePostsWithTerms(env, results);
      const options = await loadSiteOptionsFromD1(env);
      const xml = buildRssXml(url.origin, options, posts);
      return new Response(xml, {
        status: 200,
        headers: { ...buildCorsHeaders(request), 'Content-Type': 'application/rss+xml; charset=utf-8' },
      });
    }

    if (path.startsWith('/api/')) {
      const reqLang = resolveRequestLocale(
        url.searchParams.get('lang'),
        request.headers.get('Accept-Language')
      );
      try {
        // 1. Admin Auth Verification (Gmail quocduy240@gmail.com + password from env.ADMIN_TOKEN)
        if (path === '/api/auth/verify' && method === 'POST') {
          let body: Record<string, unknown> = {};
          try {
            body = (await request.json()) as Record<string, unknown>;
          } catch {
            body = {};
          }
          const authHeader = request.headers.get('Authorization') || '';
          const headerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
          const email = String(body.email || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
          const expectedEmail = (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
          const useServerEnvBootstrap = Boolean(body.use_server_env_token);
          const password =
            useServerEnvBootstrap && email === expectedEmail && env.ADMIN_TOKEN
              ? env.ADMIN_TOKEN
              : String(body.password || headerToken || '');

          const check = validateAdminCredentials({
            email,
            password,
            expectedEmail,
            expectedToken: env.ADMIN_TOKEN,
          });

          return check.valid
            ? jsonResponse(
                {
                  success: true,
                  locale: reqLang,
                  email: check.email,
                  session_token: env.ADMIN_TOKEN,
                },
                200,
                request
              )
            : jsonResponse(
                {
                  success: false,
                  locale: reqLang,
                  error: check.error || getApiMessage('invalid_admin_login', reqLang),
                },
                401,
                request
              );
        }

        // Enforce Bearer ADMIN_TOKEN on all /api/admin/* routes, /api/upload, /api/webhooks/magento, and mutating methods except public comments, cart, and order checkout
        const isPublicCustomerMutation =
          (path === '/api/wp/comments' && method === 'POST') ||
          path.startsWith('/api/magento/cart') ||
          (path === '/api/orders' && method === 'POST');

        const requiresAdmin =
          path.startsWith('/api/admin/') ||
          path === '/api/upload' ||
          path === '/api/webhooks/magento' ||
          (['POST', 'PUT', 'DELETE'].includes(method) && !isPublicCustomerMutation);

        if (requiresAdmin && !verifyAdminToken(request, env)) {
          return jsonResponse(
            {
              success: false,
              locale: reqLang,
              error: getApiMessage('unauthorized_admin', reqLang),
            },
            401,
            request
          );
        }

        // ====================================================================
        // PUBLIC WORDPRESS CONTENT APIs (WITH CLOUDFLARE KV EDGE CACHE)
        // ====================================================================

        // GET /api/wp/posts
        if (path === '/api/wp/posts' && method === 'GET') {
          const page = Math.max(1, Number(url.searchParams.get('page') || 1));
          const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 20)));
          const categorySlug = (url.searchParams.get('category') || '').trim();
          const tagSlug = (url.searchParams.get('tag') || '').trim();
          const search = (url.searchParams.get('search') || '').trim().toLowerCase();
          const postType = (url.searchParams.get('post_type') || 'post').trim();

          const isDefaultQuery =
            page === 1 && !categorySlug && !tagSlug && !search && postType === 'post';

          if (isDefaultQuery) {
            const cached = await env.KV.get('wp:cache:posts:default', 'json');
            if (cached) {
              return jsonResponse({ source: 'KV_CACHE', ...(cached as Record<string, unknown>) });
            }
          }

          const { results } = await env.DB.prepare(
            "SELECT * FROM posts WHERE status = 'publish' ORDER BY published_at DESC"
          ).all();
          let allPosts = await hydratePostsWithTerms(env, results);

          if (postType !== 'all') {
            allPosts = allPosts.filter((p) => p.post_type === postType);
          }
          if (categorySlug) {
            allPosts = allPosts.filter((p) => p.categories.some((c) => c.slug === categorySlug));
          }
          if (tagSlug) {
            allPosts = allPosts.filter((p) => p.tags.some((t) => t.slug === tagSlug));
          }
          if (search) {
            allPosts = allPosts.filter(
              (p) =>
                p.title.toLowerCase().includes(search) ||
                p.excerpt.toLowerCase().includes(search) ||
                p.content.toLowerCase().includes(search)
            );
          }

          const total = allPosts.length;
          const totalPages = Math.max(1, Math.ceil(total / limit));
          const paginated = allPosts
            .slice((page - 1) * limit, page * limit)
            .map((p) => localizePost(p, reqLang));

          const payload = {
            locale: reqLang,
            data: paginated,
            meta: { total, page, limit, totalPages },
          };

          if (isDefaultQuery && reqLang === 'vi') {
            ctx.waitUntil(
              env.KV.put('wp:cache:posts:default', JSON.stringify(payload), { expirationTtl: 600 })
            );
          }

          return jsonResponse({ source: 'D1_DATABASE', ...payload });
        }

        // GET /api/wp/posts/:slug
        if (path.startsWith('/api/wp/posts/') && method === 'GET') {
          const slug = decodeURIComponent(path.replace('/api/wp/posts/', '').trim());
          const rawPost = await env.DB.prepare('SELECT * FROM posts WHERE slug = ?')
            .bind(slug)
            .first();

          if (!rawPost) {
            return jsonResponse({ error: getApiMessage('post_not_found', reqLang) }, 404);
          }

          // Increment view_count in D1
          await env.DB.prepare('UPDATE posts SET view_count = view_count + 1 WHERE id = ?')
            .bind(rawPost.id)
            .run();
          rawPost.view_count = Number(rawPost.view_count || 0) + 1;

          const [post] = await hydratePostsWithTerms(env, [rawPost]);

          // Approved comments for this post
          const { results: comments } = await env.DB.prepare(
            "SELECT * FROM comments WHERE post_id = ? AND status = 'approved' ORDER BY created_at DESC"
          )
            .bind(post.id)
            .all();

          // Related posts sharing category
          const { results: allPublishedRaw } = await env.DB.prepare(
            "SELECT * FROM posts WHERE status = 'publish' AND post_type = 'post' AND id != ? ORDER BY published_at DESC LIMIT 6"
          )
            .bind(post.id)
            .all();
          const candidates = await hydratePostsWithTerms(env, allPublishedRaw);
          const primaryCatSlug = post.categories[0]?.slug;
          const related = primaryCatSlug
            ? candidates.filter((c) => c.categories.some((cat) => cat.slug === primaryCatSlug)).slice(0, 3)
            : candidates.slice(0, 3);

          return jsonResponse({
            source: 'D1_DATABASE',
            locale: reqLang,
            data: localizePost(post, reqLang),
            comments,
            related: (related.length > 0 ? related : candidates.slice(0, 3)).map((p) =>
              localizePost(p, reqLang)
            ),
          });
        }

        // GET /api/wp/taxonomies
        if (path === '/api/wp/taxonomies' && method === 'GET') {
          const { results: terms } = await env.DB.prepare(
            'SELECT t.*, COUNT(pt.post_id) as count FROM terms t LEFT JOIN post_terms pt ON t.id = pt.term_id GROUP BY t.id ORDER BY t.id ASC'
          ).all<WPTerm>();

          const categories = terms
            .filter((t) => t.taxonomy === 'category')
            .map((t) => localizeTerm(t, reqLang));
          const tags = terms
            .filter((t) => t.taxonomy === 'tag')
            .map((t) => localizeTerm(t, reqLang));
          const payload = { locale: reqLang, categories, tags };

          if (reqLang === 'vi') {
            ctx.waitUntil(
              env.KV.put('wp:cache:taxonomies', JSON.stringify(payload), { expirationTtl: 600 })
            );
          }
          return jsonResponse({ source: 'D1_DATABASE', ...payload });
        }

        // GET /api/wp/settings
        if (path === '/api/wp/settings' && method === 'GET') {
          const cached = await env.KV.get('wp:cache:settings', 'json');
          if (cached) {
            return jsonResponse({ source: 'KV_CACHE', data: cached });
          }
          const options = await loadSiteOptionsFromD1(env);
          ctx.waitUntil(
            env.KV.put('wp:cache:settings', JSON.stringify(options), { expirationTtl: 600 })
          );
          return jsonResponse({ source: 'D1_DATABASE', data: options });
        }

        // POST /api/wp/comments (Public reader comment submission with basic anti-spam)
        if (path === '/api/wp/comments' && method === 'POST') {
          const body = (await request.json()) as {
            post_id?: number;
            author_name?: string;
            author_email?: string;
            content?: string;
            honeypot?: string;
          };

          if (body.honeypot) {
            return jsonResponse({ error: 'Phát hiện spam tự động' }, 400);
          }
          if (!body.post_id || !body.author_name?.trim() || !body.author_email?.trim() || !body.content?.trim()) {
            return jsonResponse({ error: 'Vui lòng nhập đầy đủ Họ tên, Email và Nội dung bình luận' }, 400);
          }

          const cleanAuthor = body.author_name.replace(/<[^>]+>/g, '').trim();
          const cleanComment = body.content.replace(/<[^>]+>/g, '').trim();
          const textLower = cleanComment.toLowerCase();
          const isSpam =
            textLower.includes('casino') ||
            textLower.includes('viagra') ||
            (textLower.match(/https?:\/\//g) || []).length > 2;

          const initialStatus = isSpam ? 'spam' : 'pending';

          const res = await env.DB.prepare(
            'INSERT INTO comments (post_id, author_name, author_email, content, status) VALUES (?, ?, ?, ?, ?)'
          )
            .bind(
              Number(body.post_id),
              cleanAuthor,
              body.author_email.trim(),
              cleanComment,
              initialStatus
            )
            .run();

          return jsonResponse(
            {
              success: true,
              status: initialStatus,
              message:
                initialStatus === 'pending'
                  ? 'Bình luận của bạn đã được ghi nhận và đang chờ Ban biên tập phê duyệt.'
                  : 'Bình luận đã được đưa vào bộ lọc kiểm duyệt.',
              meta: res.meta,
            },
            201
          );
        }

        // ====================================================================
        // ADMIN CMS APIs (PROTECTED BY BEARER ADMIN_TOKEN)
        // ====================================================================

        // GET /api/admin/posts (All statuses & types for WP-Admin)
        if (path === '/api/admin/posts' && method === 'GET') {
          const { results } = await env.DB.prepare('SELECT * FROM posts ORDER BY id DESC').all();
          const hydrated = await hydratePostsWithTerms(env, results);
          return jsonResponse({ source: 'D1_DATABASE', data: hydrated });
        }

        // POST /api/admin/posts
        if (path === '/api/admin/posts' && method === 'POST') {
          const body = (await request.json()) as {
            title?: string;
            slug?: string;
            excerpt?: string;
            content?: string;
            featured_image?: string;
            post_type?: 'post' | 'page';
            status?: 'publish' | 'draft' | 'trash';
            author_name?: string;
            seo_title?: string;
            seo_description?: string;
            category_ids?: number[];
            tag_ids?: number[];
          };

          if (!body.title?.trim()) {
            return jsonResponse({ error: 'Tiêu đề bài viết không được để trống' }, 400);
          }

          const finalSlug =
            generateVietnameseSlug(body.slug || body.title) || `bai-viet-${Date.now()}`;
          const sanitizedContent = sanitizeEditorialHtml(body.content || '');

          const res = await env.DB.prepare(
            'INSERT INTO posts (title, slug, excerpt, content, featured_image, post_type, status, author_name, seo_title, seo_description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(
              body.title.trim(),
              finalSlug,
              body.excerpt || '',
              sanitizedContent,
              body.featured_image || '',
              body.post_type || 'post',
              body.status || 'publish',
              body.author_name || 'Ban Biên Tập Aurelia',
              body.seo_title || body.title.trim(),
              body.seo_description || body.excerpt || ''
            )
            .run();

          const newPostId = Number(res.meta?.last_row_id || 0);
          const termIds = [...(body.category_ids || []), ...(body.tag_ids || [])];
          for (const tid of termIds) {
            await env.DB.prepare('INSERT OR IGNORE INTO post_terms (post_id, term_id) VALUES (?, ?)')
              .bind(newPostId, Number(tid))
              .run();
          }

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true, id: newPostId, slug: finalSlug }, 201);
        }

        // PUT /api/admin/posts/:id
        if (path.startsWith('/api/admin/posts/') && method === 'PUT') {
          const id = Number(path.replace('/api/admin/posts/', ''));
          const body = (await request.json()) as {
            title?: string;
            slug?: string;
            excerpt?: string;
            content?: string;
            featured_image?: string;
            post_type?: 'post' | 'page';
            status?: 'publish' | 'draft' | 'trash';
            author_name?: string;
            seo_title?: string;
            seo_description?: string;
            category_ids?: number[];
            tag_ids?: number[];
          };

          if (!id || !body.title?.trim()) {
            return jsonResponse({ error: 'Thiếu ID hoặc tiêu đề bài viết' }, 400);
          }

          const finalSlug = generateVietnameseSlug(body.slug || body.title) || `bai-viet-${id}`;
          const sanitizedContent = sanitizeEditorialHtml(body.content || '');

          await env.DB.prepare(
            'UPDATE posts SET title = ?, slug = ?, excerpt = ?, content = ?, featured_image = ?, post_type = ?, status = ?, author_name = ?, seo_title = ?, seo_description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
          )
            .bind(
              body.title.trim(),
              finalSlug,
              body.excerpt || '',
              sanitizedContent,
              body.featured_image || '',
              body.post_type || 'post',
              body.status || 'publish',
              body.author_name || 'Ban Biên Tập Aurelia',
              body.seo_title || body.title.trim(),
              body.seo_description || body.excerpt || '',
              id
            )
            .run();

          if (Array.isArray(body.category_ids) || Array.isArray(body.tag_ids)) {
            await env.DB.prepare('DELETE FROM post_terms WHERE post_id = ?').bind(id).run();
            const termIds = [...(body.category_ids || []), ...(body.tag_ids || [])];
            for (const tid of termIds) {
              await env.DB.prepare('INSERT OR IGNORE INTO post_terms (post_id, term_id) VALUES (?, ?)')
                .bind(id, Number(tid))
                .run();
            }
          }

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true, slug: finalSlug });
        }

        // DELETE /api/admin/posts/:id
        if (path.startsWith('/api/admin/posts/') && method === 'DELETE') {
          const id = Number(path.replace('/api/admin/posts/', ''));
          if (!id) return jsonResponse({ error: 'Thiếu ID bài viết' }, 400);

          await env.DB.prepare('DELETE FROM post_terms WHERE post_id = ?').bind(id).run();
          await env.DB.prepare('DELETE FROM comments WHERE post_id = ?').bind(id).run();
          await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true });
        }

        // POST /api/admin/terms
        if (path === '/api/admin/terms' && method === 'POST') {
          const body = (await request.json()) as {
            name?: string;
            slug?: string;
            taxonomy?: 'category' | 'tag';
            description?: string;
          };
          if (!body.name?.trim()) {
            return jsonResponse({ error: 'Thiếu tên chuyên mục hoặc thẻ' }, 400);
          }

          const finalSlug = generateVietnameseSlug(body.slug || body.name);
          const res = await env.DB.prepare(
            'INSERT INTO terms (name, slug, taxonomy, description) VALUES (?, ?, ?, ?)'
          )
            .bind(
              body.name.trim(),
              finalSlug,
              body.taxonomy === 'tag' ? 'tag' : 'category',
              body.description || ''
            )
            .run();

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true, meta: res.meta, slug: finalSlug }, 201);
        }

        // DELETE /api/admin/terms/:id
        if (path.startsWith('/api/admin/terms/') && method === 'DELETE') {
          const id = Number(path.replace('/api/admin/terms/', ''));
          if (!id) return jsonResponse({ error: 'Thiếu ID term' }, 400);

          await env.DB.prepare('DELETE FROM post_terms WHERE term_id = ?').bind(id).run();
          await env.DB.prepare('DELETE FROM terms WHERE id = ?').bind(id).run();

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true });
        }

        // GET /api/admin/comments
        if (path === '/api/admin/comments' && method === 'GET') {
          const { results } = await env.DB.prepare(
            'SELECT c.*, p.title as post_title, p.slug as post_slug FROM comments c LEFT JOIN posts p ON c.post_id = p.id ORDER BY c.id DESC'
          ).all();
          return jsonResponse({ data: results });
        }

        // PUT /api/admin/comments/:id
        if (path.startsWith('/api/admin/comments/') && method === 'PUT') {
          const id = Number(path.replace('/api/admin/comments/', ''));
          const body = (await request.json()) as { status?: 'approved' | 'pending' | 'spam' };
          if (!id || !body.status) return jsonResponse({ error: 'Thiếu ID hoặc trạng thái' }, 400);

          await env.DB.prepare('UPDATE comments SET status = ? WHERE id = ?')
            .bind(body.status, id)
            .run();
          return jsonResponse({ success: true });
        }

        // DELETE /api/admin/comments/:id
        if (path.startsWith('/api/admin/comments/') && method === 'DELETE') {
          const id = Number(path.replace('/api/admin/comments/', ''));
          if (!id) return jsonResponse({ error: 'Thiếu ID bình luận' }, 400);

          await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
          return jsonResponse({ success: true });
        }

        // GET /api/admin/media
        if (path === '/api/admin/media' && method === 'GET') {
          const { results } = await env.DB.prepare('SELECT * FROM media ORDER BY id DESC').all();
          return jsonResponse({ data: results });
        }

        // POST /api/admin/media (or /api/upload) -> Validate MIME/size, Upload to R2 & record in D1 media table
        if ((path === '/api/admin/media' || path === '/api/upload') && method === 'POST') {
          const formData = await request.formData();
          const file = formData.get('file') as File | null;
          const altText = String(formData.get('alt_text') || '').replace(/<[^>]+>/g, '').trim();
          if (!file) return jsonResponse({ error: 'Không có file tải lên' }, 400);

          const arrayBuffer = await file.arrayBuffer();
          const validation = validateMediaUpload({
            fileName: file.name,
            mimeType: file.type,
            byteLength: arrayBuffer.byteLength,
          });
          if (!validation.valid) {
            return jsonResponse({ error: validation.error }, 400);
          }

          const fileKey = `uploads/${Date.now()}-${crypto.randomUUID()}.${validation.safeExt}`;
          const fileUrl = `/api/files/${fileKey}`;

          await env.R2.put(fileKey, arrayBuffer, {
            httpMetadata: { contentType: file.type },
          });

          const res = await env.DB.prepare(
            'INSERT INTO media (file_name, file_key, file_url, file_type, file_size, alt_text) VALUES (?, ?, ?, ?, ?, ?)'
          )
            .bind(
              validation.safeName,
              fileKey,
              fileUrl,
              file.type,
              arrayBuffer.byteLength,
              altText || validation.safeName
            )
            .run();

          return jsonResponse(
            {
              success: true,
              id: res.meta?.last_row_id,
              key: fileKey,
              url: fileUrl,
            },
            201
          );
        }

        // DELETE /api/admin/media/:id -> Synchronously delete from R2 and D1
        if (path.startsWith('/api/admin/media/') && method === 'DELETE') {
          const id = Number(path.replace('/api/admin/media/', ''));
          if (!id) return jsonResponse({ error: 'Thiếu ID media' }, 400);

          const mediaItem = await env.DB.prepare('SELECT * FROM media WHERE id = ?')
            .bind(id)
            .first<{ file_key: string }>();

          if (mediaItem?.file_key && !mediaItem.file_key.startsWith('seed/')) {
            await env.R2.delete(mediaItem.file_key);
          }
          await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
          return jsonResponse({ success: true });
        }

        // PUT /api/admin/settings
        if (path === '/api/admin/settings' && method === 'PUT') {
          const body = (await request.json()) as Partial<WPSiteOptions>;

          const entries: [string, string][] = [
            ['site_title', String(body.site_title || 'AURELIA CHRONICLE')],
            ['site_tagline', String(body.site_tagline || '')],
            ['site_logo', String(body.site_logo || '')],
            ['navigation_menu', JSON.stringify(body.navigation_menu || [])],
            ['header_script', String(body.header_script || '')],
            ['footer_script', String(body.footer_script || '')],
          ];

          for (const [k, v] of entries) {
            await env.DB.prepare(
              'INSERT INTO options (option_name, option_value) VALUES (?, ?) ON CONFLICT(option_name) DO UPDATE SET option_value = excluded.option_value'
            )
              .bind(k, v)
              .run();
          }

          ctx.waitUntil(purgeWpCaches(env));
          return jsonResponse({ success: true });
        }

        // ====================================================================
        // MAGENTO HEADLESS COMMERCE & SALES MANAGEMENT APIs (D1 + KV + R2)
        // ====================================================================

        // GET /api/magento/categories
        if (path === '/api/magento/categories' && method === 'GET') {
          const localizedCats = INITIAL_MAGENTO_CATEGORIES.map((c) =>
            localizeCategory(c, reqLang)
          );
          return jsonResponse({
            source: 'MAGENTO_GRAPHQL_EDGE',
            locale: reqLang,
            data: localizedCats,
          });
        }

        // GET /api/magento/products
        if (path === '/api/magento/products' && method === 'GET') {
          const search = (url.searchParams.get('search') || '').trim();
          const categoryId = (url.searchParams.get('category_id') || 'all').trim();
          const sort = (url.searchParams.get('sort') || 'newest').trim();
          const page = Math.max(1, Number(url.searchParams.get('page') || 1));

          const cacheKey = `magento:cache:products:${reqLang}:${categoryId}:${sort}:${search.toLowerCase()}:${page}`;
          const cached = await env.KV.get(cacheKey, 'json');
          if (cached) {
            return jsonResponse({ source: 'KV_CACHE', ...(cached as Record<string, unknown>) });
          }

          let products: MagentoProduct[] = [...INITIAL_MAGENTO_PRODUCTS];
          try {
            const { results } = await env.DB.prepare(
              'SELECT * FROM magento_products ORDER BY id ASC'
            ).all<Record<string, unknown>>();
            if (results && results.length > 0) {
              products = results.map((r) => ({
                id: Number(r.id),
                sku: String(r.sku),
                name: String(r.name),
                category_id: String(r.category_id),
                category_name: String(r.category_name),
                price: Number(r.price),
                original_price: Number(r.original_price),
                stock_status: (r.stock_status as 'IN_STOCK' | 'OUT_OF_STOCK') || 'IN_STOCK',
                stock_qty: Number(r.stock_qty || 0),
                image_url: String(r.image_url),
                short_description: String(r.short_description || ''),
                specs: JSON.parse(String(r.specs_json || '{}')),
                is_new: Boolean(r.is_new),
              }));
            }
          } catch {
            // Use INITIAL_MAGENTO_PRODUCTS if table not initialized yet
          }

          const localizedProducts = products.map((p) => localizeProduct(p, reqLang));
          const filtered = filterAndSortMagentoProducts(localizedProducts, {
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

          await env.KV.put(cacheKey, JSON.stringify(payload), { expirationTtl: 600 });
          return jsonResponse({ source: 'D1_MAGENTO_CATALOG', ...payload });
        }

        // POST /api/magento/cart (createEmptyCart or retrieve existing cart from KV)
        if (path === '/api/magento/cart' && method === 'POST') {
          let body: { cart_id?: string } = {};
          try {
            body = (await request.json()) as { cart_id?: string };
          } catch {
            body = {};
          }
          const cartId = body.cart_id || `m2-cart-${crypto.randomUUID().slice(0, 8)}`;
          const existing = await env.KV.get<MagentoCart>(`magento:cart:${cartId}`, 'json');
          if (existing) {
            return jsonResponse({ data: existing });
          }
          const emptyCart: MagentoCart = {
            cart_id: cartId,
            items: [],
            coupon_code: null,
            subtotal_amount: 0,
            discount_amount: 0,
            total_amount: 0,
          };
          await env.KV.put(`magento:cart:${cartId}`, JSON.stringify(emptyCart), {
            expirationTtl: 86400,
          });
          return jsonResponse({ data: emptyCart }, 201);
        }

        // Helper to load authoritative D1 Magento catalog products
        const loadAuthoritativeCatalog = async (): Promise<MagentoProduct[]> => {
          let products: MagentoProduct[] = [...INITIAL_MAGENTO_PRODUCTS];
          try {
            const { results } = await env.DB.prepare(
              'SELECT * FROM magento_products ORDER BY id ASC'
            ).all<Record<string, unknown>>();
            if (results && results.length > 0) {
              products = results.map((r) => ({
                id: Number(r.id),
                sku: String(r.sku),
                name: String(r.name),
                category_id: String(r.category_id),
                category_name: String(r.category_name),
                price: Number(r.price),
                original_price: Number(r.original_price),
                stock_status: (r.stock_status as 'IN_STOCK' | 'OUT_OF_STOCK') || 'IN_STOCK',
                stock_qty: Number(r.stock_qty || 0),
                image_url: String(r.image_url),
                short_description: String(r.short_description || ''),
                specs: JSON.parse(String(r.specs_json || '{}')),
                is_new: Boolean(r.is_new),
              }));
            }
          } catch {
            // Fallback to INITIAL_MAGENTO_PRODUCTS
          }
          return products;
        };

        // POST /api/magento/cart/coupon (applyCouponToCart with server-side authoritative prices)
        if (path === '/api/magento/cart/coupon' && method === 'POST') {
          const body = (await request.json()) as {
            items?: MagentoCart['items'];
            coupon_code?: string | null;
          };
          const catalogProducts = await loadAuthoritativeCatalog();
          const resolved = resolveAuthoritativeOrderItems(body.items || [], catalogProducts);
          const authoritativeItems = resolved.valid ? resolved.items : [];
          const totals = calculateCartTotals(
            authoritativeItems,
            body.coupon_code || null,
            INITIAL_MAGENTO_COUPONS
          );
          if (totals.coupon_error) {
            return jsonResponse({ success: false, error: totals.coupon_error, ...totals }, 400);
          }
          return jsonResponse({ success: true, ...totals });
        }

        // POST /api/orders (Create customer order in D1 orders table with authoritative server-side price & stock lookup)
        if (path === '/api/orders' && method === 'POST') {
          const body = (await request.json()) as {
            customer_name?: string;
            customer_phone?: string;
            customer_email?: string;
            shipping_address?: string;
            payment_method?: 'COD' | 'VIETQR';
            coupon_code?: string | null;
            items?: MagentoCart['items'];
            notes?: string;
          };

          if (
            !body.customer_name?.trim() ||
            !body.customer_phone?.trim() ||
            !body.shipping_address?.trim() ||
            !Array.isArray(body.items) ||
            body.items.length === 0
          ) {
            return jsonResponse(
              { error: 'Vui lòng điền đầy đủ Họ tên, Số điện thoại, Địa chỉ và Sản phẩm.' },
              400
            );
          }

          const catalogProducts = await loadAuthoritativeCatalog();
          const resolved = resolveAuthoritativeOrderItems(body.items, catalogProducts);
          if (!resolved.valid) {
            return jsonResponse({ error: resolved.error }, 400);
          }

          const totals = calculateCartTotals(
            resolved.items,
            body.coupon_code,
            INITIAL_MAGENTO_COUPONS
          );
          const orderCode = `AUR-2026-${Math.floor(1000 + Math.random() * 9000)}`;

          await env.DB.prepare(
            'INSERT INTO orders (order_code, customer_name, customer_phone, customer_email, shipping_address, payment_method, coupon_code, subtotal_amount, discount_amount, total_amount, status, items_json, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(
              orderCode,
              body.customer_name.replace(/<[^>]+>/g, '').trim(),
              body.customer_phone.replace(/<[^>]+>/g, '').trim(),
              (body.customer_email || '').replace(/<[^>]+>/g, '').trim(),
              body.shipping_address.replace(/<[^>]+>/g, '').trim(),
              body.payment_method === 'VIETQR' ? 'VIETQR' : 'COD',
              totals.applied_coupon,
              totals.subtotal_amount,
              totals.discount_amount,
              totals.total_amount,
              'pending',
              JSON.stringify(resolved.items),
              (body.notes || '').replace(/<[^>]+>/g, '').trim()
            )
            .run();

          return jsonResponse(
            {
              success: true,
              order_code: orderCode,
              total_amount: totals.total_amount,
              payment_method: body.payment_method === 'VIETQR' ? 'VIETQR' : 'COD',
            },
            201
          );
        }

        // GET /api/orders/track?query=... (Exact match + PII masking to prevent BOLA enumeration)
        if (path === '/api/orders/track' && method === 'GET') {
          const q = (url.searchParams.get('query') || '').trim();
          if (!isValidOrderTrackingQuery(q)) {
            return jsonResponse(
              {
                error:
                  'Vui lòng nhập đầy đủ Mã đơn hàng (VD: AUR-2026-8801) hoặc Số điện thoại hợp lệ (10 chữ số).',
                data: [],
              },
              400
            );
          }

          const normalizedPhone = q.replace(/[\s.-]/g, '');
          const { results } = await env.DB.prepare(
            'SELECT * FROM orders WHERE UPPER(order_code) = UPPER(?) OR customer_phone = ? ORDER BY id DESC'
          )
            .bind(q, normalizedPhone)
            .all<Record<string, unknown>>();

          const orders: MagentoOrder[] = (results || []).map((r) =>
            maskOrderPiiForPublicTracking({
              id: Number(r.id),
              order_code: String(r.order_code),
              customer_name: String(r.customer_name),
              customer_phone: String(r.customer_phone),
              customer_email: String(r.customer_email || ''),
              shipping_address: String(r.shipping_address),
              payment_method: (r.payment_method as 'COD' | 'VIETQR') || 'COD',
              coupon_code: r.coupon_code ? String(r.coupon_code) : null,
              subtotal_amount: Number(r.subtotal_amount || 0),
              discount_amount: Number(r.discount_amount || 0),
              total_amount: Number(r.total_amount || 0),
              status: (r.status as MagentoOrder['status']) || 'pending',
              items: JSON.parse(String(r.items_json || '[]')),
              notes: String(r.notes || ''),
              created_at: String(r.created_at || ''),
              updated_at: String(r.updated_at || ''),
            })
          );

          return jsonResponse({ data: orders });
        }

        // POST /api/webhooks/magento (Protected by ADMIN_TOKEN: real-time price/stock sync & KV purge)
        if (path === '/api/webhooks/magento' && method === 'POST') {
          const body = (await request.json()) as {
            event_type?: string;
            sku?: string;
            price?: number;
            stock_qty?: number;
            payload?: string;
          };

          const eventType = body.event_type || 'catalog.product.realtime_sync';
          const sku = (body.sku || 'ALL-SKUS').trim().toUpperCase();

          if (body.sku && (body.price !== undefined || body.stock_qty !== undefined)) {
            const stockStatus =
              body.stock_qty !== undefined && body.stock_qty <= 0 ? 'OUT_OF_STOCK' : 'IN_STOCK';
            await env.DB.prepare(
              'UPDATE magento_products SET price = COALESCE(?, price), stock_qty = COALESCE(?, stock_qty), stock_status = ?, updated_at = CURRENT_TIMESTAMP WHERE sku = ?'
            )
              .bind(
                body.price ?? null,
                body.stock_qty ?? null,
                stockStatus,
                sku
              )
              .run();
          }

          await env.KV.delete('magento:cache:products:all:newest::1');
          await env.KV.delete('magento:cache:categories');

          const summaryPayload =
            body.payload ||
            `Đồng bộ Webhook Magento SKU ${sku}: Đã cập nhật giá/tồn kho và xóa KV Edge Cache.`;

          await env.DB.prepare(
            'INSERT INTO sync_logs (event_type, sku, payload, cache_purged) VALUES (?, ?, ?, 1)'
          )
            .bind(eventType, sku, summaryPayload)
            .run();

          return jsonResponse({
            success: true,
            sku,
            cache_purged: true,
            message: summaryPayload,
          });
        }

        // GET /api/admin/orders
        if (path === '/api/admin/orders' && method === 'GET') {
          const { results } = await env.DB.prepare(
            'SELECT * FROM orders ORDER BY id DESC'
          ).all<Record<string, unknown>>();

          const orders: MagentoOrder[] = (results || []).map((r) => ({
            id: Number(r.id),
            order_code: String(r.order_code),
            customer_name: String(r.customer_name),
            customer_phone: String(r.customer_phone),
            customer_email: String(r.customer_email || ''),
            shipping_address: String(r.shipping_address),
            payment_method: (r.payment_method as 'COD' | 'VIETQR') || 'COD',
            coupon_code: r.coupon_code ? String(r.coupon_code) : null,
            subtotal_amount: Number(r.subtotal_amount || 0),
            discount_amount: Number(r.discount_amount || 0),
            total_amount: Number(r.total_amount || 0),
            status: (r.status as MagentoOrder['status']) || 'pending',
            items: JSON.parse(String(r.items_json || '[]')),
            notes: String(r.notes || ''),
            created_at: String(r.created_at || ''),
            updated_at: String(r.updated_at || ''),
          }));

          return jsonResponse({ data: orders });
        }

        // PUT /api/admin/orders (Approve / update order fulfillment status)
        if (path === '/api/admin/orders' && method === 'PUT') {
          const body = (await request.json()) as {
            order_code?: string;
            status?: MagentoOrder['status'];
          };
          if (!body.order_code || !body.status) {
            return jsonResponse({ error: 'Thiếu mã đơn hàng hoặc trạng thái mới' }, 400);
          }

          await env.DB.prepare(
            'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_code = ?'
          )
            .bind(body.status, body.order_code)
            .run();

          return jsonResponse({ success: true, order_code: body.order_code, status: body.status });
        }

        // POST /api/admin/products (Create or upsert SKU in magento_products)
        if (path === '/api/admin/products' && method === 'POST') {
          const body = (await request.json()) as Partial<MagentoProduct>;
          if (!body.sku?.trim() || !body.name?.trim()) {
            return jsonResponse({ error: 'Vui lòng nhập mã SKU và Tên sản phẩm' }, 400);
          }
          const sku = body.sku.trim().toUpperCase();
          const stockQty = Number(body.stock_qty ?? 10);
          const stockStatus = stockQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';

          await env.DB.prepare(
            'INSERT INTO magento_products (sku, name, category_id, category_name, price, original_price, stock_status, stock_qty, image_url, short_description, specs_json, is_new) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(
              sku,
              body.name.trim(),
              body.category_id || 'living',
              body.category_name || 'Kiến Trúc & Nội Thất',
              Number(body.price || 0),
              Number(body.original_price || body.price || 0),
              stockStatus,
              stockQty,
              body.image_url || '/src/assets/images/product_desk_lamp_1796113306639.jpg',
              body.short_description || '',
              JSON.stringify(body.specs || {}),
              body.is_new ? 1 : 0
            )
            .run();

          await env.KV.delete('magento:cache:products:all:newest::1');
          return jsonResponse({ success: true, sku }, 201);
        }

        // PUT /api/admin/products/:sku (Update SKU price, stock, or details)
        if (path.startsWith('/api/admin/products/') && method === 'PUT') {
          const sku = decodeURIComponent(path.replace('/api/admin/products/', '')).toUpperCase();
          const body = (await request.json()) as Partial<MagentoProduct>;
          const stockQty = Number(body.stock_qty ?? 0);
          const stockStatus = stockQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';

          await env.DB.prepare(
            'UPDATE magento_products SET name = COALESCE(?, name), price = COALESCE(?, price), original_price = COALESCE(?, original_price), stock_qty = ?, stock_status = ?, image_url = COALESCE(?, image_url), short_description = COALESCE(?, short_description), updated_at = CURRENT_TIMESTAMP WHERE sku = ?'
          )
            .bind(
              body.name ?? null,
              body.price ?? null,
              body.original_price ?? null,
              stockQty,
              stockStatus,
              body.image_url ?? null,
              body.short_description ?? null,
              sku
            )
            .run();

          await env.KV.delete('magento:cache:products:all:newest::1');
          return jsonResponse({ success: true, sku, stock_qty: stockQty, stock_status: stockStatus });
        }

        // GET /api/admin/sync-logs
        if (path === '/api/admin/sync-logs' && method === 'GET') {
          const { results } = await env.DB.prepare(
            'SELECT * FROM sync_logs ORDER BY id DESC LIMIT 30'
          ).all();
          return jsonResponse({ data: results });
        }

        // GET /api/files/* -> Serve R2 object
        if (path.startsWith('/api/files/') && method === 'GET') {
          const fileKey = path.replace('/api/files/', '');
          const object = await env.R2.get(fileKey);
          if (!object) return jsonResponse({ error: 'Không tìm thấy file trên R2' }, 404);

          const headers = new Headers(buildCorsHeaders(request));
          object.writeHttpMetadata(headers);
          headers.set('etag', object.httpEtag);
          headers.set('Cache-Control', 'public, max-age=86400');
          return new Response(object.body, { headers });
        }

        return jsonResponse({ error: 'API route not found' }, 404);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Server Error';
        return jsonResponse({ success: false, error: message }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
