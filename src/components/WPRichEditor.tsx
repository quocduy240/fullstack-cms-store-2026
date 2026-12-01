import React, { useState } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  Quote,
  Code,
  Image as ImageIcon,
  Eye,
  Save,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
} from 'lucide-react';
import { WPPost, WPTerm, WPMediaItem, PostType, PostStatus } from '../types';
import { analyzePostSeo, generateVietnameseSlug, sanitizeEditorialHtml } from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface WPRichEditorProps {
  initialPost?: WPPost | null;
  defaultPostType: PostType;
  categories: WPTerm[];
  tags: WPTerm[];
  mediaList: WPMediaItem[];
  adminToken: string;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  onUploadMedia: (file: File) => Promise<WPMediaItem | null>;
}

export const WPRichEditor: React.FC<WPRichEditorProps> = ({
  initialPost,
  defaultPostType,
  categories,
  tags,
  mediaList,
  adminToken,
  onCancel,
  onSaved,
  onUploadMedia,
}) => {
  const [title, setTitle] = useState(initialPost?.title || '');
  const [slug, setSlug] = useState(initialPost?.slug || '');
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || '');
  const [content, setContent] = useState(
    initialPost?.content ||
      `<h2>Mở Đầu Chuyên Khảo</h2>\n<p>Nhập nội dung bài viết tại đây...</p>\n<h3>Phân Tích Chi Tiết</h3>\n<p>Bổ sung luận điểm hoặc chèn hình ảnh từ Thư viện Cloudflare R2.</p>`
  );
  const [featuredImage, setFeaturedImage] = useState(
    initialPost?.featured_image || '/src/assets/images/hero_flagship_interior_1796113302047.jpg'
  );
  const [postType] = useState<PostType>(initialPost?.post_type || defaultPostType);
  const [status, setStatus] = useState<PostStatus>(initialPost?.status || 'publish');
  const [authorName, setAuthorName] = useState(
    initialPost?.author_name || 'KTS. Nguyễn Minh Quân'
  );
  const [seoTitle, setSeoTitle] = useState(initialPost?.seo_title || '');
  const [seoDescription, setSeoDescription] = useState(initialPost?.seo_description || '');

  const [selectedCatIds, setSelectedCatIds] = useState<number[]>(
    initialPost?.categories.map((c) => c.id) || (categories[0] ? [categories[0].id] : [])
  );
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>(
    initialPost?.tags.map((t) => t.id) || []
  );

  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [mediaModalMode, setMediaModalMode] = useState<'none' | 'inline' | 'featured'>('none');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const effectiveSlug = slug || generateVietnameseSlug(title);
  const seoMetrics = analyzePostSeo({
    title,
    slug: effectiveSlug,
    seoTitle: seoTitle || title,
    seoDescription: seoDescription || excerpt,
    content,
  });

  const insertFormatSnippet = (snippet: string) => {
    setContent((prev) => `${prev}\n${snippet}`);
  };

  const handleToggleCat = (id: number) => {
    setSelectedCatIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleToggleTag = (id: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleDirectUploadInModal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await onUploadMedia(file);
      if (uploaded) {
        if (mediaModalMode === 'featured') {
          setFeaturedImage(uploaded.file_url);
        } else {
          insertFormatSnippet(
            `<figure><img src="${uploaded.file_url}" alt="${uploaded.alt_text || title}" /><figcaption>${uploaded.alt_text || ''}</figcaption></figure>`
          );
        }
        setMediaModalMode('none');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (targetStatus: PostStatus) => {
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập tiêu đề bài viết.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    setStatus(targetStatus);

    const payload = {
      title: title.trim(),
      slug: effectiveSlug,
      excerpt: excerpt.trim(),
      content,
      featured_image: featuredImage.trim(),
      post_type: postType,
      status: targetStatus,
      author_name: authorName.trim(),
      seo_title: (seoTitle || title).trim(),
      seo_description: (seoDescription || excerpt).trim(),
      category_ids: selectedCatIds,
      tag_ids: selectedTagIds,
    };

    try {
      const endpoint = initialPost ? `/api/admin/posts/${initialPost.id}` : '/api/admin/posts';
      const method = initialPost ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        await onSaved();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Không thể lưu bài viết.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Lỗi kết nối tới Cloudflare Worker API.' });
    } finally {
      setSaving(false);
    }
  };

  const titleLenPct = Math.min(100, Math.round((seoMetrics.titleLength / 65) * 100));
  const descLenPct = Math.min(100, Math.round((seoMetrics.descriptionLength / 160) * 100));

  return (
    <div className="space-y-6">
      {/* Editor Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 bg-white border border-stone-300 rounded-lg inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách</span>
          </button>
          <h2 className="text-lg font-serif-display font-semibold text-stone-900">
            {initialPost
              ? `Chỉnh sửa ${postType === 'page' ? 'Trang tĩnh' : 'Bài viết'} #${initialPost.id}`
              : `Soạn thảo ${postType === 'page' ? 'Trang tĩnh mới' : 'Bài viết mới'}`}
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="px-4 py-2 text-xs font-medium text-stone-800 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Lưu Bản Nháp
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('publish')}
            className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Đang lưu D1...' : 'Xuất Bản Ngay'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Editor Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Title & Permalink Box */}
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div>
              <label htmlFor="wp-post-title" className="block text-xs font-semibold text-stone-700 mb-1">
                Tiêu đề {postType === 'page' ? 'Trang tĩnh' : 'Bài viết'} *
              </label>
              <input
                id="wp-post-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!initialPost && !slug) {
                    // auto-preview slug
                  }
                }}
                placeholder="Nhập tiêu đề bài viết tại đây..."
                className="w-full px-3.5 py-2.5 text-base font-serif-display font-semibold bg-[#FAF8F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <span className="text-stone-500 shrink-0">Đường dẫn tĩnh (Slug SEO):</span>
              <input
                type="text"
                aria-label="Đường dẫn tĩnh Slug"
                value={slug}
                onChange={(e) => setSlug(generateVietnameseSlug(e.target.value))}
                placeholder={effectiveSlug || 'tu-dong-tao-tu-tieu-de'}
                className="flex-1 px-2.5 py-1 bg-[#FAF8F5] border border-stone-300 rounded font-mono-tabular text-amber-900"
              />
            </div>

            <div>
              <label htmlFor="wp-post-excerpt" className="block text-xs font-semibold text-stone-700 mb-1">
                Tóm tắt (Excerpt)
              </label>
              <textarea
                id="wp-post-excerpt"
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Đoạn mở đầu ngắn gọn hiển thị trên trang chủ và thẻ chia sẻ..."
                className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* Rich Editor Toolbar & Content / Live Preview Area */}
          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FAF8F5] border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => insertFormatSnippet('<h2>Tiêu đề mục H2</h2>')}
                  title="Chèn H2"
                  aria-label="Chèn tiêu đề H2"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Heading2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatSnippet('<h3>Tiêu đề phụ H3</h3>')}
                  title="Chèn H3"
                  aria-label="Chèn tiêu đề H3"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Heading3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatSnippet('<strong>văn bản in đậm</strong>')}
                  title="In đậm"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatSnippet('<em>văn bản in nghiêng</em>')}
                  title="In nghiêng"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertFormatSnippet('<ul>\n  <li>Luận điểm thứ nhất</li>\n  <li>Luận điểm thứ hai</li>\n</ul>')
                  }
                  title="Danh sách"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertFormatSnippet('<blockquote>Trích dẫn quan điểm nổi bật...</blockquote>')
                  }
                  title="Trích dẫn"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Quote className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatSnippet('<pre><code>// Đoạn mã kỹ thuật</code></pre>')}
                  title="Mã nguồn"
                  className="p-1.5 text-stone-700 hover:bg-stone-200 rounded"
                >
                  <Code className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMediaModalMode('inline')}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-500/15 hover:bg-amber-500/25 rounded inline-flex items-center gap-1 ml-1"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Chèn Ảnh R2</span>
                </button>
              </div>

              {/* Write / Live Preview Segmented Toggle */}
              <div className="flex items-center gap-1 p-0.5 bg-stone-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    editorMode === 'write' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                  }`}
                >
                  Soạn thảo HTML
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 ${
                    editorMode === 'preview'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Preview</span>
                </button>
              </div>
            </div>

            {editorMode === 'write' ? (
              <textarea
                aria-label="Nội dung bài viết"
                rows={14}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full p-4 text-xs font-mono-tabular text-stone-800 leading-relaxed focus:outline-none"
              />
            ) : (
              <div className="p-6 min-h-[320px] prose max-w-none space-y-4 text-sm text-stone-800 leading-relaxed [&_h2]:font-serif-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:font-serif-display [&_h3]:text-base [&_h3]:font-semibold [&_blockquote]:p-4 [&_blockquote]:bg-[#FAF8F5] [&_blockquote]:border-y [&_blockquote]:border-stone-300 [&_blockquote]:italic [&_img]:rounded-xl [&_img]:max-h-72">
                <div dangerouslySetInnerHTML={{ __html: sanitizeEditorialHtml(content) }} />
              </div>
            )}

            <div className="px-4 py-2 bg-[#FAF8F5] border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500 font-mono-tabular">
              <span>Số từ: {seoMetrics.wordCount} từ</span>
              <span>Thời lượng đọc ước tính: ~{seoMetrics.readingTimeMinutes} phút</span>
            </div>
          </div>

          {/* Yoast-Style SEO Configuration Box */}
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Cấu Hình Chuẩn Yoast SEO & Google Search Preview
                </h3>
                <p className="text-xs text-stone-500">
                  Tối ưu thẻ Title, Meta Description và kiểm tra độ dài ký tự theo thời gian thực
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded ${
                  seoMetrics.score === 'good'
                    ? 'bg-emerald-50 text-emerald-800'
                    : seoMetrics.score === 'warning'
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                Điểm SEO:{' '}
                {seoMetrics.score === 'good'
                  ? 'Tốt (Chuẩn SEO)'
                  : seoMetrics.score === 'warning'
                  ? 'Khá (Cần bổ sung)'
                  : 'Cần cải thiện'}
              </span>
            </div>

            {/* SERP Snippet Preview */}
            <div className="p-4 bg-[#FAF8F5] border border-stone-200 rounded-lg space-y-1">
              <div className="text-xs text-stone-500 font-mono-tabular">
                https://aurelia-chronicle.vn/bai-viet/{effectiveSlug || 'duong-dan-bai-viet'}
              </div>
              <div className="text-base font-medium text-[#1a0dab] line-clamp-1">
                {seoTitle || title || 'Tiêu đề bài viết hiển thị trên Google'}
              </div>
              <div className="text-xs text-stone-600 line-clamp-2">
                {seoDescription ||
                  excerpt ||
                  'Mô tả Meta Description giúp tăng tỷ lệ nhấp chuột (CTR) từ công cụ tìm kiếm...'}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="yoast-title" className="font-medium text-stone-700">
                    Thẻ Meta Title (Khuyến nghị 35–65 ký tự)
                  </label>
                  <span className="font-mono-tabular text-stone-500">
                    {seoMetrics.titleLength} / 65 ký tự
                  </span>
                </div>
                <input
                  id="yoast-title"
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={title || 'Nhập tiêu đề SEO...'}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                />
                <div className="w-full h-1.5 bg-stone-200 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      seoMetrics.titleLength >= 35 && seoMetrics.titleLength <= 65
                        ? 'bg-emerald-600'
                        : 'bg-amber-600'
                    }`}
                    style={{ width: `${titleLenPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label htmlFor="yoast-desc" className="font-medium text-stone-700">
                    Thẻ Meta Description (Khuyến nghị 100–160 ký tự)
                  </label>
                  <span className="font-mono-tabular text-stone-500">
                    {seoMetrics.descriptionLength} / 160 ký tự
                  </span>
                </div>
                <textarea
                  id="yoast-desc"
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder={excerpt || 'Nhập mô tả chuẩn SEO...'}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                />
                <div className="w-full h-1.5 bg-stone-200 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      seoMetrics.descriptionLength >= 100 && seoMetrics.descriptionLength <= 165
                        ? 'bg-emerald-600'
                        : 'bg-amber-600'
                    }`}
                    style={{ width: `${descLenPct}%` }}
                  />
                </div>
              </div>

              {seoMetrics.recommendations.length > 0 && (
                <div className="pt-2 space-y-1 text-xs text-stone-600">
                  {seoMetrics.recommendations.map((rec, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Publishing Sidebar (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Publish Status & Author */}
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 pb-2 border-b border-stone-200">
              Trạng Thái Xuất Bản
            </h3>

            <div>
              <label htmlFor="wp-status" className="block text-xs font-medium text-stone-700 mb-1">
                Trạng thái hiển thị
              </label>
              <select
                id="wp-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PostStatus)}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
              >
                <option value="publish">Đã xuất bản (Publish)</option>
                <option value="draft">Bản nháp (Draft)</option>
                <option value="trash">Thùng rác (Trash)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wp-author" className="block text-xs font-medium text-stone-700 mb-1">
                Tác giả biên tập
              </label>
              <input
                id="wp-author"
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* Featured Image R2 Picker */}
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 pb-2 border-b border-stone-200">
              Ảnh Đại Diện (Featured Image R2)
            </h3>

            <div className="aspect-16/10 w-full rounded-lg overflow-hidden bg-[#F3EFEA] border border-stone-200">
              <ResilientImage
                src={featuredImage}
                alt="Featured preview"
                className="w-full h-full object-cover"
              />
            </div>

            <input
              type="text"
              value={featuredImage}
              onChange={(e) => setFeaturedImage(e.target.value)}
              placeholder="URL ảnh đại diện..."
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded"
            />

            <button
              type="button"
              onClick={() => setMediaModalMode('featured')}
              className="w-full py-2 px-3 text-xs font-semibold text-stone-800 bg-[#F3EFEA] hover:bg-stone-200 border border-stone-300 rounded-lg transition-colors"
            >
              Chọn Hoặc Tải Ảnh Từ Thư Viện R2
            </button>
          </div>

          {/* Categories Checklist (Only for post_type === 'post') */}
          {postType === 'post' && (
            <>
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 pb-2 border-b border-stone-200">
                  Chuyên Mục (Categories)
                </h3>
                <div className="space-y-2 max-h-44 overflow-y-auto text-xs">
                  {categories.map((cat) => (
                    <label key={cat.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCatIds.includes(cat.id)}
                        onChange={() => handleToggleCat(cat.id)}
                        className="rounded border-stone-300"
                      />
                      <span className="text-stone-800">{cat.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 pb-2 border-b border-stone-200">
                  Thẻ Bài Viết (Tags)
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  {tags.map((tag) => {
                    const active = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleToggleTag(tag.id)}
                        className={`px-2.5 py-1 rounded border transition-colors ${
                          active
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-[#FAF8F5] text-stone-700 border-stone-300'
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* R2 Media Library Picker Modal */}
      {mediaModalMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-[#FAF8F5] border border-stone-300 rounded-2xl p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div>
                <h3 className="text-base font-serif-display font-semibold text-stone-900">
                  Thư Viện Media Cloudflare R2 (fullstack-cms-store-2026-r2)
                </h3>
                <p className="text-xs text-stone-500">
                  Chọn ảnh có sẵn hoặc tải ảnh mới trực tiếp lên R2 Bucket
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3.5 py-1.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Đang tải R2...' : 'Tải File Mới Lên R2'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDirectUploadInModal}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setMediaModalMode('none')}
                  className="px-3 py-1.5 text-xs font-medium text-stone-700 border border-stone-300 rounded-lg"
                >
                  Đóng
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {mediaList.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (mediaModalMode === 'featured') {
                      setFeaturedImage(m.file_url);
                    } else {
                      insertFormatSnippet(
                        `<figure><img src="${m.file_url}" alt="${m.alt_text || m.file_name}" /><figcaption>${m.alt_text || ''}</figcaption></figure>`
                      );
                    }
                    setMediaModalMode('none');
                  }}
                  className="group text-left bg-white border border-stone-200 hover:border-stone-900 rounded-xl overflow-hidden transition-all"
                >
                  <div className="aspect-4/3 bg-[#F3EFEA] overflow-hidden">
                    <ResilientImage
                      src={m.file_url}
                      alt={m.alt_text}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="p-2.5">
                    <div className="text-xs font-medium text-stone-900 truncate">{m.file_name}</div>
                    <div className="text-[11px] text-stone-500 truncate">{m.alt_text}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
