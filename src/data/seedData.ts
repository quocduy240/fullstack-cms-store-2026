import { WPPost, WPTerm, WPComment, WPMediaItem, WPSiteOptions } from '../types';

export const INITIAL_SITE_OPTIONS: WPSiteOptions = {
  site_title: 'AURELIA CHRONICLE',
  site_tagline: 'Tạp Chí Kiến Trúc, Nghệ Thuật Chế Tác & Hạ Tầng Số Cloudflare Edge',
  site_logo: '/src/assets/images/hero_flagship_interior_1796113302047.jpg',
  navigation_menu: [
    { label: 'Trang Chủ', slug: '/', type: 'home' },
    { label: 'Kiến Trúc & Không Gian', slug: 'kien-truc-khong-gian', type: 'category' },
    { label: 'Nghệ Thuật Chế Tác', slug: 'nghe-thuat-che-tac', type: 'category' },
    { label: 'Âm Thanh & Công Nghệ', slug: 'am-thanh-cong-nghe', type: 'category' },
    { label: 'Văn Hóa Cà Phê', slug: 'van-hoa-ca-phe', type: 'category' },
    { label: 'Về Tạp Chí', slug: 've-chung-toi', type: 'page' },
  ],
  header_script: '<!-- Cloudflare Edge Analytics & Core Web Vitals -->',
  footer_script: '<!-- Aurelia Chronicle Editorial Press · Powered by Cloudflare D1, KV & R2 -->',
};

export const INITIAL_TERMS: WPTerm[] = [
  {
    id: 1,
    name: 'Kiến Trúc & Không Gian',
    slug: 'kien-truc-khong-gian',
    taxonomy: 'category',
    description: 'Khảo cứu về vật liệu tự nhiên, ánh sáng và thiết kế nội thất đương đại.',
    count: 2,
  },
  {
    id: 2,
    name: 'Nghệ Thuật Chế Tác',
    slug: 'nghe-thuat-che-tac',
    taxonomy: 'category',
    description: 'Cơ khí chính xác, đồng hồ Thụy Sĩ, đồ da thủ công và bút máy đồng thau.',
    count: 2,
  },
  {
    id: 3,
    name: 'Âm Thanh & Công Nghệ',
    slug: 'am-thanh-cong-nghe',
    taxonomy: 'category',
    description: 'Thiết bị phòng thu Hi-Res, kiến trúc phần cứng và điện toán biên Cloudflare.',
    count: 1,
  },
  {
    id: 4,
    name: 'Văn Hóa Cà Phê',
    slug: 'van-hoa-ca-phe',
    taxonomy: 'category',
    description: 'Nghệ thuật chiết xuất Espresso cần gạt và dụng cụ Pour-Over gốm Nhật Bản.',
    count: 1,
  },
  {
    id: 5,
    name: 'Travertine',
    slug: 'travertine',
    taxonomy: 'tag',
    description: 'Đá tự nhiên Ý',
    count: 2,
  },
  {
    id: 6,
    name: 'Horology',
    slug: 'horology',
    taxonomy: 'tag',
    description: 'Chế tác đồng hồ cơ',
    count: 1,
  },
  {
    id: 7,
    name: 'Minimalism',
    slug: 'minimalism',
    taxonomy: 'tag',
    description: 'Chủ nghĩa tối giản đương đại',
    count: 3,
  },
  {
    id: 8,
    name: 'Hi-Res Audio',
    slug: 'hi-res-audio',
    taxonomy: 'tag',
    description: 'Âm thanh phòng thu độ phân giải cao',
    count: 1,
  },
  {
    id: 9,
    name: 'Artisanal Coffee',
    slug: 'artisanal-coffee',
    taxonomy: 'tag',
    description: 'Văn hóa cà phê thủ công',
    count: 1,
  },
  {
    id: 10,
    name: 'Cloudflare Edge',
    slug: 'cloudflare-edge',
    taxonomy: 'tag',
    description: 'Kiến trúc phi máy chủ D1, KV & R2',
    count: 2,
  },
];

