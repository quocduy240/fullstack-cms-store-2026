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
} from './wpHelpers';
import { INITIAL_POSTS, INITIAL_SITE_OPTIONS } from '../data/seedData';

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

