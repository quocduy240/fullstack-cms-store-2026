import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {INITIAL_ITEMS, INITIAL_LEDGER, INITIAL_ORDERS} from './src/data/seedData';
import {LedgerEntry, OrderRecord, ProductItem} from './src/types';

export default defineConfig(() => {
  // In-memory simulation of Cloudflare D1, KV, and R2 for local preview on port 3000
  let d1Items: ProductItem[] = [...INITIAL_ITEMS];
  let d1Orders: OrderRecord[] = [...INITIAL_ORDERS];
  let d1Ledger: LedgerEntry[] = [...INITIAL_LEDGER];
  const kvStore = new Map<string, string>();
  const r2Store = new Map<string, {buffer: Buffer; contentType: string; etag: string}>();

  const expectedAdminToken = process.env.ADMIN_TOKEN || 'admin2026';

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

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'cloudflare-worker-local-simulator',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (!req.url || !req.url.startsWith('/api/')) {
              return next();
            }

            const url = new URL(req.url, 'http://localhost:3000');
            const pathname = url.pathname;
            const method = req.method || 'GET';

            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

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
                req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
                req.on('end', () => resolve(Buffer.concat(chunks)));
                req.on('error', reject);
              });

            try {
              const authHeader = req.headers['authorization'];
              const isAuthed = verifyBearerToken(typeof authHeader === 'string' ? authHeader : undefined);

              if (pathname === '/api/auth/verify' && method === 'POST') {
                return isAuthed
                  ? sendJson({success: true})
                  : sendJson({success: false, error: 'Sai Admin Token (Mặc định: admin2026)'}, 401);
              }

              const isPublicCheckout = pathname === '/api/orders/checkout' && method === 'POST';
              if ((['POST', 'PUT', 'DELETE'].includes(method) || pathname === '/api/upload') && !isPublicCheckout && !isAuthed) {
                return sendJson({success: false, error: 'Unauthorized: Yêu cầu Bearer ADMIN_TOKEN hợp lệ'}, 401);
              }

              // --- /api/items (D1 + KV Cache) ---
              if (pathname === '/api/items' && method === 'GET') {
                const cacheKey = 'cache:items:all';
                const cached = kvStore.get(cacheKey);
                if (cached) {
                  return sendJson({source: 'KV_CACHE', data: JSON.parse(cached)});
                }
                const sorted = [...d1Items].sort((a, b) => b.id - a.id);
                kvStore.set(cacheKey, JSON.stringify(sorted));
                return sendJson({source: 'D1_DATABASE', data: sorted});
              }

              if (pathname === '/api/items' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.title) return sendJson({error: 'Thiếu title'}, 400);

                const nextId = d1Items.length > 0 ? Math.max(...d1Items.map((i) => i.id)) + 1 : 1;
                const newItem: ProductItem = {
                  id: nextId,
                  title: String(body.title),
                  description: String(body.description || ''),
                  image_url: String(body.image_url || '/src/assets/images/product_desk_lamp_1796113306639.jpg'),
                  status: (body.status as ProductItem['status']) || 'active',
                  sku: String(body.sku || `AUR-NEW-${nextId}`),
                  category: String(body.category || 'Nội Thất & Kiến Trúc'),
                  price: Number(body.price || 0),
                  cost_price: Number(body.cost_price || 0),
                  stock: Number(body.stock ?? 10),
                  featured: Number(body.featured ?? 0),
                  specs: String(body.specs || 'Tiêu chuẩn Flagship Aurelia'),
                  created_at: new Date().toISOString(),
                };
                d1Items.unshift(newItem);
                kvStore.delete('cache:items:all');
                return sendJson({success: true, data: newItem, meta: {last_row_id: nextId}}, 201);
              }

              if (pathname === '/api/items' && method === 'PUT') {
                const id = Number(url.searchParams.get('id'));
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!id || !body.title) return sendJson({error: 'Thiếu id hoặc title'}, 400);

                d1Items = d1Items.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        title: String(body.title),
                        description: String(body.description ?? item.description),
                        image_url: String(body.image_url || item.image_url),
                        status: (body.status as ProductItem['status']) || item.status,
                        sku: String(body.sku || item.sku),
                        category: String(body.category || item.category),
                        price: Number(body.price ?? item.price),
                        cost_price: Number(body.cost_price ?? item.cost_price),
                        stock: Number(body.stock ?? item.stock),
                        featured: Number(body.featured ?? item.featured),
                        specs: String(body.specs ?? item.specs),
                      }
                    : item
                );
                kvStore.delete('cache:items:all');
                return sendJson({success: true});
              }

              if (pathname === '/api/items' && method === 'DELETE') {
                const id = Number(url.searchParams.get('id'));
                if (!id) return sendJson({error: 'Thiếu id'}, 400);
                d1Items = d1Items.filter((item) => item.id !== id);
                kvStore.delete('cache:items:all');
                return sendJson({success: true});
              }

              // --- /api/orders (Quản Lý Đơn Hàng + Tự động hạch toán Sổ cái & Trừ kho) ---
              if (pathname === '/api/orders' && method === 'GET') {
                const sorted = [...d1Orders].sort((a, b) => b.id - a.id);
                return sendJson({source: 'D1_DATABASE', data: sorted});
              }

              if ((pathname === '/api/orders' || pathname === '/api/orders/checkout') && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.customer_name || !body.customer_phone || !body.shipping_address) {
                  return sendJson({error: 'Thiếu thông tin khách hàng hoặc địa chỉ nhận hàng'}, 400);
                }

                const nextId = d1Orders.length > 0 ? Math.max(...d1Orders.map((o) => o.id)) + 1 : 101;
                const orderCode = String(body.order_code || `ORD-${840200 + nextId}`);
                const paymentStatus = body.payment_status || (body.payment_method === 'BANK_TRANSFER' ? 'paid' : 'unpaid');

                const newOrder: OrderRecord = {
                  id: nextId,
                  order_code: orderCode,
                  customer_name: String(body.customer_name),
                  customer_phone: String(body.customer_phone),
                  customer_email: String(body.customer_email || ''),
                  shipping_address: String(body.shipping_address),
                  payment_method: body.payment_method || 'COD',
                  payment_status: paymentStatus,
                  order_status: body.order_status || 'pending',
                  items_json: typeof body.items_json === 'string' ? body.items_json : JSON.stringify(body.items_json || []),
                  subtotal: Number(body.subtotal || 0),
                  shipping_fee: Number(body.shipping_fee || 0),
                  discount_amount: Number(body.discount_amount || 0),
                  tax_amount: Number(body.tax_amount || 0),
                  total_amount: Number(body.total_amount || 0),
                  total_cogs: Number(body.total_cogs || 0),
                  note: String(body.note || ''),
                  created_at: new Date().toISOString(),
                };

                d1Orders.unshift(newOrder);

                // Deduct inventory stock in D1 items
                try {
                  const parsedLines = JSON.parse(newOrder.items_json);
                  if (Array.isArray(parsedLines)) {
                    for (const line of parsedLines) {
                      d1Items = d1Items.map((it) =>
                        it.id === Number(line.product_id)
                          ? {...it, stock: Math.max(0, it.stock - Number(line.quantity || 1))}
                          : it
                      );
                    }
                    kvStore.delete('cache:items:all');
                  }
                } catch {
                  // Ignore malformed items_json
                }

                // If order is already paid on creation (e.g. Bank Transfer), auto-post Receipt & COGS vouchers
                if (newOrder.payment_status === 'paid') {
                  const nextLedgerId = d1Ledger.length > 0 ? Math.max(...d1Ledger.map((e) => e.id)) + 1 : 501;
                  const today = new Date().toISOString().slice(0, 10);
                  d1Ledger.unshift(
                    {
                      id: nextLedgerId,
                      voucher_code: `PT-${orderCode.replace('ORD-', '')}`,
                      entry_type: 'RECEIPT',
                      category: 'Doanh Thu Bán Hàng',
                      amount: newOrder.total_amount,
                      description: `Thu tiền đơn hàng ${orderCode} (${newOrder.customer_name})`,
                      reference_code: orderCode,
                      payment_account: 'Ngân Hàng (ACB/VCB)',
                      entry_date: today,
                      created_at: new Date().toISOString(),
                    },
                    {
                      id: nextLedgerId + 1,
                      voucher_code: `PC-COGS-${orderCode.replace('ORD-', '')}`,
                      entry_type: 'EXPENSE',
                      category: 'Giá Vốn Hàng Bán (COGS)',
                      amount: newOrder.total_cogs,
                      description: `Kết chuyển giá vốn xuất kho đơn hàng ${orderCode}`,
                      reference_code: orderCode,
                      payment_account: 'Kho Hàng Thực Tế',
                      entry_date: today,
                      created_at: new Date().toISOString(),
                    }
                  );
                }

                return sendJson({success: true, order_code: orderCode, data: newOrder}, 201);
              }

              if (pathname === '/api/orders' && method === 'PUT') {
                const id = Number(url.searchParams.get('id'));
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!id) return sendJson({error: 'Thiếu id đơn hàng'}, 400);

                const targetOrder = d1Orders.find((o) => o.id === id);
                if (!targetOrder) return sendJson({error: 'Không tìm thấy đơn hàng'}, 404);

                const wasPaid = targetOrder.payment_status === 'paid';
                const nextPaymentStatus = body.payment_status || targetOrder.payment_status;

                d1Orders = d1Orders.map((o) =>
                  o.id === id
                    ? {
                        ...o,
                        order_status: body.order_status ?? o.order_status,
                        payment_status: nextPaymentStatus,
                        note: body.note ?? o.note,
                      }
                    : o
                );

                // Auto-create Accounting Ledger Receipt & COGS when order transitions to 'paid'
                if (!wasPaid && nextPaymentStatus === 'paid') {
                  const hasExistingReceipt = d1Ledger.some(
                    (e) => e.reference_code === targetOrder.order_code && e.entry_type === 'RECEIPT'
                  );
                  if (!hasExistingReceipt) {
                    const nextLedgerId = d1Ledger.length > 0 ? Math.max(...d1Ledger.map((e) => e.id)) + 1 : 501;
                    const today = new Date().toISOString().slice(0, 10);
                    d1Ledger.unshift(
                      {
                        id: nextLedgerId,
                        voucher_code: `PT-${targetOrder.order_code.replace('ORD-', '')}`,
                        entry_type: 'RECEIPT',
                        category: 'Doanh Thu Bán Hàng',
                        amount: targetOrder.total_amount,
                        description: `Thu tiền đơn hàng ${targetOrder.order_code} (${targetOrder.customer_name})`,
                        reference_code: targetOrder.order_code,
                        payment_account:
                          targetOrder.payment_method === 'COD' ? 'Tiền Mặt / Đối Soát COD' : 'Ngân Hàng (ACB/VCB)',
                        entry_date: today,
                        created_at: new Date().toISOString(),
                      },
                      {
                        id: nextLedgerId + 1,
                        voucher_code: `PC-COGS-${targetOrder.order_code.replace('ORD-', '')}`,
                        entry_type: 'EXPENSE',
                        category: 'Giá Vốn Hàng Bán (COGS)',
                        amount: targetOrder.total_cogs,
                        description: `Kết chuyển giá vốn xuất kho đơn hàng ${targetOrder.order_code}`,
                        reference_code: targetOrder.order_code,
                        payment_account: 'Kho Hàng Thực Tế',
                        entry_date: today,
                        created_at: new Date().toISOString(),
                      }
                    );
                  }
                }

                return sendJson({success: true});
              }

              if (pathname === '/api/orders' && method === 'DELETE') {
                const id = Number(url.searchParams.get('id'));
                if (!id) return sendJson({error: 'Thiếu id đơn hàng'}, 400);
                d1Orders = d1Orders.filter((o) => o.id !== id);
                return sendJson({success: true});
              }

              // --- /api/ledger (Sổ Cái Kế Toán) ---
              if (pathname === '/api/ledger' && method === 'GET') {
                const sorted = [...d1Ledger].sort((a, b) => b.id - a.id);
                return sendJson({source: 'D1_DATABASE', data: sorted});
              }

              if (pathname === '/api/ledger' && method === 'POST') {
                const raw = await readRawBody();
                const body = JSON.parse(raw.toString('utf-8') || '{}');
                if (!body.description || !body.amount) {
                  return sendJson({error: 'Thiếu diễn giải hoặc số tiền'}, 400);
                }

                const nextId = d1Ledger.length > 0 ? Math.max(...d1Ledger.map((e) => e.id)) + 1 : 501;
                const prefix = body.entry_type === 'EXPENSE' ? 'PC' : 'PT';
                const voucherCode = String(body.voucher_code || `${prefix}-202612-${nextId}`);

                const newEntry: LedgerEntry = {
                  id: nextId,
                  voucher_code: voucherCode,
                  entry_type: body.entry_type === 'EXPENSE' ? 'EXPENSE' : 'RECEIPT',
                  category: String(body.category || 'Doanh Thu Bán Hàng'),
                  amount: Number(body.amount),
                  description: String(body.description),
                  reference_code: String(body.reference_code || ''),
                  payment_account: String(body.payment_account || 'Ngân Hàng (ACB/VCB)'),
                  entry_date: String(body.entry_date || new Date().toISOString().slice(0, 10)),
                  created_at: new Date().toISOString(),
                };
                d1Ledger.unshift(newEntry);
                return sendJson({success: true, voucher_code: voucherCode, data: newEntry}, 201);
              }

              if (pathname === '/api/ledger' && method === 'DELETE') {
                const id = Number(url.searchParams.get('id'));
                if (!id) return sendJson({error: 'Thiếu id bút toán'}, 400);
                d1Ledger = d1Ledger.filter((e) => e.id !== id);
                return sendJson({success: true});
              }

              // --- /api/upload & /api/files/* (Cloudflare R2 Object Storage) ---
              if (pathname === '/api/upload' && method === 'POST') {
                const raw = await readRawBody();
                const contentTypeHeader = String(req.headers['content-type'] || '');

                let fileBuffer = raw;
                let fileMime = 'image/jpeg';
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
                          ext = filenameMatch[1].split('.').pop() || 'jpg';
                        }
                        const mimeMatch = partHeader.match(/Content-Type:\s*([^\r\n]+)/i);
                        if (mimeMatch && mimeMatch[1]) {
                          fileMime = mimeMatch[1].trim();
                        }
                        const dataStart = headerEndIdx + 4;
                        const nextBoundaryIdx = raw.indexOf(Buffer.from(`\r\n--${boundary}`), dataStart);
                        if (nextBoundaryIdx !== -1) {
                          fileBuffer = raw.subarray(dataStart, nextBoundaryIdx);
                        }
                      }
                    }
                  }
                }

                const fileKey = `uploads/${Date.now()}-${crypto.randomUUID()}.${ext}`;
                r2Store.set(fileKey, {
                  buffer: fileBuffer,
                  contentType: fileMime,
                  etag: `"${crypto.createHash('md5').update(fileBuffer).digest('hex')}"`,
                });

                return sendJson({
                  success: true,
                  key: fileKey,
                  url: `/api/files/${fileKey}`,
                });
              }

              if (pathname.startsWith('/api/files/') && method === 'GET') {
                const fileKey = pathname.replace('/api/files/', '');
                const obj = r2Store.get(fileKey);
                if (!obj) return sendJson({error: 'Không tìm thấy file trên R2'}, 404);

                res.statusCode = 200;
                res.setHeader('Content-Type', obj.contentType);
                res.setHeader('ETag', obj.etag);
                res.setHeader('Cache-Control', 'public, max-age=86400');
                res.end(obj.buffer);
                return;
              }

              return sendJson({error: 'API route not found'}, 404);
            } catch (err: unknown) {
              const message = err instanceof Error ? err.message : 'Server Error';
              return sendJson({success: false, error: message}, 500);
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
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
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
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