export const INITIAL_POSTS: WPPost[] = [
  {
    id: 1,
    title: 'Triết Lý Ánh Sáng & Đá Travertine Trong Không Gian Làm Việc Đương Đại',
    slug: 'triet-ly-anh-sang-va-da-travertine-trong-khong-gian-lam-viec',
    excerpt:
      'Khám phá sự giao thoa giữa phiến đá Travertine Tivoli nguyên bản, gỗ sồi trắng châu Âu và ánh sáng định hướng CRI 97+ trong kiến trúc nội thất hiện đại.',
    content: `<h2>Sự Tĩnh Lặng Của Vật Liệu Nguyên Bản</h2>
<p>Trong suốt nhiều thập kỷ, không gian làm việc hiện đại bị chi phối bởi những bề mặt công nghiệp lạnh lẽo. Tuy nhiên, làn sóng kiến trúc đương đại năm 2026 chứng kiến sự trở lại mạnh mẽ của các vật liệu mang tính xúc giác cao như đá Travertine tự nhiên từ vùng Tivoli (Ý) kết hợp cùng gỗ sồi trắng sấy tự nhiên.</p>
<h3>Cấu Trúc Lỗ Rỗng Tự Nhiên Của Đá Travertine</h3>
<p>Mỗi phiến đá Travertine đều sở hữu hệ thống vân rỗng độc bản được hình thành qua hàng thiên niên kỷ dưới dòng suối khoáng nóng. Khi ánh sáng buổi sớm chiếu xiên qua mặt bàn, các hốc đá tạo nên chiều sâu thị giác mà không một loại vật liệu nhân tạo nào có thể sao chép.</p>
<h2>Định Hình Không Gian Bằng Ánh Sáng Kiến Trúc</h2>
<p>Một chiếc đèn bàn đối trọng bằng đồng thau phay xước với chỉ số hoàn màu CRI trên 97 không chỉ là công cụ chiếu sáng, mà còn là trục điêu khắc phân tách vùng tập trung trí tuệ khỏi phần còn lại của căn phòng.</p>
<blockquote>Kiến trúc thực thụ không nằm ở sự phô trương hình khối, mà ở cách ánh sáng chạm vào bề mặt thô mộc của đá và gỗ.</blockquote>
<h3>Tiêu Chuẩn Công Thái Học Bền Vững</h3>
<p>Việc đầu tư vào những tác phẩm nội thất thủ công có tuổi thọ hàng chục năm chính là tuyên ngôn bền vững nhất của người làm sáng tạo trong kỷ nguyên số.</p>`,
    featured_image: '/src/assets/images/hero_flagship_interior_1796113302047.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'KTS. Nguyễn Minh Quân',
    view_count: 1840,
    seo_title: 'Triết Lý Ánh Sáng & Đá Travertine Trong Kiến Trúc Nội Thất | Aurelia',
    seo_description:
      'Khám phá nghệ thuật ứng dụng đá Travertine Ý, gỗ sồi trắng và ánh sáng kiến trúc CRI 97+ trong không gian làm việc đương đại.',
    published_at: '2026-11-28T08:30:00Z',
    created_at: '2026-11-28T08:30:00Z',
    updated_at: '2026-11-28T08:30:00Z',
    categories: [INITIAL_TERMS[0]],
    tags: [INITIAL_TERMS[4], INITIAL_TERMS[6]],
  },
  {
    id: 2,
    title: 'Cơ Khí Chính Xác Thụy Sĩ: Khi Titanium Cấp Độ 5 Gặp Gỡ Bộ Máy Chronograph Cổ Điển',
    slug: 'co-khi-chinh-xac-thuy-si-titanium-cap-do-5-chronograph',
    excerpt:
      'Phân tích kỹ thuật hoàn thiện phay xước thủ công trên vỏ Titanium Grade 5 và cấu trúc bánh răng cột Column-Wheel của bộ máy tự động Calibre 89.',
    content: `<h2>Vật Liệu Hàng Không Vũ Trụ Trên Cổ Tay</h2>
<p>Khác với thép không gỉ 316L truyền thống, Titanium cấp độ 5 (Ti-6Al-4V) mang lại tỷ lệ độ bền trên trọng lượng vượt trội hơn 40% nhưng vẫn cho phép các nghệ nhân Geneva thực hiện kỹ thuật đánh bóng gương Zaratsu xen kẽ các đường phay xước sắc nét.</p>
<h3>Cấu Trúc Bánh Răng Cột Column-Wheel</h3>
<p>Trái tim của cỗ máy thời gian L1 là cơ chế bấm giờ Column-Wheel truyền thống, giúp thao tác khởi động và đặt lại kim Chronograph mượt mà với lực phản hồi xúc giác chuẩn xác đến từng phần mười giây.</p>
<h2>Sự Hòa Quyện Giữa Đá Phiến & Da Thuộc Thảo Mộc</h2>
<p>Mặt số màu xám đá phiến hoàn thiện tia mặt trời (Sunburst) tương phản ấm áp với dây da bê Tuscan thuộc bằng chiết xuất vỏ cây tự nhiên, tạo nên vẻ đẹp vượt thời gian cho những nhà sưu tầm thực thụ.</p>`,
    featured_image: '/src/assets/images/product_mechanical_watch_1796113303043.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'Trần Hoàng Bảo Ngọc',
    view_count: 1390,
    seo_title: 'Cơ Khí Chính Xác Thụy Sĩ: Đồng Hồ Titanium Grade 5 Chronograph',
    seo_description:
      'Tìm hiểu kỹ thuật chế tác vỏ Titanium cấp độ 5 và bộ máy Chronograph Column-Wheel Calibre 89 chuẩn Thụy Sĩ.',
    published_at: '2026-11-27T14:15:00Z',
    created_at: '2026-11-27T14:15:00Z',
    updated_at: '2026-11-27T14:15:00Z',
    categories: [INITIAL_TERMS[1]],
    tags: [INITIAL_TERMS[5], INITIAL_TERMS[6]],
  },
  {
    id: 3,
    title: 'Âm Học Phòng Thu & Sự Giao Thoa Giữa Nhôm Anodized Và Gỗ Óc Chó Bắc Mỹ',
    slug: 'am-hoc-phong-thu-nhom-anodized-va-go-oc-cho-bac-my',
    excerpt:
      'Vì sao việc kết hợp buồng âm nhôm đúc nguyên khối cùng mặt lưới tán âm bằng gỗ óc chó tự nhiên lại triệt tiêu hoàn toàn cộng hưởng nội tại?',
    content: `<h2>Bài Toán Cộng Hưởng Trong Loa Kiểm Âm Hiện Đại</h2>
<p>Trong thiết kế âm học phòng thu, thùng loa đóng vai trò quyết định đến độ tĩnh của nền âm. Việc phay CNC toàn bộ thân loa từ một khối nhôm đặc giúp loại bỏ các mối ghép cơ học — nguyên nhân chính gây méo pha ở dải trầm.</p>
<h3>Mặt Lưới Tán Âm Gỗ Óc Chó Tự Nhiên</h3>
<p>Những thanh gỗ óc chó Bắc Mỹ được cắt vát theo tỷ lệ vàng không chỉ mang lại diện mạo ấm áp cho không gian nội thất mà còn đóng vai trò như một hệ thống khuếch tán sóng âm tần số cao (Waveguide Diffuser), mở rộng điểm ngọt (Sweet Spot) trong phòng nghe.</p>
<h2>Kiến Trúc Xử Lý Tín Hiệu Số 24-bit/192kHz</h2>
<p>Bên cạnh kỹ thuật chế tác thủ công, mạch khuếch đại DSP Class-D hiệu suất cao cho phép hiệu chỉnh đáp tuyến tần số theo thời gian thực dựa trên đặc tính phản xạ âm học của từng căn phòng.</p>`,
    featured_image: '/src/assets/images/product_acoustic_speaker_1796113305920.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'Lê Đặng Khôi Nguyên',
    view_count: 1125,
    seo_title: 'Âm Học Phòng Thu: Loa Kiểm Âm Nhôm CNC & Gỗ Óc Chó Bắc Mỹ',
    seo_description:
      'Khám phá nguyên lý âm học đằng sau thiết kế loa Studio Monitor kết hợp vỏ nhôm nguyên khối và mặt tán âm gỗ óc chó.',
    published_at: '2026-11-26T10:00:00Z',
    created_at: '2026-11-26T10:00:00Z',
    updated_at: '2026-11-26T10:00:00Z',
    categories: [INITIAL_TERMS[2]],
    tags: [INITIAL_TERMS[7], INITIAL_TERMS[9]],
  },
  {
    id: 4,
    title: 'Nghệ Thuật Chiết Xuất Espresso Cần Gạt & Văn Hóa Gốm Mino-Yaki Nhật Bản',
    slug: 'nghe-thuat-chiet-xuat-espresso-can-gat-va-gom-mino-yaki',
    excerpt:
      'Trải nghiệm nghi thức pha chế cà phê thủ công mỗi sáng thông qua kiểm soát áp suất cơ học 9 Bar và khả năng giữ nhiệt của chất gốm Mino-Yaki 400 năm tuổi.',
    content: `<h2>Kiểm Soát Hồ Sơ Áp Suất Bằng Cảm Nhận Đôi Tay</h2>
<p>Máy pha Espresso cần gạt (Lever Machine) trao toàn bộ quyền kiểm soát dòng chảy cho người pha. Ở giai đoạn ủ cà phê (Pre-infusion), nước nóng ở 93°C thấm đều qua bánh cà phê trước khi lò xo nén giải phóng áp suất đỉnh 9 Bar rồi giảm dần tự nhiên về 6 Bar ở cuối chu kỳ chiết xuất.</p>
<h3>Chất Gốm Đen Mino-Yaki & Bình Thủy Tinh Borosilicate</h3>
<p>Đối với phương pháp Pour-Over, nhiệt độ nước ổn định là yếu tố sống còn. Phễu gốm Mino-Yaki nung ở 1.250°C có độ xốp vi mô giúp tích nhiệt nhanh và giải phóng hương hoa quả tinh tế của hạt Arabica vùng cao.</p>`,
    featured_image: '/src/assets/images/product_espresso_machine_1796113306070.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'KTS. Nguyễn Minh Quân',
    view_count: 980,
    seo_title: 'Nghệ Thuật Chiết Xuất Espresso Cần Gạt & Gốm Mino-Yaki Nhật Bản',
    seo_description:
      'Tìm hiểu kỹ thuật kiểm soát áp suất chiết xuất Espresso cần gạt cơ học và nghệ thuật Pour-Over với gốm Mino-Yaki.',
    published_at: '2026-11-25T09:20:00Z',
    created_at: '2026-11-25T09:20:00Z',
    updated_at: '2026-11-25T09:20:00Z',
    categories: [INITIAL_TERMS[3]],
    tags: [INITIAL_TERMS[8], INITIAL_TERMS[6]],
  },
  {
    id: 5,
    title: 'Hệ Kệ Modular Bắc Âu: Tự Do Biến Đổi Không Gian Lưu Trữ Theo Nhịp Sống',
    slug: 'he-ke-modular-bac-au-tu-do-bien-doi-khong-gian-luu-tru',
    excerpt:
      'Giải pháp kiến trúc mở kết hợp các thanh giằng thép không gỉ 304 và ván gỗ sồi trắng dày 28mm, cho phép mở rộng linh hoạt mà không cần ốc vít cố định.',
    content: `<h2>Cấu Trúc Chịu Lực Tối Giản</h2>
<p>Lấy cảm hứng từ chủ nghĩa chức năng Scandinavia giữa thế kỷ 20, hệ kệ sách modular loại bỏ hoàn toàn các tấm vách lưng nặng nề, giúp ánh sáng tự nhiên xuyên qua toàn bộ không gian trưng bày sách và tác phẩm nghệ thuật.</p>
<h3>Lắp Ghép Chính Xác Đến Từng Milimet</h3>
<p>Các khớp nối ren âm bằng thép không gỉ phay xước cho phép người dùng tự nâng cấp từ kệ thấp 2 tầng lên hệ thư viện 5 tầng chỉ trong vòng 15 phút.</p>`,
    featured_image: '/src/assets/images/product_modular_shelving_1796116911069.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'Trần Hoàng Bảo Ngọc',
    view_count: 865,
    seo_title: 'Hệ Kệ Sách Modular Bắc Âu Gỗ Sồi & Thép Không Gỉ 304',
    seo_description:
      'Khám phá thiết kế kệ sách modular Bắc Âu lắp ghép linh hoạt từ gỗ sồi trắng nguyên tấm và trụ inox 304.',
    published_at: '2026-11-24T16:40:00Z',
    created_at: '2026-11-24T16:40:00Z',
    updated_at: '2026-11-24T16:40:00Z',
    categories: [INITIAL_TERMS[0]],
    tags: [INITIAL_TERMS[4], INITIAL_TERMS[6]],
  },
  {
    id: 6,
    title: 'Vẻ Đẹp Của Lớp Patina Trên Đồng Thau Nguyên Khối & Da Thuộc Thảo Mộc Tuscan',
    slug: 've-dep-lop-patina-dong-thau-nguyen-khoi-va-da-thuoc-thao-moc',
    excerpt:
      'Khi thời gian trở thành người nghệ nhân cuối cùng: quá trình oxy hóa tự nhiên trên thân bút máy đồng thau C36000 và cặp da bò Full-Grain.',
    content: `<h2>Dấu Ấn Cá Nhân Qua Từng Năm Tháng</h2>
<p>Trong thế giới của những món đồ tiêu dùng nhanh luôn cố giữ vẻ bóng bẩy giả tạo, đồng thau thô (Raw Brass) và da thuộc thảo mộc (Vegetable-Tanned Leather) đi theo con đường ngược lại: chúng trưởng thành cùng chủ nhân.</p>
<h3>Kỹ Thuật Khâu Tay Saddle-Stitch & Tiện CNC</h3>
<p>Mỗi đường chỉ khâu tay bằng sợi lanh sáp ong trên chiếc cặp Atelier hay từng rãnh nhám knurling trên thân bút máy ngòi vàng 18K đều được tính toán để bền bỉ qua nhiều thế hệ sử dụng.</p>`,
    featured_image: '/src/assets/images/product_brass_fountain_pen_1796116911977.jpg',
    post_type: 'post',
    status: 'publish',
    author_name: 'Lê Đặng Khôi Nguyên',
    view_count: 790,
    seo_title: 'Vẻ Đẹp Lớp Patina Trên Bút Máy Đồng Thau & Da Thuộc Thảo Mộc',
    seo_description:
      'Tìm hiểu quá trình lên màu patina tự nhiên của đồng thau nguyên khối C36000 và da bò Full-Grain thuộc thảo mộc Ý.',
    published_at: '2026-11-23T11:10:00Z',
    created_at: '2026-11-23T11:10:00Z',
    updated_at: '2026-11-23T11:10:00Z',
    categories: [INITIAL_TERMS[1]],
    tags: [INITIAL_TERMS[6], INITIAL_TERMS[9]],
  },
  {
    id: 7,
    title: 'Về Tạp Chí & Nền Tảng Xuất Bản Aurelia Chronicle',
    slug: 've-chung-toi',
    excerpt:
      'Ấn phẩm chuyên khảo về kiến trúc đương đại, nghệ thuật chế tác thủ công và hạ tầng xuất bản phi máy chủ Cloudflare Edge (Workers, D1, KV & R2).',
    content: `<h2>Sứ Mệnh Biên Tập & Lưu Trữ Giá Trị Nguyên Bản</h2>
<p>Aurelia Chronicle là ấn phẩm số chuyên sâu tôn vinh những giá trị thiết kế bền vững, từ kiến trúc không gian làm việc, nghệ thuật cơ khí Thụy Sĩ cho đến văn hóa thưởng thức đương đại.</p>
<h2>Kiến Trúc Hạ Tầng Xuất Bản Cloudflare Edge</h2>
<p>Toàn bộ hệ thống quản trị nội dung (CMS) của Aurelia Chronicle vận hành trực tiếp trên mạng lưới biên Cloudflare: cơ sở dữ liệu quan hệ <strong>Cloudflare D1</strong> lưu trữ bài viết và phân loại chuẩn WordPress, <strong>Cloudflare KV</strong> tăng tốc bộ nhớ đệm ở rìa mạng (Edge Cache), và <strong>Cloudflare R2</strong> phân phối thư viện hình ảnh độ phân giải cao.</p>`,
    featured_image: '/src/assets/images/product_leather_briefcase_1796113308750.jpg',
    post_type: 'page',
    status: 'publish',
    author_name: 'Ban Biên Tập Aurelia',
    view_count: 640,
    seo_title: 'Về Chúng Tôi — Tạp Chí Kiến Trúc & Chế Tác Aurelia Chronicle',
    seo_description:
      'Giới thiệu về tạp chí Aurelia Chronicle và nền tảng CMS hiện đại trên hạ tầng Cloudflare Workers, D1, KV và R2.',
    published_at: '2026-11-20T08:00:00Z',
    created_at: '2026-11-20T08:00:00Z',
    updated_at: '2026-11-20T08:00:00Z',
    categories: [],
    tags: [INITIAL_TERMS[9]],
  },
];

