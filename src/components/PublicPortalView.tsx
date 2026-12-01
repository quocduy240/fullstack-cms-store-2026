import React from 'react';
import { Search, ArrowRight, Eye, Clock, BookOpen, Rss, FileCode2, X } from 'lucide-react';
import { WPPost, WPTerm, WPSiteOptions } from '../types';
import { formatEditorialDate } from '../utils/wpHelpers';
import { ResilientImage } from './ResilientImage';

interface PublicPortalViewProps {
  posts: WPPost[];
  categories: WPTerm[];
  tags: WPTerm[];
  siteOptions: WPSiteOptions;
  dataSource: string;
  selectedCategory: string;
  selectedTag: string;
  searchQuery: string;
  onSelectCategory: (slug: string) => void;
  onSelectTag: (slug: string) => void;
  onSearchChange: (q: string) => void;
  onOpenPost: (slug: string) => void;
}

export const PublicPortalView: React.FC<PublicPortalViewProps> = ({
  posts,
  categories,
  tags,
  siteOptions,
  dataSource,
  selectedCategory,
  selectedTag,
  searchQuery,
  onSelectCategory,
  onSelectTag,
  onSearchChange,
  onOpenPost,
}) => {
  const publishedPosts = posts.filter((p) => p.status === 'publish' && p.post_type === 'post');

  const isFiltered = Boolean(selectedCategory || selectedTag || searchQuery.trim());
  const heroPost = !isFiltered && publishedPosts.length > 0 ? publishedPosts[0] : null;
  const gridPosts = heroPost ? publishedPosts.slice(1) : publishedPosts;

  // Most viewed posts for right sidebar
  const popularPosts = [...publishedPosts]
    .sort((a, b) => (b.view_count || 0) - (a.view_count || 0))
    .slice(0, 4);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);
  const activeTagObj = tags.find((t) => t.slug === selectedTag);

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-12">
      {/* Editorial Utility & Live Search Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div className="space-y-1">
          <div className="text-xs text-stone-500 flex items-center gap-2">
            <span>Ấn Phẩm Biên Tập Số</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Edge Source: {dataSource}</span>
            <span aria-hidden="true">·</span>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-900 underline inline-flex items-center gap-1"
            >
              <FileCode2 className="w-3 h-3" />
              <span>Sitemap.xml</span>
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/rss.xml"
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-900 underline inline-flex items-center gap-1"
            >
              <Rss className="w-3 h-3" />
              <span>RSS Feed</span>
            </a>
          </div>
          <p className="text-sm text-stone-600">{siteOptions.site_tagline}</p>
        </div>

        {/* Instant Search Bar & Category Quick Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-[260px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm kiếm bài viết, chủ đề, tác giả..."
              aria-label="Tìm kiếm bài viết"
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Taxonomy / Search Banner */}
      {isFiltered && (
        <div className="p-5 bg-[#F2EFE9] border border-stone-300/80 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-amber-900 font-medium">Đang lọc nội dung lưu trữ</div>
            <h1 className="text-xl font-serif-display font-semibold text-stone-900">
              {activeCategoryObj
                ? `Chuyên mục: ${activeCategoryObj.name}`
                : activeTagObj
                ? `Chủ đề: #${activeTagObj.name}`
                : `Kết quả tìm kiếm cho "${searchQuery}"`}
            </h1>
            {activeCategoryObj?.description && (
              <p className="text-xs text-stone-600">{activeCategoryObj.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('');
              onSelectTag('');
              onSearchChange('');
            }}
            className="px-4 py-2 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg whitespace-nowrap shrink-0"
          >
            Xem Toàn Bộ Ấn Phẩm
          </button>
        </div>
      )}

      {/* Tier 1: Featured Hero Post (Lead Story) */}
      {heroPost && (
        <section aria-label="Bài viết tiêu điểm">
          <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#F3EFEA] border border-stone-200/90 rounded-2xl overflow-hidden">
            <div
              onClick={() => onOpenPost(heroPost.slug)}
              className="lg:col-span-7 relative min-h-[320px] lg:min-h-[440px] bg-stone-200 cursor-pointer overflow-hidden group"
            >
              <ResilientImage
                src={heroPost.featured_image}
                alt={heroPost.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
            </div>

            <div className="lg:col-span-5 p-8 lg:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                {/* Unboxed Metadata with typographic separators */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-amber-900 font-medium">
                  <span>Tiêu Điểm Biên Tập</span>
                  {heroPost.categories[0] && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onSelectCategory(heroPost.categories[0].slug)}
                        className="hover:underline"
                      >
                        {heroPost.categories[0].name}
                      </button>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-stone-500">
                    {formatEditorialDate(heroPost.published_at)}
                  </span>
                </div>

                <h1
                  onClick={() => onOpenPost(heroPost.slug)}
                  className="font-serif-display text-2xl lg:text-3xl font-semibold text-stone-900 leading-[1.2] hover:text-amber-900 transition-colors cursor-pointer"
                  style={{ textWrap: 'balance' }}
                >
                  {heroPost.title}
                </h1>

                <p className="text-sm text-stone-600 leading-relaxed line-clamp-4">
                  {heroPost.excerpt}
                </p>
              </div>

              <div className="pt-6 border-t border-stone-300/70 flex items-center justify-between gap-4">
                <div className="text-xs text-stone-500 space-y-0.5">
                  <div className="font-medium text-stone-800">{heroPost.author_name}</div>
                  <div className="font-mono-tabular flex items-center gap-2">
                    <span>{heroPost.view_count.toLocaleString('vi-VN')} lượt đọc</span>
                    <span>·</span>
                    <span>5 phút đọc</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPost(heroPost.slug)}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Đọc Bài Viết</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Tier 2 & 3: Main Article Grid (8 Cols) + Right Curatorial Sidebar (4 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left 8 Columns: Latest Articles Grid */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-stone-200">
            <h2 className="text-xl font-serif-display font-semibold text-stone-900">
              {isFiltered ? `Danh Sách Bài Viết (${gridPosts.length})` : '01. Chuyên Khảo Mới Xuất Bản'}
            </h2>

            {/* Functional Category Filter Tabs */}
            <div className="hidden sm:flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => onSelectCategory('')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === ''
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Tất cả
              </button>
              {categories.slice(0, 3).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.slug)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat.slug
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {gridPosts.length === 0 ? (
            <div className="p-12 bg-white border border-stone-200 rounded-xl text-center space-y-3">
              <BookOpen className="w-8 h-8 text-stone-400 mx-auto stroke-[1.5]" />
              <div className="text-base font-medium text-stone-800">
                Không tìm thấy bài viết nào khớp với bộ lọc hiện tại
              </div>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Hãy thử xóa bộ lọc chuyên mục hoặc tìm kiếm với từ khóa khác, hoặc mở trình soạn thảo WP-Admin để xuất bản bài viết mới.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {gridPosts.map((post) => {
                const wordCount = post.content.replace(/<[^>]+>/g, ' ').split(/\s+/).length;
                const readMin = Math.max(1, Math.ceil(wordCount / 180));
                return (
                  <article
                    key={post.id}
                    className="group bg-white border border-stone-200/90 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div>
                      <div
                        onClick={() => onOpenPost(post.slug)}
                        className="aspect-16/10 w-full bg-[#F3EFEA] overflow-hidden cursor-pointer"
                      >
                        <ResilientImage
                          src={post.featured_image}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      </div>

                      <div className="p-6 space-y-2.5">
                        {/* Unboxed Metadata */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                          {post.categories[0] ? (
                            <button
                              type="button"
                              onClick={() => onSelectCategory(post.categories[0].slug)}
                              className="font-medium text-amber-900 hover:underline"
                            >
                              {post.categories[0].name}
                            </button>
                          ) : (
                            <span>Chuyên khảo</span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {formatEditorialDate(post.published_at)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{readMin} phút đọc</span>
                        </div>

                        <h3
                          onClick={() => onOpenPost(post.slug)}
                          className="text-lg font-serif-display font-semibold text-stone-900 group-hover:text-amber-900 transition-colors cursor-pointer line-clamp-2 leading-snug"
                        >
                          {post.title}
                        </h3>

                        <p className="text-xs text-stone-600 line-clamp-3 leading-relaxed">
                          {post.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                      <span className="font-medium text-stone-700">{post.author_name}</span>
                      <div className="flex items-center gap-3 font-mono-tabular">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-stone-400" />
                          {post.view_count.toLocaleString('vi-VN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenPost(post.slug)}
                          className="font-semibold text-stone-900 hover:text-amber-900 inline-flex items-center gap-1"
                        >
                          <span>Đọc tiếp</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Columns: WordPress Editorial Sidebar */}
        <aside className="lg:col-span-4 space-y-8">
          {/* Widget 1: Categories Directory */}
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="pb-3 border-b border-stone-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">02. Chuyên Mục Ấn Phẩm</h3>
              <span className="text-xs font-mono-tabular text-stone-400">
                {categories.length} mục
              </span>
            </div>

            <div className="divide-y divide-stone-100 text-xs">
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(isSelected ? '' : cat.slug)}
                    className={`w-full py-2.5 flex items-center justify-between text-left transition-colors ${
                      isSelected
                        ? 'text-amber-900 font-semibold'
                        : 'text-stone-700 hover:text-stone-900'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span className="font-mono-tabular text-stone-400">
                      ({cat.count ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Widget 2: Most Viewed Articles */}
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="pb-3 border-b border-stone-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">03. Bài Viết Đọc Nhiều Nhất</h3>
              <Clock className="w-4 h-4 text-stone-400" />
            </div>

            <div className="divide-y divide-stone-100">
              {popularPosts.map((pop, idx) => (
                <div key={pop.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3.5">
                  <span className="font-mono-tabular text-xs font-semibold text-amber-900 pt-0.5">
                    0{idx + 1}.
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h4
                      onClick={() => onOpenPost(pop.slug)}
                      className="text-xs font-semibold text-stone-900 hover:text-amber-900 cursor-pointer leading-snug line-clamp-2"
                    >
                      {pop.title}
                    </h4>
                    <div className="text-[11px] text-stone-500 font-mono-tabular">
                      {pop.view_count.toLocaleString('vi-VN')} lượt xem ·{' '}
                      {formatEditorialDate(pop.published_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Widget 3: Editorial Tag Directory */}
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <div className="pb-3 border-b border-stone-200">
              <h3 className="text-sm font-semibold text-stone-900">04. Chỉ Mục Từ Khóa (Tags)</h3>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
              {tags.map((tag) => {
                const isSelected = selectedTag === tag.slug;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => onSelectTag(isSelected ? '' : tag.slug)}
                    className={`transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'text-amber-900 font-semibold underline'
                        : 'text-stone-600 hover:text-stone-900 hover:underline'
                    }`}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
