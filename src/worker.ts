// Pure TypeScript types for Cloudflare Worker without importing Node.js libraries
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta: Record<string, unknown> }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface KVNamespace {
  get<T = unknown>(key: string, type: "json"): Promise<T | null>;
  get(key: string, type?: "text"): Promise<string | null>;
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
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

export function verifyAdminToken(request: Request, env: Env): boolean {
  if (!env.ADMIN_TOKEN) return false;
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;

  const token = authHeader.slice(7).trim();
  if (token.length !== env.ADMIN_TOKEN.length) return false;

  let mismatch = 0;
  for (let i = 0; i < token.length; i++) {
    mismatch |= token.charCodeAt(i) ^ env.ADMIN_TOKEN.charCodeAt(i);
  }
  return mismatch === 0;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (path.startsWith("/api/")) {
      try {
        if (path === "/api/auth/verify" && method === "POST") {
          return verifyAdminToken(request, env)
            ? jsonResponse({ success: true })
            : jsonResponse({ success: false, error: "Sai Admin Token" }, 401);
        }

        // Allow public order checkout on POST /api/orders/checkout; all other POST, PUT, DELETE and /api/upload require Bearer <ADMIN_TOKEN>
        const isPublicCheckout = path === "/api/orders/checkout" && method === "POST";
        if ((["POST", "PUT", "DELETE"].includes(method) || path === "/api/upload") && !isPublicCheckout && !verifyAdminToken(request, env)) {
          return jsonResponse({ success: false, error: "Unauthorized" }, 401);
        }

        // --- ITEMS (CMS CATALOG) ---
        if (path === "/api/items" && method === "GET") {
          const cacheKey = "cache:items:all";
          const cached = await env.KV.get(cacheKey, "json");
          if (cached) return jsonResponse({ source: "KV_CACHE", data: cached });

          const { results } = await env.DB.prepare("SELECT * FROM items ORDER BY id DESC").all();
          ctx.waitUntil(env.KV.put(cacheKey, JSON.stringify(results), { expirationTtl: 300 }));
          return jsonResponse({ source: "D1_DATABASE", data: results });
        }

        if (path === "/api/items" && method === "POST") {
          const body = (await request.json()) as {
            title?: string;
            description?: string;
            image_url?: string;
            status?: string;
            sku?: string;
            category?: string;
            price?: number;
            cost_price?: number;
            stock?: number;
            featured?: number;
            specs?: string;
          };
          if (!body.title) return jsonResponse({ error: "Thiếu title" }, 400);

          const res = await env.DB.prepare(
            "INSERT INTO items (title, description, image_url, status, sku, category, price, cost_price, stock, featured, specs) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
            .bind(
              body.title,
              body.description || "",
              body.image_url || "",
              body.status || "active",
              body.sku || `AUR-${Date.now().toString().slice(-4)}`,
              body.category || "Nội Thất & Kiến Trúc",
              Number(body.price || 0),
              Number(body.cost_price || 0),
              Number(body.stock ?? 10),
              Number(body.featured || 0),
              body.specs || ""
            )
            .run();

          ctx.waitUntil(env.KV.delete("cache:items:all"));
          return jsonResponse({ success: true, meta: res.meta }, 201);
        }

        if (path === "/api/items" && method === "PUT") {
          const id = url.searchParams.get("id");
          const body = (await request.json()) as {
            title?: string;
            description?: string;
            image_url?: string;
            status?: string;
            sku?: string;
            category?: string;
            price?: number;
            cost_price?: number;
            stock?: number;
            featured?: number;
            specs?: string;
          };
          if (!id || !body.title) return jsonResponse({ error: "Thiếu id hoặc title" }, 400);

          await env.DB.prepare(
            "UPDATE items SET title = ?, description = ?, image_url = ?, status = ?, sku = ?, category = ?, price = ?, cost_price = ?, stock = ?, featured = ?, specs = ? WHERE id = ?"
          )
            .bind(
              body.title,
              body.description || "",
              body.image_url || "",
              body.status || "active",
              body.sku || "AUR-001",
              body.category || "Nội Thất & Kiến Trúc",
              Number(body.price || 0),
              Number(body.cost_price || 0),
              Number(body.stock ?? 10),
              Number(body.featured || 0),
              body.specs || "",
              id
            )
            .run();

          ctx.waitUntil(env.KV.delete("cache:items:all"));
          return jsonResponse({ success: true });
        }

        if (path === "/api/items" && method === "DELETE") {
          const id = url.searchParams.get("id");
          if (!id) return jsonResponse({ error: "Thiếu id" }, 400);

          await env.DB.prepare("DELETE FROM items WHERE id = ?").bind(id).run();
          ctx.waitUntil(env.KV.delete("cache:items:all"));
          return jsonResponse({ success: true });
        }

        // --- ORDERS (QUẢN LÝ ĐƠN HÀNG) ---
        if (path === "/api/orders" && method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM orders ORDER BY id DESC").all();
          return jsonResponse({ source: "D1_DATABASE", data: results });
        }

        if ((path === "/api/orders" || path === "/api/orders/checkout") && method === "POST") {
          const body = (await request.json()) as {
            order_code?: string;
            customer_name?: string;
            customer_phone?: string;
            customer_email?: string;
            shipping_address?: string;
            payment_method?: string;
            payment_status?: string;
            order_status?: string;
            items_json?: string;
            subtotal?: number;
            shipping_fee?: number;
            discount_amount?: number;
            tax_amount?: number;
            total_amount?: number;
            total_cogs?: number;
            note?: string;
          };

          if (!body.customer_name || !body.customer_phone || !body.shipping_address) {
            return jsonResponse({ error: "Thiếu thông tin khách hàng hoặc địa chỉ giao hàng" }, 400);
          }

          const orderCode = body.order_code || `ORD-${Date.now().toString().slice(-6)}`;
          const res = await env.DB.prepare(
            "INSERT INTO orders (order_code, customer_name, customer_phone, customer_email, shipping_address, payment_method, payment_status, order_status, items_json, subtotal, shipping_fee, discount_amount, tax_amount, total_amount, total_cogs, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
          )
            .bind(
              orderCode,
              body.customer_name,
              body.customer_phone,
              body.customer_email || "",
              body.shipping_address,
              body.payment_method || "COD",
              body.payment_status || "unpaid",
              body.order_status || "pending",
              body.items_json || "[]",
              Number(body.subtotal || 0),
              Number(body.shipping_fee || 0),
              Number(body.discount_amount || 0),
              Number(body.tax_amount || 0),
              Number(body.total_amount || 0),
              Number(body.total_cogs || 0),
              body.note || ""
            )
            .run();

          return jsonResponse({ success: true, order_code: orderCode, meta: res.meta }, 201);
        }

        if (path === "/api/orders" && method === "PUT") {
          const id = url.searchParams.get("id");
          const body = (await request.json()) as {
            order_status?: string;
            payment_status?: string;
            note?: string;
          };
          if (!id) return jsonResponse({ error: "Thiếu id đơn hàng" }, 400);

          await env.DB.prepare(
            "UPDATE orders SET order_status = COALESCE(?, order_status), payment_status = COALESCE(?, payment_status), note = COALESCE(?, note) WHERE id = ?"
          )
            .bind(body.order_status ?? null, body.payment_status ?? null, body.note ?? null, id)
            .run();

          return jsonResponse({ success: true });
        }

        if (path === "/api/orders" && method === "DELETE") {
          const id = url.searchParams.get("id");
          if (!id) return jsonResponse({ error: "Thiếu id đơn hàng" }, 400);

          await env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
          return jsonResponse({ success: true });
        }

        // --- ACCOUNTING LEDGER (SỔ CÁI KẾ TOÁN) ---
        if (path === "/api/ledger" && method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM ledger_entries ORDER BY id DESC").all();
          return jsonResponse({ source: "D1_DATABASE", data: results });
        }

        if (path === "/api/ledger" && method === "POST") {
          const body = (await request.json()) as {
            voucher_code?: string;
            entry_type?: string;
            category?: string;
            amount?: number;
            description?: string;
            reference_code?: string;
            payment_account?: string;
            entry_date?: string;
          };
          if (!body.description || !body.amount) {
            return jsonResponse({ error: "Thiếu diễn giải hoặc số tiền" }, 400);
          }

          const voucherCode = body.voucher_code || `PT-${Date.now().toString().slice(-6)}`;
          const res = await env.DB.prepare(
            "INSERT INTO ledger_entries (voucher_code, entry_type, category, amount, description, reference_code, payment_account, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
          )
            .bind(
              voucherCode,
              body.entry_type || "RECEIPT",
              body.category || "Doanh Thu Bán Hàng",
              Number(body.amount),
              body.description,
              body.reference_code || "",
              body.payment_account || "Ngân Hàng (ACB/VCB)",
              body.entry_date || new Date().toISOString().slice(0, 10)
            )
            .run();

          return jsonResponse({ success: true, voucher_code: voucherCode, meta: res.meta }, 201);
        }

        if (path === "/api/ledger" && method === "DELETE") {
          const id = url.searchParams.get("id");
          if (!id) return jsonResponse({ error: "Thiếu id bút toán" }, 400);

          await env.DB.prepare("DELETE FROM ledger_entries WHERE id = ?").bind(id).run();
          return jsonResponse({ success: true });
        }

        // --- R2 OBJECT STORAGE UPLOAD & SERVE ---
        if (path === "/api/upload" && method === "POST") {
          const formData = await request.formData();
          const file = formData.get("file") as File | null;
          if (!file) return jsonResponse({ error: "Không có file" }, 400);

          const ext = file.name.split(".").pop() || "bin";
          const fileKey = `uploads/${Date.now()}-${crypto.randomUUID()}.${ext}`;

          await env.R2.put(fileKey, await file.arrayBuffer(), {
            httpMetadata: { contentType: file.type || "application/octet-stream" },
          });

          return jsonResponse({ success: true, key: fileKey, url: `/api/files/${fileKey}` });
        }

        if (path.startsWith("/api/files/") && method === "GET") {
          const fileKey = path.replace("/api/files/", "");
          const object = await env.R2.get(fileKey);
          if (!object) return jsonResponse({ error: "Không tìm thấy file" }, 404);

          const headers = new Headers(CORS_HEADERS);
          object.writeHttpMetadata(headers);
          headers.set("etag", object.httpEtag);
          headers.set("Cache-Control", "public, max-age=86400");
          return new Response(object.body, { headers });
        }

        return jsonResponse({ error: "API route not found" }, 404);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Server Error";
        return jsonResponse({ success: false, error: message }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