export const INITIAL_COMMENTS: WPComment[] = [
  {
    id: 1,
    post_id: 1,
    post_title: 'Triết Lý Ánh Sáng & Đá Travertine Trong Không Gian Làm Việc Đương Đại',
    post_slug: 'triet-ly-anh-sang-va-da-travertine-trong-khong-gian-lam-viec',
    author_name: 'Đặng Quốc Huy',
    author_email: 'huy.dang@studio-arch.vn',
    content:
      'Bài phân tích rất sâu sắc. Mình vừa ứng dụng mặt đá Travertine không trám lỗ (Unfilled) kết hợp đèn 3000K CRI 98 cho phòng đọc sách, hiệu ứng bóng đổ buổi chiều thực sự cuốn hút.',
    status: 'approved',
    created_at: '2026-11-29T09:40:00Z',
  },
  {
    id: 2,
    post_id: 1,
    post_title: 'Triết Lý Ánh Sáng & Đá Travertine Trong Không Gian Làm Việc Đương Đại',
    post_slug: 'triet-ly-anh-sang-va-da-travertine-trong-khong-gian-lam-viec',
    author_name: 'Phạm Thanh Thảo',
    author_email: 'thao.pham@designlab.vn',
    content:
      'Cho mình hỏi cách xử lý chống thấm bề mặt đá Travertine bằng sáp ong tự nhiên để tránh vết ố cà phê mà không làm mất độ lì tự nhiên của đá?',
    status: 'approved',
    created_at: '2026-11-29T15:12:00Z',
  },
  {
    id: 3,
    post_id: 2,
    post_title: 'Cơ Khí Chính Xác Thụy Sĩ: Khi Titanium Cấp Độ 5 Gặp Gỡ Bộ Máy Chronograph Cổ Điển',
    post_slug: 'co-khi-chinh-xac-thuy-si-titanium-cap-do-5-chronograph',
    author_name: 'Vũ Hoàng Nam',
    author_email: 'nam.vu@horology.vn',
    content:
      'Độ hoàn thiện của Titanium Grade 5 thực sự khác biệt hoàn toàn với Grade 2. Rất mong ban biên tập có thêm bài mổ xẻ chi tiết cơ cấu bánh răng cột Column-Wheel.',
    status: 'pending',
    created_at: '2026-11-30T18:20:00Z',
  },
];

