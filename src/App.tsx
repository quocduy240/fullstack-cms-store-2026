import { useEffect, useState, useCallback } from 'react';
import {
  WPPost,
  WPTerm,
  WPComment,
  WPMediaItem,
  WPSiteOptions,
  WPNavMenuItem,
} from './types';
import {
  INITIAL_POSTS,
  INITIAL_TERMS,
  INITIAL_COMMENTS,
  INITIAL_MEDIA,
  INITIAL_SITE_OPTIONS,
} from './data/seedData';
import { PublicPortalView } from './components/PublicPortalView';
import { SingleArticleView } from './components/SingleArticleView';
import { WPAdminDashboardView } from './components/WPAdminDashboardView';
import { AdminAuthModal } from './components/AdminAuthModal';

type ViewMode = 'portal' | 'single' | 'wp-admin';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('portal');
  const [posts, setPosts] = useState<WPPost[]>(INITIAL_POSTS);
  const [dataSource, setDataSource] = useState<string>('D1_DATABASE');
  const [categories, setCategories] = useState<WPTerm[]>(
    INITIAL_TERMS.filter((t) => t.taxonomy === 'category')
  );
  const [tags, setTags] = useState<WPTerm[]>(
    INITIAL_TERMS.filter((t) => t.taxonomy === 'tag')
  );
  const [comments, setComments] = useState<WPComment[]>(INITIAL_COMMENTS);
  const [mediaList, setMediaList] = useState<WPMediaItem[]>(INITIAL_MEDIA);
  const [siteOptions, setSiteOptions] = useState<WPSiteOptions>(INITIAL_SITE_OPTIONS);

  // Filtering & Active Single Post state
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePost, setActivePost] = useState<WPPost | null>(null);
  const [activePostComments, setActivePostComments] = useState<WPComment[]>([]);
  const [activeRelatedPosts, setActiveRelatedPosts] = useState<WPPost[]>([]);
  const [adminInitialEditPost, setAdminInitialEditPost] = useState<WPPost | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('ADMIN_TOKEN');
    } catch {
      return null;
    }
  });
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const fetchPublicContent = useCallback(async () => {
    try {
      const [postsRes, taxRes, settingsRes] = await Promise.all([
        fetch('/api/wp/posts?post_type=all&limit=50'),
        fetch('/api/wp/taxonomies'),
        fetch('/api/wp/settings'),
      ]);

      if (postsRes.ok) {
        const pJson = await postsRes.json();
        if (Array.isArray(pJson.data) && pJson.data.length > 0) {
          setPosts(pJson.data);
          setDataSource(pJson.source || 'D1_DATABASE');
        }
      }

      if (taxRes.ok) {
        const tJson = await taxRes.json();
        if (Array.isArray(tJson.categories)) setCategories(tJson.categories);
        if (Array.isArray(tJson.tags)) setTags(tJson.tags);
      }

      if (settingsRes.ok) {
        const sJson = await settingsRes.json();
        if (sJson.data && sJson.data.site_title) {
          setSiteOptions(sJson.data);
        }
      }
    } catch {
      // Automatic Rich Mock Fallback (6+ Vietnamese posts, 4 categories, dynamic menu)
    }
  }, []);

  const fetchAdminData = useCallback(
    async (token: string | null) => {
      if (!token) return;
      try {
        const [admPostsRes, admCommentsRes, admMediaRes] = await Promise.all([
          fetch('/api/admin/posts', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/comments', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/media', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (admPostsRes.ok) {
          const json = await admPostsRes.json();
          if (Array.isArray(json.data)) setPosts(json.data);
        }
        if (admCommentsRes.ok) {
          const json = await admCommentsRes.json();
          if (Array.isArray(json.data)) setComments(json.data);
        }
        if (admMediaRes.ok) {
          const json = await admMediaRes.json();
          if (Array.isArray(json.data)) setMediaList(json.data);
        }
      } catch {
        // Fallback to seed admin collections
      }
    },
    []
  );

  const refreshAll = useCallback(async () => {
    await fetchPublicContent();
    if (adminToken) {
      await fetchAdminData(adminToken);
    }
  }, [fetchPublicContent, fetchAdminData, adminToken]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleOpenPostBySlug = async (slug: string) => {
    try {
      const res = await fetch(`/api/wp/posts/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setActivePost(json.data);
          setActivePostComments(Array.isArray(json.comments) ? json.comments : []);
          setActiveRelatedPosts(Array.isArray(json.related) ? json.related : []);
          setViewMode('single');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          await fetchPublicContent();
          return;
        }
      }
    } catch {
      // Fallback to in-memory seed post
    }

    const fallback = posts.find((p) => p.slug === slug);
    if (fallback) {
      setActivePost({ ...fallback, view_count: fallback.view_count + 1 });
      setActivePostComments(
        comments.filter((c) => c.post_id === fallback.id && c.status === 'approved')
      );
      setActiveRelatedPosts(
        posts.filter((p) => p.id !== fallback.id && p.post_type === 'post').slice(0, 3)
      );
      setViewMode('single');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavMenuClick = (item: WPNavMenuItem) => {
    if (item.type === 'home' || item.slug === '/') {
      setSelectedCategory('');
      setSelectedTag('');
      setSearchQuery('');
      setViewMode('portal');
      return;
    }
    if (item.type === 'category') {
      setSelectedCategory(item.slug);
      setSelectedTag('');
      setViewMode('portal');
      return;
    }
    if (item.type === 'page') {
      handleOpenPostBySlug(item.slug);
      return;
    }
  };

  // Filtered posts for Portal View
  const filteredPosts = posts.filter((p) => {
    if (p.status !== 'publish' || p.post_type !== 'post') return false;
    if (selectedCategory && !p.categories.some((c) => c.slug === selectedCategory)) {
      return false;
    }
    if (selectedTag && !p.tags.some((t) => t.slug === selectedTag)) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (
      q &&
      !p.title.toLowerCase().includes(q) &&
      !p.excerpt.toLowerCase().includes(q) &&
      !p.content.toLowerCase().includes(q) &&
      !p.author_name.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const navMenuItems = (siteOptions.navigation_menu || []).slice(0, 5);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-stone-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-xs border-b border-stone-200">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              setSelectedCategory('');
              setSelectedTag('');
              setSearchQuery('');
              setViewMode('portal');
            }}
            className="text-xl font-serif-display font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0"
          >
            {siteOptions.site_title}
          </a>

          {/* Zone 2: 4–5 concise single-line text navigation links from options */}
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center gap-6 text-sm font-medium text-stone-600 overflow-x-auto"
          >
            {navMenuItems.map((item, idx) => {
              const isCurrent =
                (viewMode === 'portal' &&
                  item.type === 'home' &&
                  !selectedCategory &&
                  !selectedTag) ||
                (viewMode === 'portal' &&
                  item.type === 'category' &&
                  selectedCategory === item.slug) ||
                (viewMode === 'single' && activePost?.slug === item.slug);

              return (
                <a
                  key={idx}
                  href={`#${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavMenuClick(item);
                  }}
                  className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                    isCurrent
                      ? 'text-stone-900 border-b-2 border-stone-900 font-semibold'
                      : 'hover:text-stone-900'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action button (Quản trị WP-Admin) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (adminToken) {
                  setAdminInitialEditPost(null);
                  setViewMode(viewMode === 'wp-admin' ? 'portal' : 'wp-admin');
                } else {
                  setIsAdminModalOpen(true);
                }
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'wp-admin'
                  ? 'bg-amber-900 text-white hover:bg-amber-950'
                  : adminToken
                  ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              {viewMode === 'wp-admin'
                ? 'Xem Trang Độc Giả'
                : adminToken
                ? 'Quản trị WP-Admin'
                : 'Quản trị (Admin)'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {viewMode === 'portal' && (
          <PublicPortalView
            posts={filteredPosts}
            categories={categories}
            tags={tags}
            siteOptions={siteOptions}
            dataSource={dataSource}
            selectedCategory={selectedCategory}
            selectedTag={selectedTag}
            searchQuery={searchQuery}
            onSelectCategory={(slug) => {
              setSelectedCategory(slug);
              setSelectedTag('');
            }}
            onSelectTag={(slug) => {
              setSelectedTag(slug);
              setSelectedCategory('');
            }}
            onSearchChange={setSearchQuery}
            onOpenPost={handleOpenPostBySlug}
          />
        )}

        {viewMode === 'single' && activePost && (
          <SingleArticleView
            post={activePost}
            comments={activePostComments}
            relatedPosts={activeRelatedPosts}
            siteOptions={siteOptions}
            adminToken={adminToken}
            onBack={() => setViewMode('portal')}
            onSelectPost={handleOpenPostBySlug}
            onSelectCategory={(slug) => setSelectedCategory(slug)}
            onSelectTag={(slug) => setSelectedTag(slug)}
            onEditInAdmin={(post) => {
              setAdminInitialEditPost(post);
              setViewMode('wp-admin');
            }}
          />
        )}

        {viewMode === 'wp-admin' && adminToken && (
          <WPAdminDashboardView
            adminToken={adminToken}
            posts={posts}
            categories={categories}
            tags={tags}
            comments={comments}
            mediaList={mediaList}
            siteOptions={siteOptions}
            initialEditPost={adminInitialEditPost}
            onRefreshAll={refreshAll}
            onViewPostInPublic={handleOpenPostBySlug}
          />
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-stone-200 bg-[#F3EFEA] py-8 px-6 text-xs text-stone-600">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            {siteOptions.site_title} · {siteOptions.site_tagline}
          </div>
          <div className="flex items-center gap-4 font-mono-tabular text-stone-500">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:underline">
              Sitemap.xml
            </a>
            <span>·</span>
            <a href="/rss.xml" target="_blank" rel="noreferrer" className="hover:underline">
              RSS 2.0
            </a>
            <span>·</span>
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="hover:text-stone-900 underline"
            >
              {adminToken ? 'Cấu hình Token' : 'Đăng nhập Admin'}
            </button>
          </div>
        </div>
      </footer>

      {/* Admin Token Modal */}
      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        adminToken={adminToken}
        onAuthenticated={async (token) => {
          setAdminToken(token);
          await fetchAdminData(token);
          setViewMode('wp-admin');
        }}
        onLogout={() => {
          setAdminToken(null);
          setViewMode('portal');
        }}
      />
    </div>
  );
}
