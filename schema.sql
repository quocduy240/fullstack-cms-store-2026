-- ============================================================================
-- CLOUDFLARE D1 DATABASE SCHEMA (WORDPRESS MODERN CMS ARCHITECTURE)
-- Database: fullstack-cms-store-2026-db (1c3dbbad-d5af-412d-9b4b-36d564726a05)
-- ============================================================================

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT DEFAULT '',
  content TEXT NOT NULL,
  featured_image TEXT DEFAULT '',
  post_type TEXT DEFAULT 'post',      -- 'post' | 'page'
  status TEXT DEFAULT 'publish',      -- 'publish' | 'draft' | 'trash'
  author_name TEXT DEFAULT 'Ban Biên Tập Aurelia',
  view_count INTEGER DEFAULT 0,
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  taxonomy TEXT NOT NULL DEFAULT 'category', -- 'category' | 'tag'
  description TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS post_terms (
  post_id INTEGER NOT NULL,
  term_id INTEGER NOT NULL,
  PRIMARY KEY (post_id, term_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (term_id) REFERENCES terms(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  author_name TEXT NOT NULL,
  author_email TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT DEFAULT 'pending',      -- 'approved' | 'pending' | 'spam'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name TEXT NOT NULL,
  file_key TEXT NOT NULL UNIQUE,
  file_url TEXT NOT NULL,
  file_type TEXT DEFAULT 'image/jpeg',
  file_size INTEGER DEFAULT 0,
  alt_text TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS options (
  option_name TEXT PRIMARY KEY,
  option_value TEXT NOT NULL
);

-- ============================================================================
-- DỮ LIỆU KHỞI TẠO MẪU (SEED DATA)
-- ============================================================================

INSERT OR IGNORE INTO options (option_name, option_value) VALUES
  ('site_title', 'AURELIA CHRONICLE'),
  ('site_tagline', 'Tạp Chí Kiến Trúc, Nghệ Thuật Chế Tác & Hạ Tầng Số Cloudflare Edge'),
  ('site_logo', '/src/assets/images/hero_flagship_interior_1796113302047.jpg'),
  ('navigation_menu', '[{"label":"Trang Chủ","slug":"/","type":"home"},{"label":"Kiến Trúc & Không Gian","slug":"kien-truc-khong-gian","type":"category"},{"label":"Nghệ Thuật Chế Tác","slug":"nghe-thuat-che-tac","type":"category"},{"label":"Âm Thanh & Công Nghệ","slug":"am-thanh-cong-nghe","type":"category"},{"label":"Về Tạp Chí","slug":"ve-chung-toi","type":"page"}]'),
  ('header_script', '<!-- Cloudflare Edge Analytics & Web Vitals -->'),
  ('footer_script', '<!-- Aurelia Editorial Press 2026 -->');

INSERT OR IGNORE INTO terms (id, name, slug, taxonomy, description) VALUES
  (1, 'Kiến Trúc & Không Gian', 'kien-truc-khong-gian', 'category', 'Khảo cứu về vật liệu tự nhiên, ánh sáng và thiết kế nội thất đương đại.'),
  (2, 'Nghệ Thuật Chế Tác', 'nghe-thuat-che-tac', 'category', 'Cơ khí chính xác, đồng hồ Thụy Sĩ, đồ da thủ công và kim hoàn.'),
  (3, 'Âm Thanh & Công Nghệ', 'am-thanh-cong-nghe', 'category', 'Thiết bị phòng thu Hi-Res, kiến trúc phần cứng và điện toán biên.'),
  (4, 'Văn Hóa Cà Phê', 'van-hoa-ca-phe', 'category', 'Nghệ thuật chiết xuất Espresso thủ công và dụng cụ gốm Nhật Bản.'),
  (5, 'Travertine', 'travertine', 'tag', 'Đá tự nhiên Ý'),
  (6, 'Horology', 'horology', 'tag', 'Chế tác đồng hồ'),
  (7, 'Minimalism', 'minimalism', 'tag', 'Chủ nghĩa tối giản'),
  (8, 'Hi-Res Audio', 'hi-res-audio', 'tag', 'Âm thanh độ phân giải cao'),
  (9, 'Artisanal Coffee', 'artisanal-coffee', 'tag', 'Cà phê thủ công'),
  (10, 'Cloudflare Edge', 'cloudflare-edge', 'tag', 'Hạ tầng D1, KV & R2');

INSERT OR IGNORE INTO posts (id, title, slug, excerpt, content, featured_image, post_type, status, author_name, view_count, seo_title, seo_description, published_at) VALUES
  (1, 'Triết Lý Ánh Sáng & Đá Travertine Trong Không Gian Làm Việc Đương Đại', 'triet-ly-anh-sang-va-da-travertine-trong-khong-gian-lam-viec', 'Khám phá sự giao thoa giữa phiến đá Travertine Tivoli nguyên bản, gỗ sồi trắng châu Âu và ánh sáng định hướng CRI 97+ trong kiến trúc nội thất hiện đại.', '<h2>Sự Tĩnh Lặng Của Vật Liệu Nguyên Bản</h2><p>Trong suốt nhiều thập kỷ, không gian làm việc hiện đại bị chi phối bởi những bề mặt công nghiệp lạnh lẽo. Tuy nhiên, làn sóng kiến trúc đương đại năm 2026 chứng kiến sự trở lại mạnh mẽ của các vật liệu mang tính xúc giác cao như đá Travertine tự nhiên từ vùng Tivoli (Ý) kết hợp cùng gỗ sồi trắng sấy tự nhiên.</p><h3>Cấu Trúc Lỗ Rỗng Tự Nhiên Của Đá Travertine</h3><p>Mỗi phiến đá Travertine đều sở hữu hệ thống vân rỗng độc bản được hình thành qua hàng thiên niên kỷ dưới dòng suối khoáng nóng. Khi ánh sáng buổi sớm chiếu xiên qua mặt bàn, các hốc đá tạo nên chiều sâu thị giác mà không một loại vật liệu nhân tạo nào có thể sao chép.</p><h2>Định Hình Không Gian Bằng Ánh Sáng Kiến Trúc</h2><p>Một chiếc đèn bàn đối trọng bằng đồng thau phay xước với chỉ số hoàn màu CRI trên 97 không chỉ là công cụ chiếu sáng, mà còn là trục điêu khắc phân tách vùng tập trung trí tuệ khỏi phần còn lại của căn phòng.</p><blockquote>Kiến trúc thực thụ không nằm ở sự phô trương hình khối, mà ở cách ánh sáng chạm vào bề mặt thô mộc của đá và gỗ.</blockquote><h3>Tiêu Chuẩn Công Thái Học Bền Vững</h3><p>Việc đầu tư vào những tác phẩm nội thất thủ công có tuổi thọ hàng chục năm chính là tuyên ngôn bền vững nhất của người làm sáng tạo trong kỷ nguyên số.</p>', '/src/assets/images/hero_flagship_interior_1796113302047.jpg', 'post', 'publish', 'KTS. Nguyễn Minh Quân', 1420, 'Triết Lý Ánh Sáng & Đá Travertine Trong Kiến Trúc Nội Thất | Aurelia', 'Khám phá nghệ thuật ứng dụng đá Travertine Ý, gỗ sồi trắng và ánh sáng kiến trúc CRI 97+ trong không gian làm việc đương đại.', '2026-11-28 08:30:00');

-- ============================================================================
-- MAGENTO HEADLESS COMMERCE & OMS TABLES (orders, magento_products, sync_logs)
-- ============================================================================

CREATE TABLE IF NOT EXISTS magento_products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL,
  category_name TEXT NOT NULL,
  price INTEGER NOT NULL,
  original_price INTEGER NOT NULL,
  stock_status TEXT DEFAULT 'IN_STOCK', -- 'IN_STOCK' | 'OUT_OF_STOCK'
  stock_qty INTEGER DEFAULT 10,
  image_url TEXT NOT NULL,
  short_description TEXT DEFAULT '',
  specs_json TEXT DEFAULT '{}',
  is_new INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT DEFAULT '',
  shipping_address TEXT NOT NULL,
  payment_method TEXT DEFAULT 'COD',    -- 'COD' | 'VIETQR'
  coupon_code TEXT DEFAULT NULL,
  subtotal_amount INTEGER NOT NULL,
  discount_amount INTEGER DEFAULT 0,
  total_amount INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',        -- 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled'
  items_json TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  sku TEXT DEFAULT '',
  payload TEXT DEFAULT '',
  cache_purged INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO magento_products (id, sku, name, category_id, category_name, price, original_price, stock_status, stock_qty, image_url, short_description, specs_json, is_new) VALUES
  (1, 'AUR-HOR-001', 'Đồng Hồ Cơ Chronograph Titanium Grade 5 Calibre 89', 'horology', 'Đồng Hồ & Cơ Khí', 68500000, 76000000, 'IN_STOCK', 8, '/src/assets/images/product_mechanical_watch_1796113303043.jpg', 'Vỏ Titanium cấp độ 5 phay xước thủ công, máy tự động Column-Wheel Thụy Sĩ dự trữ cót 72 giờ.', '{"Bộ máy":"Automatic Calibre 89 Column-Wheel","Chất liệu vỏ":"Titanium Grade 5 (40mm)","Mặt kính":"Sapphire nguyên khối phủ AR kép","Dây đeo":"Da bê Tuscan thuộc thảo mộc"}', 1),
  (2, 'AUR-AUD-002', 'Loa Kiểm Âm Phòng Thu Acoustic Reference M1', 'audio', 'Âm Thanh Hi-Res', 42900000, 48000000, 'IN_STOCK', 14, '/src/assets/images/product_acoustic_speaker_1796113305920.jpg', 'Buồng âm nhôm Anodized đúc nguyên khối kết hợp mặt tán âm gỗ óc chó Bắc Mỹ, DAC 24-bit/192kHz.', '{"Công suất":"250W Class-D Bi-Amp","Dải tần":"34Hz – 28kHz (±1.5dB)","Vật liệu":"Nhôm CNC & Gỗ Óc Chó Bắc Mỹ","Kết nối":"XLR Balanced, Optical, AirPlay 2"}', 1),
  (3, 'AUR-COF-003', 'Máy Pha Espresso Cần Gạt Cơ Học Milano Lever Pro', 'coffee', 'Văn Hóa Cà Phê', 54000000, 61500000, 'IN_STOCK', 5, '/src/assets/images/product_espresso_machine_1796113306070.jpg', 'Hệ thống lò xo nén cơ học 9 Bar chuẩn Ý, nồi hơi kép đồng đỏ và tay cầm gỗ cẩm lai.', '{"Áp suất chiết xuất":"9 Bar Lever Spring Profile","Nồi hơi":"Đồng thau nguyên chất 2.2L","PID nhiệt độ":"Chính xác ±0.2°C","Trọng lượng":"24.5 kg"}', 1),
  (4, 'AUR-ARC-004', 'Đèn Bàn Kiến Trúc Đối Trọng Đồng Thau Atelier L1', 'living', 'Kiến Trúc & Nội Thất', 14800000, 17500000, 'IN_STOCK', 19, '/src/assets/images/product_desk_lamp_1796113306639.jpg', 'Cơ cấu khớp nối đối trọng cân bằng vật lý, bóng LED quang phổ tự nhiên CRI 98+ 2700K–4000K.', '{"Chỉ số hoàn màu":"CRI 98+ (Full Spectrum)","Chất liệu":"Đồng thau phay xước & Đế đá đen","Điều khiển":"Rotary Dimmer vô cấp","Công suất":"14W High-Lumen"}', 0);