export const INITIAL_MEDIA: WPMediaItem[] = [
  {
    id: 1,
    file_name: 'hero_flagship_interior.jpg',
    file_key: 'seed/hero_flagship_interior.jpg',
    file_url: '/src/assets/images/hero_flagship_interior_1796113302047.jpg',
    file_type: 'image/jpeg',
    file_size: 428500,
    alt_text: 'Không gian làm việc đá Travertine & đèn kiến trúc đồng thau',
    created_at: '2026-11-25T08:00:00Z',
  },
  {
    id: 2,
    file_name: 'product_mechanical_watch.jpg',
    file_key: 'seed/product_mechanical_watch.jpg',
    file_url: '/src/assets/images/product_mechanical_watch_1796113303043.jpg',
    file_type: 'image/jpeg',
    file_size: 382100,
    alt_text: 'Đồng hồ cơ Chronograph Titanium Grade 5 trên khối đá Travertine',
    created_at: '2026-11-25T08:05:00Z',
  },
  {
    id: 3,
    file_name: 'product_acoustic_speaker.jpg',
    file_key: 'seed/product_acoustic_speaker.jpg',
    file_url: '/src/assets/images/product_acoustic_speaker_1796113305920.jpg',
    file_type: 'image/jpeg',
    file_size: 356400,
    alt_text: 'Loa kiểm âm phòng thu nhôm anodized và mặt gỗ óc chó',
    created_at: '2026-11-25T08:10:00Z',
  },
  {
    id: 4,
    file_name: 'product_espresso_machine.jpg',
    file_key: 'seed/product_espresso_machine.jpg',
    file_url: '/src/assets/images/product_espresso_machine_1796113306070.jpg',
    file_type: 'image/jpeg',
    file_size: 412000,
    alt_text: 'Máy pha cà phê Espresso cần gạt thủ công thép không gỉ',
    created_at: '2026-11-25T08:15:00Z',
  },
  {
    id: 5,
    file_name: 'product_modular_shelving.jpg',
    file_key: 'seed/product_modular_shelving.jpg',
    file_url: '/src/assets/images/product_modular_shelving_1796116911069.jpg',
    file_type: 'image/jpeg',
    file_size: 395000,
    alt_text: 'Hệ kệ sách modular Bắc Âu gỗ sồi trắng và thép phay xước',
    created_at: '2026-11-25T08:20:00Z',
  },
  {
    id: 6,
    file_name: 'product_brass_fountain_pen.jpg',
    file_key: 'seed/product_brass_fountain_pen.jpg',
    file_url: '/src/assets/images/product_brass_fountain_pen_1796116911977.jpg',
    file_type: 'image/jpeg',
    file_size: 348900,
    alt_text: 'Bút máy đồng thau nguyên khối ngòi vàng 18K và sổ tay vải lanh',
    created_at: '2026-11-25T08:25:00Z',
  },
  {
    id: 7,
    file_name: 'product_ceramic_pour_over.jpg',
    file_key: 'seed/product_ceramic_pour_over.jpg',
    file_url: '/src/assets/images/product_ceramic_pour_over_1796116910910.jpg',
    file_type: 'image/jpeg',
    file_size: 364200,
    alt_text: 'Bộ pha cà phê Pour-Over gốm đen Mino-Yaki Nhật Bản',
    created_at: '2026-11-25T08:30:00Z',
  },
  {
    id: 8,
    file_name: 'product_desk_lamp.jpg',
    file_key: 'seed/product_desk_lamp.jpg',
    file_url: '/src/assets/images/product_desk_lamp_1796113306639.jpg',
    file_type: 'image/jpeg',
    file_size: 371800,
    alt_text: 'Đèn bàn kiến trúc đối trọng đồng thau và nhôm đen mờ',
    created_at: '2026-11-25T08:35:00Z',
  },
];
