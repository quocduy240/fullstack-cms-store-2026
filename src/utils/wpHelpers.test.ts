import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateVietnameseSlug,
  extractTableOfContents,
  analyzePostSeo,
  buildSitemapXml,
  buildRssXml,
  validateAdminCredentials,
  DEFAULT_ADMIN_EMAIL,
  calculateCartTotals,
  calculateDiscountPercent,
  filterAndSortMagentoProducts,
  computeSalesAnalytics,
} from './wpHelpers';
import {
  INITIAL_POSTS,
  INITIAL_SITE_OPTIONS,
  INITIAL_MAGENTO_PRODUCTS,
  INITIAL_MAGENTO_COUPONS,
  INITIAL_MAGENTO_ORDERS,
} from '../data/seedData';

test('generateVietnameseSlug converts Vietnamese diacritics into clean SEO slugs', () => {
  assert.equal(
    generateVietnameseSlug('Triết Lý Ánh Sáng & Đá Travertine 2026!'),
    'triet-ly-anh-sang-da-travertine-2026'
  );
  assert.equal(generateVietnameseSlug('Đẳng cấp đồng hồ cơ Thụy Sĩ'), 'dang-cap-dong-ho-co-thuy-si');
});

test('extractTableOfContents parses H2 and H3 tags and injects deterministic anchor IDs', () => {
  const sampleHtml = `<h2>Mục Lục Chính</h2><p>Đoạn văn</p><h3>Chi Tiết Kỹ Thuật</h3>`;
  const { headings, annotatedHtml } = extractTableOfContents(sampleHtml);
  assert.equal(headings.length, 2);
  assert.equal(headings[0].level, 2);
  assert.equal(headings[0].text, 'Mục Lục Chính');
  assert.equal(headings[0].id, 'muc-luc-chinh-1');
  assert.equal(headings[1].level, 3);
  assert.equal(annotatedHtml.includes('id="muc-luc-chinh-1"'), true);
});

test('analyzePostSeo evaluates Yoast-style SEO score accurately', () => {
  const post = INITIAL_POSTS[0];
  const result = analyzePostSeo({
    title: post.title,
    slug: post.slug,
    seoTitle: post.seo_title,
    seoDescription: post.seo_description,
    content: post.content,
  });
  assert.equal(result.score, 'good');
  assert.equal(result.wordCount > 80, true);
});

test('buildSitemapXml and buildRssXml generate valid XML structures', () => {
  const sitemap = buildSitemapXml('https://aurelia.vn', INITIAL_POSTS);
  assert.equal(sitemap.includes('<urlset'), true);
  assert.equal(sitemap.includes('/bai-viet/triet-ly-anh-sang-va-da-travertine-trong-khong-gian-lam-viec'), true);

  const rss = buildRssXml('https://aurelia.vn', INITIAL_SITE_OPTIONS, INITIAL_POSTS);
  assert.equal(rss.includes('<rss version="2.0">'), true);
  assert.equal(rss.includes('AURELIA CHRONICLE'), true);
});

test('validateAdminCredentials authenticates quocduy240@gmail.com with ADMIN_TOKEN password', () => {
  const envToken = '551673ba49354756f0152d204d567776';
  assert.equal(DEFAULT_ADMIN_EMAIL, 'quocduy240@gmail.com');

  const ok = validateAdminCredentials({
    email: 'quocduy240@gmail.com',
    password: envToken,
    expectedToken: envToken,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.email, 'quocduy240@gmail.com');

  const wrongEmail = validateAdminCredentials({
    email: 'other@gmail.com',
    password: envToken,
    expectedToken: envToken,
  });
  assert.equal(wrongEmail.valid, false);

  const wrongPass = validateAdminCredentials({
    email: 'quocduy240@gmail.com',
    password: 'wrong-token',
    expectedToken: envToken,
  });
  assert.equal(wrongPass.valid, false);
});

test('Magento calculateCartTotals & calculateDiscountPercent compute discounts and coupon caps accurately', () => {
  assert.equal(calculateDiscountPercent(68500000, 76000000), 10);

  const items = [
    {
      sku: 'AUR-AUD-002',
      name: 'Loa Kiểm Âm Phòng Thu Acoustic Reference M1',
      price: 42900000,
      original_price: 48000000,
      qty: 1,
      image_url: '/img.jpg',
      category_name: 'Âm Thanh Hi-Res',
    },
  ];

  const withAurelia10 = calculateCartTotals(items, 'AURELIA10', INITIAL_MAGENTO_COUPONS);
  assert.equal(withAurelia10.subtotal_amount, 42900000);
  assert.equal(withAurelia10.discount_amount, 4290000);
  assert.equal(withAurelia10.total_amount, 38610000);
  assert.equal(withAurelia10.applied_coupon, 'AURELIA10');

  // Test invalid coupon
  const withInvalid = calculateCartTotals(items, 'INVALID99', INITIAL_MAGENTO_COUPONS);
  assert.equal(withInvalid.discount_amount, 0);
  assert.equal(Boolean(withInvalid.coupon_error), true);
});

test('Magento filterAndSortMagentoProducts and computeSalesAnalytics work accurately', () => {
  const horologyOnly = filterAndSortMagentoProducts(INITIAL_MAGENTO_PRODUCTS, {
    categoryId: 'horology',
    sort: 'price_asc',
  });
  assert.equal(horologyOnly.length, 3);
  assert.equal(horologyOnly[0].price <= horologyOnly[1].price, true);

  const skuSearch = filterAndSortMagentoProducts(INITIAL_MAGENTO_PRODUCTS, {
    search: 'AUR-COF-003',
  });
  assert.equal(skuSearch.length, 1);
  assert.equal(skuSearch[0].sku, 'AUR-COF-003');

  const analytics = computeSalesAnalytics(INITIAL_MAGENTO_ORDERS, INITIAL_MAGENTO_PRODUCTS);
  assert.equal(analytics.totalOrders, 4);
  assert.equal(analytics.completedRevenue, 75300000);
  assert.equal(analytics.totalGmv > 150000000, true);
  assert.equal(analytics.lowStockCount >= 3, true);
});


