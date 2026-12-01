import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Eye,
  Share2,
  Check,
  MessageSquare,
  List,
  Edit3,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { WPPost, WPComment, WPSiteOptions, MagentoProduct } from '../types';
import {
  extractTableOfContents,
  formatEditorialDate,
  formatVndCurrency,
  matchEditorialShoppableProducts,
} from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface SingleArticleViewProps {
  post: WPPost;
  comments: WPComment[];
  relatedPosts: WPPost[];
  magentoProducts?: MagentoProduct[];
  siteOptions: WPSiteOptions;
  adminToken: string | null;
  onBack: () => void;
  onSelectPost: (slug: string) => void;
  onSelectCategory: (slug: string) => void;
  onSelectTag: (slug: string) => void;
  onEditInAdmin: (post: WPPost) => void;
  onAddToCart?: (product: MagentoProduct, qty?: number) => void;
}

export const SingleArticleView: React.FC<SingleArticleViewProps> = ({
  post,
  comments,
  relatedPosts,
  magentoProducts = [],
  siteOptions,
  adminToken,
  onBack,
  onSelectPost,
  onSelectCategory,
  onSelectTag,
  onEditInAdmin,
  onAddToCart,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedShoppableSku, setAddedShoppableSku] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Dynamically sync document <title> and <meta name="description"> with post SEO metadata
  useEffect(() => {
    const prevTitle = document.title;
    const seoTitle = post.seo_title || `${post.title} — ${siteOptions.site_title}`;
    const seoDesc = post.seo_description || post.excerpt || siteOptions.site_tagline;

    document.title = seoTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', seoDesc);
    }

    return () => {
      document.title = prevTitle;
    };
  }, [post, siteOptions]);

  const { headings, annotatedHtml } = extractTableOfContents(post.content);
  const wordCount = post.content.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 180));

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/#bai-viet/${post.slug}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !authorEmail.trim() || !commentContent.trim()) {
      setCommentFeedback({
        type: 'error',
        message: 'Vui lòng điền đầy đủ Họ tên, Email và Nội dung bình luận.',
      });
      return;
    }

    setSubmittingComment(true);
    setCommentFeedback(null);

    try {
      const res = await fetch('/api/wp/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: post.id,
          author_name: authorName.trim(),
          author_email: authorEmail.trim(),
          content: commentContent.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCommentFeedback({
          type: 'success',
          message:
            data.message ||
            'Bình luận của bạn đã được gửi thành công và đang ở trạng thái chờ duyệt (Pending).',
        });
        setAuthorName('');
        setAuthorEmail('');
        setCommentContent('');
      } else {
        setCommentFeedback({
          type: 'error',
          message: data.error || 'Không thể gửi bình luận.',
        });
      }
    } catch {
      setCommentFeedback({
        type: 'error',
        message: 'Lỗi kết nối tới máy chủ Cloudflare Worker.',
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="max-w-[1260px] mx-auto px-6 py-8 space-y-12">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-semibold text-stone-700 hover:text-stone-900 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay Lại Trang Chủ Ấn Phẩm</span>
        </button>

        <div className="flex items-center gap-3">
          {adminToken && (
            <button
              type="button"
              onClick={() => onEditInAdmin(post)}
              className="px-3.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-800/30 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Chỉnh sửa bài này trong WP-Admin</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            className="px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 bg-white border border-stone-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-emerald-700">Đã sao chép liên kết</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Chia sẻ bài viết</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Article Header */}
      <header className="max-w-4xl mx-auto space-y-5 text-center">
        {/* Unboxed Metadata */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">
          {post.categories.map((cat) => (
            <React.Fragment key={cat.id}>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory(cat.slug);
                  onBack();
                }}
                className="font-semibold text-amber-900 hover:underline"
              >
                {cat.name}
              </button>
              <span aria-hidden="true">·</span>
            </React.Fragment>
          ))}
          <span>Tác giả: {post.author_name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{formatEditorialDate(post.published_at)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{readingTimeMin} phút đọc</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular inline-flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            {post.view_count.toLocaleString('vi-VN')} lượt xem
          </span>
        </div>

        <h1
          className="font-serif-display text-3xl md:text-4xl lg:text-[42px] font-semibold text-stone-900 leading-[1.18]"
          style={{ textWrap: 'balance' }}
        >
          {post.title}
        </h1>

        {post.excerpt && (
          <p className="text-base md:text-lg text-stone-600 max-w-3xl mx-auto leading-relaxed">
            {post.excerpt}
          </p>
        )}
      </header>

      {/* Featured Image */}
      {post.featured_image && (
        <figure className="max-w-5xl mx-auto">
          <div className="aspect-16/9 w-full rounded-2xl overflow-hidden bg-[#F3EFEA] border border-stone-200">
            <ResilientImage
              src={post.featured_image}
              alt={post.title}
              className="w-full h-full object-cover"
            />
          </div>
          <figcaption className="text-xs text-stone-500 italic mt-2.5 text-center">
            Hình minh họa lưu trữ trên Cloudflare R2 · Slug: /bai-viet/{post.slug}
          </figcaption>
        </figure>
      )}

      {/* Asymmetric Reading Canvas: Table of Contents (Left/Sidebar) + Editorial Prose (Center) */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Automatic Table of Contents from H2/H3 */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
          {headings.length > 0 && (
            <div className="p-5 bg-white border border-stone-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 pb-2.5 border-b border-stone-200 text-xs font-semibold text-stone-900">
                <List className="w-4 h-4 text-amber-900" />
                <span>Mục Lục Bài Viết Tự Động</span>
              </div>
              <nav aria-label="Mục lục bài viết" className="space-y-2 text-xs">
                {headings.map((h) => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById(h.id);
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`block text-stone-600 hover:text-amber-900 transition-colors leading-snug ${
                      h.level === 3 ? 'pl-4 text-[11px] text-stone-500' : 'font-medium'
                    }`}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            </div>
          )}

          {/* SEO Metadata Verification Card */}
          <div className="p-5 bg-[#F3EFEA] border border-stone-200/90 rounded-xl space-y-2 text-xs">
            <div className="font-semibold text-stone-900">Thông Số SEO & Cấu Trúc D1</div>
            <div className="text-stone-600 space-y-1">
              <div>
                <span className="text-stone-500">SEO Title:</span>{' '}
                <span className="font-medium text-stone-800">{post.seo_title || post.title}</span>
              </div>
              <div>
                <span className="text-stone-500">Slug chuẩn hóa:</span>{' '}
                <code className="font-mono-tabular text-amber-900">/{post.slug}</code>
              </div>
            </div>
          </div>

          {/* Upgrade 1: Shop the Story (Magento Products Featured in Editorial Article) */}
          {magentoProducts.length > 0 && (
            <div className="p-5 bg-white border border-stone-200 rounded-xl space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-stone-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-900">
                  <ShoppingBag className="w-4 h-4 text-amber-900" />
                  <span>Tác Phẩm Trong Bài (Shop the Story)</span>
                </div>
                <span className="text-[11px] font-mono-tabular text-amber-900 font-semibold">
                  Magento D1
                </span>
              </div>
              <div className="space-y-3">
                {matchEditorialShoppableProducts(post, magentoProducts, 2).map((prod) => {
                  const isAdded = addedShoppableSku === prod.sku;
                  return (
                    <div
                      key={prod.sku}
                      className="p-3 rounded-xl bg-[#FBF9F5] border border-stone-200 space-y-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                          <ResilientImage
                            src={prod.image_url}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono-tabular text-amber-900 font-semibold">
                            {prod.sku}
                          </div>
                          <div className="text-xs font-semibold text-stone-900 line-clamp-2">
                            {prod.name}
                          </div>
                          <div className="text-xs font-mono-tabular font-bold text-stone-900 mt-0.5">
                            {formatVndCurrency(prod.price)}
                          </div>
                        </div>
                      </div>
                      {onAddToCart && (
                        <button
                          type="button"
                          disabled={prod.stock_qty <= 0}
                          onClick={() => {
                            onAddToCart(prod, 1);
                            setAddedShoppableSku(prod.sku);
                            window.setTimeout(() => setAddedShoppableSku(null), 1600);
                          }}
                          className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                            isAdded
                              ? 'bg-emerald-800 text-white'
                              : 'bg-stone-900 hover:bg-amber-900 text-white'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{isAdded ? 'Đã thêm vào giỏ' : 'Mua Ngay Từ Bài Viết'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Main Editorial Article Prose (constrained to 65-75ch) */}
        <div className="lg:col-span-8 space-y-10">
          <div
            className="bg-white border border-stone-200 rounded-2xl p-8 md:p-10 editorial-prose text-stone-800 leading-[1.8] text-base space-y-5 [&_h2]:font-serif-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-stone-900 [&_h2]:pt-4 [&_h2]:pb-1 [&_h3]:font-serif-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-stone-900 [&_h3]:pt-2 [&_blockquote]:my-6 [&_blockquote]:py-4 [&_blockquote]:px-6 [&_blockquote]:bg-[#FAF8F5] [&_blockquote]:border-y [&_blockquote]:border-stone-300 [&_blockquote]:font-serif-display [&_blockquote]:italic [&_blockquote]:text-lg [&_blockquote]:text-stone-800 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_code]:font-mono-tabular [&_code]:bg-stone-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_img]:rounded-xl [&_img]:my-4"
            dangerouslySetInnerHTML={{ __html: annotatedHtml }}
          />

          {/* Tags Footer */}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-stone-500">
              <span className="font-semibold text-stone-800">Thẻ chủ đề:</span>
              {post.tags.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTag(t.slug);
                    onBack();
                  }}
                  className="text-stone-600 hover:text-amber-900 underline"
                >
                  #{t.name}
                </button>
              ))}
            </div>
          )}

          {/* Comments Section (Only for posts) */}
          {post.post_type === 'post' && (
            <section className="bg-white border border-stone-200 rounded-2xl p-8 space-y-8">
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-amber-900" />
                  <h2 className="text-lg font-serif-display font-semibold text-stone-900">
                    Thảo Luận Độc Giả ({comments.length} bình luận đã duyệt)
                  </h2>
                </div>
              </div>

              {/* Approved Comments List */}
              {comments.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Chưa có bình luận nào được hiển thị. Hãy là độc giả đầu tiên chia sẻ góc nhìn chuyên môn.
                </p>
              ) : (
                <div className="divide-y divide-stone-200">
                  {comments.map((c) => (
                    <div key={c.id} className="py-4 first:pt-0 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-stone-900">{c.author_name}</span>
                        <span className="font-mono-tabular text-stone-400">
                          {formatEditorialDate(c.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-stone-700 leading-relaxed">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Submit Comment Form */}
              <form
                onSubmit={handleSubmitComment}
                className="pt-6 border-t border-stone-200 space-y-4"
              >
                <h3 className="text-sm font-semibold text-stone-900">
                  Gửi Bình Luận Mới (Trạng thái mặc định: Pending chờ duyệt)
                </h3>

                {commentFeedback && (
                  <div
                    className={`p-3.5 rounded-xl border flex items-center gap-2 text-xs ${
                      commentFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {commentFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{commentFeedback.message}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="comment-author"
                      className="block text-xs font-medium text-stone-700 mb-1"
                    >
                      Họ và tên *
                    </label>
                    <input
                      id="comment-author"
                      type="text"
                      required
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full px-3.5 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comment-email"
                      className="block text-xs font-medium text-stone-700 mb-1"
                    >
                      Địa chỉ Email *
                    </label>
                    <input
                      id="comment-email"
                      type="email"
                      required
                      value={authorEmail}
                      onChange={(e) => setAuthorEmail(e.target.value)}
                      placeholder="reader@domain.vn"
                      className="w-full px-3.5 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="comment-content"
                    className="block text-xs font-medium text-stone-700 mb-1"
                  >
                    Nội dung trao đổi *
                  </label>
                  <textarea
                    id="comment-content"
                    rows={3}
                    required
                    value={commentContent}
                    onChange={(e) => setCommentContent(e.target.value)}
                    placeholder="Chia sẻ nhận định hoặc câu hỏi của bạn về bài viết..."
                    className="w-full px-3.5 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingComment}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    {submittingComment ? 'Đang gửi...' : 'Gửi Bình Luận'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>

      {/* Related Posts Section */}
      {relatedPosts.length > 0 && (
        <section className="max-w-5xl mx-auto pt-8 border-t border-stone-200 space-y-6">
          <h2 className="text-xl font-serif-display font-semibold text-stone-900">
            Bài Viết Cùng Chuyên Mục
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((rel) => (
              <article
                key={rel.id}
                onClick={() => onSelectPost(rel.slug)}
                className="group bg-white border border-stone-200 rounded-xl overflow-hidden cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-16/10 bg-[#F3EFEA] overflow-hidden">
                    <ResilientImage
                      src={rel.featured_image}
                      alt={rel.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="text-[11px] text-stone-500 font-mono-tabular">
                      {formatEditorialDate(rel.published_at)} · {rel.view_count} lượt xem
                    </div>
                    <h3 className="text-sm font-serif-display font-semibold text-stone-900 group-hover:text-amber-900 line-clamp-2">
                      {rel.title}
                    </h3>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
