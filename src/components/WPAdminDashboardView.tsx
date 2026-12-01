import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  Files,
  FolderTree,
  Image as ImageIcon,
  MessageSquare,
  Settings,
  Plus,
  Edit3,
  Trash2,
  Check,
  UploadCloud,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  PackageCheck,
} from 'lucide-react';
import {
  WPPost,
  WPTerm,
  WPComment,
  WPMediaItem,
  WPSiteOptions,
  WPNavMenuItem,
  PostType,
  MagentoOrder,
  MagentoProduct,
  MagentoSyncLog,
} from '../types';
import {
  formatEditorialDate,
  formatFileSize,
  generateVietnameseSlug,
} from '../utils/wpHelpers';
import { WPRichEditor } from './WPRichEditor';
import { ResilientImage } from './ResilientImage';
import { MagentoAdminSalesPanel } from './MagentoAdminSalesPanel';

export type WPAdminSection =
  | 'dashboard'
  | 'magento-orders'
  | 'magento-catalog'
  | 'posts'
  | 'pages'
  | 'terms'
  | 'media'
  | 'comments'
  | 'settings';

interface WPAdminDashboardViewProps {
  adminToken: string;
  posts: WPPost[];
  categories: WPTerm[];
  tags: WPTerm[];
  comments: WPComment[];
  mediaList: WPMediaItem[];
  siteOptions: WPSiteOptions;
  orders: MagentoOrder[];
  products: MagentoProduct[];
  syncLogs: MagentoSyncLog[];
  initialSection?: WPAdminSection;
  initialEditPost?: WPPost | null;
  onRefreshAll: () => Promise<void>;
  onViewPostInPublic: (slug: string) => void;
}

export const WPAdminDashboardView: React.FC<WPAdminDashboardViewProps> = ({
  adminToken,
  posts,
  categories,
  tags,
  comments,
  mediaList,
  siteOptions,
  orders,
  products,
  syncLogs,
  initialSection = 'dashboard',
  initialEditPost = null,
  onRefreshAll,
  onViewPostInPublic,
}) => {
  const [activeSection, setActiveSection] = useState<WPAdminSection>(
    initialEditPost ? (initialEditPost.post_type === 'page' ? 'pages' : 'posts') : initialSection
  );
  const [editingPost, setEditingPost] = useState<WPPost | null>(initialEditPost);
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(Boolean(initialEditPost));
  const [editorPostType, setEditorPostType] = useState<PostType>(
    initialEditPost?.post_type || 'post'
  );

  // Taxonomy form state
  const [newTermName, setNewTermName] = useState('');
  const [newTermSlug, setNewTermSlug] = useState('');
  const [newTermTaxonomy, setNewTermTaxonomy] = useState<'category' | 'tag'>('category');
  const [newTermDesc, setNewTermDesc] = useState('');

  // Settings form state
  const [optTitle, setOptTitle] = useState(siteOptions.site_title);
  const [optTagline, setOptTagline] = useState(siteOptions.site_tagline);
  const [optLogo, setOptLogo] = useState(siteOptions.site_logo);
  const [optMenu, setOptMenu] = useState<WPNavMenuItem[]>(siteOptions.navigation_menu);
  const [optHeaderScript, setOptHeaderScript] = useState(siteOptions.header_script);
  const [optFooterScript, setOptFooterScript] = useState(siteOptions.footer_script);
  const [newMenuLabel, setNewMenuLabel] = useState('');
  const [newMenuSlug, setNewMenuSlug] = useState('');
  const [newMenuType, setNewMenuType] = useState<WPNavMenuItem['type']>('category');

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const allBlogPosts = posts.filter((p) => p.post_type === 'post');
  const allStaticPages = posts.filter((p) => p.post_type === 'page');
  const totalViews = posts.reduce((s, p) => s + (p.view_count || 0), 0);
  const pendingCommentsCount = comments.filter((c) => c.status === 'pending').length;

  const handleOpenNewPost = (type: PostType) => {
    setEditorPostType(type);
    setEditingPost(null);
    setIsEditorOpen(true);
    setActiveSection(type === 'page' ? 'pages' : 'posts');
  };

  const handleOpenEditPost = (post: WPPost) => {
    setEditorPostType(post.post_type);
    setEditingPost(post);
    setIsEditorOpen(true);
    setActiveSection(post.post_type === 'page' ? 'pages' : 'posts');
  };

  const handleDeletePost = async (post: WPPost) => {
    const res = await fetch(`/api/admin/posts/${post.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Đã xóa "${post.title}" khỏi bảng posts trên D1 và làm mới KV Cache.`,
      });
      await onRefreshAll();
    }
  };

  const handleCreateTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermName.trim()) return;

    const res = await fetch('/api/admin/terms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: newTermName.trim(),
        slug: newTermSlug.trim() || generateVietnameseSlug(newTermName),
        taxonomy: newTermTaxonomy,
        description: newTermDesc.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setNewTermName('');
      setNewTermSlug('');
      setNewTermDesc('');
      setFeedback({
        type: 'success',
        message: `Đã tạo ${newTermTaxonomy === 'category' ? 'Chuyên mục' : 'Thẻ'} mới trên D1.`,
      });
      await onRefreshAll();
    }
  };

  const handleDeleteTerm = async (term: WPTerm) => {
    const res = await fetch(`/api/admin/terms/${term.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback({ type: 'success', message: `Đã xóa "${term.name}" khỏi bảng terms.` });
      await onRefreshAll();
    }
  };

  const handleUpdateCommentStatus = async (
    comment: WPComment,
    status: 'approved' | 'pending' | 'spam'
  ) => {
    const res = await fetch(`/api/admin/comments/${comment.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Đã cập nhật trạng thái bình luận #${comment.id} thành "${status}".`,
      });
      await onRefreshAll();
    }
  };

  const handleDeleteComment = async (comment: WPComment) => {
    const res = await fetch(`/api/admin/comments/${comment.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback({ type: 'success', message: `Đã xóa bình luận của ${comment.author_name}.` });
      await onRefreshAll();
    }
  };

  const handleUploadMediaFile = async (file: File): Promise<WPMediaItem | null> => {
    setUploadingMedia(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('alt_text', file.name.replace(/\.[^.]+$/, ''));

      const res = await fetch('/api/admin/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: `Đã tải file "${file.name}" lên Cloudflare R2 và ghi metadata vào D1.`,
        });
        await onRefreshAll();
        return (
          data.data || {
            id: data.id || Date.now(),
            file_name: file.name,
            file_key: data.key,
            file_url: data.url,
            file_type: file.type,
            file_size: file.size,
            alt_text: file.name,
            created_at: new Date().toISOString(),
          }
        );
      } else {
        setFeedback({ type: 'error', message: data.error || 'Lỗi khi tải lên R2.' });
        return null;
      }
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDeleteMedia = async (item: WPMediaItem) => {
    const res = await fetch(`/api/admin/media/${item.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Đã xóa đồng bộ file "${item.file_name}" khỏi Cloudflare R2 và bảng media D1.`,
      });
      await onRefreshAll();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        site_title: optTitle,
        site_tagline: optTagline,
        site_logo: optLogo,
        navigation_menu: optMenu,
        header_script: optHeaderScript,
        footer_script: optFooterScript,
      }),
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: 'Đã lưu cấu hình website vào bảng options trên D1 và làm mới KV Cache.',
      });
      await onRefreshAll();
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const navItems: { id: WPAdminSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'dashboard',
      label: 'Bảng Tin (Dashboard)',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'magento-orders',
      label: `Đơn Hàng Magento (${orders.length})`,
      icon: <PackageCheck className="w-4 h-4" />,
      badge: pendingOrdersCount,
    },
    {
      id: 'magento-catalog',
      label: `Sản Phẩm & Kho (${products.length})`,
      icon: <ShoppingBag className="w-4 h-4" />,
    },
    {
      id: 'posts',
      label: `Bài Viết CMS (${allBlogPosts.length})`,
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'pages',
      label: `Trang Tĩnh (${allStaticPages.length})`,
      icon: <Files className="w-4 h-4" />,
    },
    {
      id: 'terms',
      label: 'Chuyên Mục & Thẻ',
      icon: <FolderTree className="w-4 h-4" />,
    },
    {
      id: 'media',
      label: `Thư Viện Media R2 (${mediaList.length})`,
      icon: <ImageIcon className="w-4 h-4" />,
    },
    {
      id: 'comments',
      label: 'Bình Luận',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: pendingCommentsCount,
    },
    {
      id: 'settings',
      label: 'Cài Đặt Chung',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left WP-Admin Sidebar Navigation (3 cols) */}
        <aside className="lg:col-span-3 bg-white border border-stone-200 rounded-xl p-4 space-y-6 lg:sticky lg:top-24">
          <div className="px-2 pb-3 border-b border-stone-200 space-y-0.5">
            <div className="text-[11px] font-mono-tabular uppercase text-amber-900 font-semibold">
              WordPress Edge CMS
            </div>
            <div className="text-base font-serif-display font-semibold text-stone-900">
              Quản Trị WP-Admin
            </div>
            <div className="text-xs font-mono-tabular text-stone-500 truncate">
              quocduy240@gmail.com
            </div>
          </div>

          <nav aria-label="Menu Quản trị WP-Admin" className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setIsEditorOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    isActive
                      ? 'bg-stone-900 text-white font-semibold'
                      : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded ${
                        isActive ? 'bg-amber-400 text-stone-950' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-stone-200 px-2 space-y-2">
            <button
              type="button"
              onClick={() => handleOpenNewPost('post')}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-amber-900 hover:bg-amber-950 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Viết Bài Mới</span>
            </button>
          </div>
        </aside>

        {/* Right Main Content Viewport (9 cols) */}
        <div className="lg:col-span-9 space-y-6">
          {feedback && (
            <div
              className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="font-semibold underline"
              >
                Đóng
              </button>
            </div>
          )}

          {/* If Rich Editor is Open */}
          {isEditorOpen ? (
            <WPRichEditor
              initialPost={editingPost}
              defaultPostType={editorPostType}
              categories={categories}
              tags={tags}
              mediaList={mediaList}
              adminToken={adminToken}
              onCancel={() => setIsEditorOpen(false)}
              onUploadMedia={handleUploadMediaFile}
              onSaved={async () => {
                setIsEditorOpen(false);
                setFeedback({
                  type: 'success',
                  message:
                    'Đã lưu nội dung vào bảng posts trên Cloudflare D1 và tự động xóa KV Edge Cache.',
                });
                await onRefreshAll();
              }}
            />
          ) : (
            <>
              {/* 1. DASHBOARD OVERVIEW */}
              {activeSection === 'dashboard' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
                    <div>
                      <div className="text-xs text-amber-900 font-medium">
                        Tổng Quan Hệ Thống Quản Trị Nội Dung (D1 · KV · R2)
                      </div>
                      <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                        Bảng Tin Quản Trị (WP-Admin Dashboard)
                      </h1>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenNewPost('post')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Soạn Bài Viết Mới</span>
                      </button>
                    </div>
                  </div>

                  {/* KPI Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 bg-white border border-stone-200 rounded-xl">
                      <div className="text-xs text-stone-500">Bài Viết Đã Xuất Bản</div>
                      <div className="text-2xl font-mono-tabular font-semibold text-stone-900 mt-1">
                        {allBlogPosts.filter((p) => p.status === 'publish').length} /{' '}
                        {allBlogPosts.length}
                      </div>
                      <div className="text-xs text-stone-500 mt-1">
                        +{allStaticPages.length} trang tĩnh (Pages)
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-stone-200 rounded-xl">
                      <div className="text-xs text-stone-500">Tổng Lượt Đọc (View Count)</div>
                      <div className="text-2xl font-mono-tabular font-semibold text-stone-900 mt-1">
                        {totalViews.toLocaleString('vi-VN')}
                      </div>
                      <div className="text-xs text-emerald-700 mt-1">
                        Tự động ghi nhận trên D1
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-stone-200 rounded-xl">
                      <div className="text-xs text-stone-500">Bình Luận Chờ Duyệt</div>
                      <div className="text-2xl font-mono-tabular font-semibold text-amber-800 mt-1">
                        {pendingCommentsCount} chờ duyệt
                      </div>
                      <div className="text-xs text-stone-500 mt-1">
                        Tổng {comments.length} thảo luận độc giả
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-stone-200 rounded-xl">
                      <div className="text-xs text-stone-500">Tệp Tin Cloudflare R2</div>
                      <div className="text-2xl font-mono-tabular font-semibold text-stone-900 mt-1">
                        {mediaList.length} files
                      </div>
                      <div className="text-xs text-stone-500 mt-1">
                        Bucket: fullstack-cms-store-2026-r2
                      </div>
                    </div>
                  </div>

                  {/* Quick Activity Tables */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                        <h2 className="text-sm font-semibold text-stone-900">
                          Bài Viết Mới Cập Nhật
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveSection('posts')}
                          className="text-xs text-amber-900 hover:underline"
                        >
                          Xem tất cả
                        </button>
                      </div>
                      <div className="divide-y divide-stone-100 text-xs">
                        {allBlogPosts.slice(0, 5).map((p) => (
                          <div
                            key={p.id}
                            className="py-2.5 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-stone-900 truncate">{p.title}</div>
                              <div className="text-stone-500 font-mono-tabular">
                                {p.author_name} · {p.view_count} lượt đọc · Trạng thái: {p.status}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenEditPost(p)}
                              className="px-2.5 py-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded shrink-0"
                            >
                              Chỉnh sửa
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                        <h2 className="text-sm font-semibold text-stone-900">
                          Kiểm Duyệt Bình Luận Gần Đây
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveSection('comments')}
                          className="text-xs text-amber-900 hover:underline"
                        >
                          Quản lý ({comments.length})
                        </button>
                      </div>
                      <div className="divide-y divide-stone-100 text-xs">
                        {comments.slice(0, 4).map((c) => (
                          <div key={c.id} className="py-2.5 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-stone-900">{c.author_name}</span>
                              <span
                                className={`font-mono-tabular ${
                                  c.status === 'approved'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700 font-semibold'
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>
                            <p className="text-stone-600 line-clamp-2">{c.content}</p>
                            {c.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateCommentStatus(c, 'approved')}
                                className="text-emerald-700 font-semibold hover:underline"
                              >
                                Phê duyệt ngay
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. POSTS OR PAGES LIST */}
              {(activeSection === 'posts' || activeSection === 'pages') && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
                    <div>
                      <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                        {activeSection === 'posts'
                          ? 'Quản Lý Bài Viết (Posts)'
                          : 'Quản Lý Trang Tĩnh (Pages)'}
                      </h1>
                      <p className="text-xs text-stone-500">
                        Tự động chuẩn hóa Slug tiếng Việt không dấu và xóa KV Edge Cache khi cập nhật
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenNewPost(activeSection === 'pages' ? 'page' : 'post')
                      }
                      className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {activeSection === 'pages' ? 'Thêm Trang Tĩnh Mới' : 'Thêm Bài Viết Mới'}
                      </span>
                    </button>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                            <th className="py-3.5 px-4">Tiêu Đề · Đường Dẫn Slug</th>
                            <th className="py-3.5 px-4">Tác Giả</th>
                            {activeSection === 'posts' && (
                              <th className="py-3.5 px-4">Chuyên Mục · Thẻ</th>
                            )}
                            <th className="py-3.5 px-4">Trạng Thái</th>
                            <th className="py-3.5 px-4 text-right">Lượt Đọc</th>
                            <th className="py-3.5 px-4 text-right">Thao Tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {(activeSection === 'pages' ? allStaticPages : allBlogPosts).map((p) => (
                            <tr key={p.id} className="hover:bg-stone-50/80 transition-colors">
                              <td className="py-3.5 px-4 max-w-md">
                                <div className="font-semibold text-stone-900 line-clamp-1">
                                  {p.title}
                                </div>
                                <div className="text-stone-500 font-mono-tabular truncate">
                                  /{p.slug}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-stone-700">{p.author_name}</td>
                              {activeSection === 'posts' && (
                                <td className="py-3.5 px-4 text-stone-600">
                                  <div>
                                    {p.categories.map((c) => c.name).join(', ') || 'Chưa phân loại'}
                                  </div>
                                  {p.tags.length > 0 && (
                                    <div className="text-stone-400">
                                      {p.tags.map((t) => `#${t.name}`).join(' ')}
                                    </div>
                                  )}
                                </td>
                              )}
                              <td className="py-3.5 px-4">
                                <span
                                  className={`font-semibold ${
                                    p.status === 'publish'
                                      ? 'text-emerald-700'
                                      : p.status === 'draft'
                                      ? 'text-amber-700'
                                      : 'text-red-700'
                                  }`}
                                >
                                  {p.status === 'publish'
                                    ? 'Đã xuất bản'
                                    : p.status === 'draft'
                                    ? 'Bản nháp'
                                    : 'Thùng rác'}
                                </span>
                                <div className="text-stone-400 font-mono-tabular">
                                  {formatEditorialDate(p.published_at)}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-stone-900">
                                {p.view_count.toLocaleString('vi-VN')}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onViewPostInPublic(p.slug)}
                                    title="Xem bài viết"
                                    className="p-1.5 text-stone-600 hover:text-stone-900 bg-stone-100 rounded"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditPost(p)}
                                    className="px-2.5 py-1.5 text-xs font-medium text-stone-800 bg-stone-100 hover:bg-stone-200 rounded inline-flex items-center gap-1"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Sửa</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePost(p)}
                                    aria-label={`Xóa ${p.title}`}
                                    className="p-1.5 text-red-700 hover:bg-red-50 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. CATEGORIES & TAGS (TERMS) */}
              {activeSection === 'terms' && (
                <div className="space-y-6">
                  <div className="pb-4 border-b border-stone-200">
                    <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                      Quản Lý Chuyên Mục (Categories) & Thẻ (Tags)
                    </h1>
                    <p className="text-xs text-stone-500">
                      Cấu trúc phân loại chuẩn WordPress lưu trong bảng terms & post_terms trên D1
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Add Term Form */}
                    <form
                      onSubmit={handleCreateTerm}
                      className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-4"
                    >
                      <h2 className="text-sm font-semibold text-stone-900 pb-2 border-b border-stone-200">
                        Thêm Phân Loại Mới
                      </h2>

                      <div>
                        <label
                          htmlFor="term-tax"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Loại phân loại (Taxonomy)
                        </label>
                        <select
                          id="term-tax"
                          value={newTermTaxonomy}
                          onChange={(e) =>
                            setNewTermTaxonomy(e.target.value as 'category' | 'tag')
                          }
                          className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        >
                          <option value="category">Chuyên mục (Category)</option>
                          <option value="tag">Thẻ từ khóa (Tag)</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="term-name"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Tên hiển thị *
                        </label>
                        <input
                          id="term-name"
                          type="text"
                          required
                          value={newTermName}
                          onChange={(e) => setNewTermName(e.target.value)}
                          placeholder="VD: Nghệ Thuật Đương Đại"
                          className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="term-slug"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Đường dẫn tĩnh (Slug)
                        </label>
                        <input
                          id="term-slug"
                          type="text"
                          value={newTermSlug}
                          onChange={(e) => setNewTermSlug(generateVietnameseSlug(e.target.value))}
                          placeholder={generateVietnameseSlug(newTermName) || 'tu-dong-tao'}
                          className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="term-desc"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Mô tả chuyên mục
                        </label>
                        <textarea
                          id="term-desc"
                          rows={2}
                          value={newTermDesc}
                          onChange={(e) => setNewTermDesc(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg"
                      >
                        Thêm Vào Cơ Sở Dữ Liệu D1
                      </button>
                    </form>

                    {/* Existing Terms Table */}
                    <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-stone-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                            <th className="py-3 px-4">Tên · Mô Tả</th>
                            <th className="py-3 px-4">Slug</th>
                            <th className="py-3 px-4">Phân Loại</th>
                            <th className="py-3 px-4 text-right">Số Bài</th>
                            <th className="py-3 px-4 text-right">Xóa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-200">
                          {[...categories, ...tags].map((t) => (
                            <tr key={t.id} className="hover:bg-stone-50/80">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-stone-900">{t.name}</div>
                                {t.description && (
                                  <div className="text-stone-500 line-clamp-1">{t.description}</div>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-stone-600">
                                {t.slug}
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-medium text-amber-900">
                                  {t.taxonomy === 'category' ? 'Category' : 'Tag'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono-tabular">
                                {t.count ?? 0}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTerm(t)}
                                  aria-label={`Xóa ${t.name}`}
                                  className="p-1.5 text-red-700 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. R2 MEDIA LIBRARY */}
              {activeSection === 'media' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
                    <div>
                      <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                        Thư Viện Media Cloudflare R2
                      </h1>
                      <p className="text-xs text-stone-500">
                        Tải ảnh trực tiếp lên R2 Bucket (fullstack-cms-store-2026-r2) và đồng bộ bảng media trên D1
                      </p>
                    </div>

                    <label className="px-4 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                      <UploadCloud className="w-4 h-4" />
                      <span>{uploadingMedia ? 'Đang tải lên R2...' : 'Tải Tệp Mới Lên R2'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadMediaFile(file);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {mediaList.map((m) => (
                      <div
                        key={m.id}
                        className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-4/3 bg-[#F3EFEA] overflow-hidden">
                            <ResilientImage
                              src={m.file_url}
                              alt={m.alt_text}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-4 space-y-1 text-xs">
                            <div className="font-semibold text-stone-900 truncate">
                              {m.file_name}
                            </div>
                            <div className="text-stone-500 truncate">{m.alt_text}</div>
                            <div className="font-mono-tabular text-[11px] text-stone-400">
                              {m.file_type} · {formatFileSize(m.file_size)}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                          <code className="text-[11px] font-mono-tabular text-stone-500 truncate">
                            {m.file_key}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedia(m)}
                            aria-label={`Xóa tệp ${m.file_name}`}
                            className="px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded inline-flex items-center gap-1 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa R2 & D1</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. COMMENTS MODERATION */}
              {activeSection === 'comments' && (
                <div className="space-y-6">
                  <div className="pb-4 border-b border-stone-200">
                    <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                      Kiểm Duyệt Bình Luận Độc Giả
                    </h1>
                    <p className="text-xs text-stone-500">
                      Phê duyệt (Approve), đưa về chờ duyệt (Pending), đánh dấu Spam hoặc xóa vĩnh viễn
                    </p>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                          <th className="py-3.5 px-4">Độc Giả</th>
                          <th className="py-3.5 px-4">Nội Dung Bình Luận</th>
                          <th className="py-3.5 px-4">Bài Viết</th>
                          <th className="py-3.5 px-4">Trạng Thái</th>
                          <th className="py-3.5 px-4 text-right">Kiểm Duyệt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {comments.map((c) => (
                          <tr key={c.id} className="hover:bg-stone-50/80">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-stone-900">{c.author_name}</div>
                              <div className="text-stone-500 font-mono-tabular">
                                {c.author_email}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-md">
                              <p className="text-stone-800 leading-relaxed">{c.content}</p>
                              <div className="text-stone-400 font-mono-tabular mt-0.5">
                                {formatEditorialDate(c.created_at)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="font-medium text-stone-900 line-clamp-2">
                                {c.post_title || `Bài viết #${c.post_id}`}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-semibold ${
                                  c.status === 'approved'
                                    ? 'text-emerald-700'
                                    : c.status === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }`}
                              >
                                {c.status === 'approved'
                                  ? 'Đã duyệt'
                                  : c.status === 'pending'
                                  ? 'Chờ duyệt'
                                  : 'Spam'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {c.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateCommentStatus(c, 'approved')}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded inline-flex items-center gap-1"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Duyệt</span>
                                  </button>
                                )}
                                {c.status !== 'spam' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateCommentStatus(c, 'spam')}
                                    className="px-2 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded"
                                  >
                                    Spam
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(c)}
                                  aria-label={`Xóa bình luận của ${c.author_name}`}
                                  className="p-1.5 text-red-700 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. GENERAL SETTINGS & DYNAMIC NAVIGATION MENU (OPTIONS TABLE) */}
              {activeSection === 'settings' && (
                <form onSubmit={handleSaveSettings} className="space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                    <div>
                      <h1 className="text-2xl font-serif-display font-semibold text-stone-900">
                        Cài Đặt Chung & Menu Điều Hướng (wp_options)
                      </h1>
                      <p className="text-xs text-stone-500">
                        Quản lý Tên ấn phẩm, Khẩu hiệu, Logo, Menu JSON và Mã nhúng Header/Footer
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg"
                    >
                      Lưu Cài Đặt Website
                    </button>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-semibold text-stone-900 pb-2 border-b border-stone-200">
                      Định Danh Ấn Phẩm
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="opt-title"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Tên Website (Site Title)
                        </label>
                        <input
                          id="opt-title"
                          type="text"
                          value={optTitle}
                          onChange={(e) => setOptTitle(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="opt-logo"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Logo / Biểu tượng URL (R2)
                        </label>
                        <input
                          id="opt-logo"
                          type="text"
                          value={optLogo}
                          onChange={(e) => setOptLogo(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="opt-tagline"
                        className="block text-xs font-medium text-stone-700 mb-1"
                      >
                        Khẩu hiệu (Tagline)
                      </label>
                      <input
                        id="opt-tagline"
                        type="text"
                        value={optTagline}
                        onChange={(e) => setOptTagline(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Navigation Menu Builder */}
                  <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-semibold text-stone-900 pb-2 border-b border-stone-200">
                      Cấu Hình Menu Điều Hướng Động (Header Navigation)
                    </h2>

                    <div className="divide-y divide-stone-100 text-xs">
                      {optMenu.map((m, idx) => (
                        <div key={idx} className="py-2.5 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-stone-900">{m.label}</span>
                            <span className="text-stone-400">·</span>
                            <code className="font-mono-tabular text-amber-900">{m.slug}</code>
                            <span className="text-stone-400">({m.type})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setOptMenu(optMenu.filter((_, i) => i !== idx))}
                            className="text-red-700 hover:underline"
                          >
                            Xóa mục
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        value={newMenuLabel}
                        onChange={(e) => setNewMenuLabel(e.target.value)}
                        placeholder="Nhãn menu (VD: Góc Nhìn)"
                        className="px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={newMenuSlug}
                        onChange={(e) => setNewMenuSlug(e.target.value)}
                        placeholder="Slug (VD: kien-truc-khong-gian)"
                        className="px-3 py-2 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded-lg"
                      />
                      <select
                        value={newMenuType}
                        onChange={(e) =>
                          setNewMenuType(e.target.value as WPNavMenuItem['type'])
                        }
                        className="px-3 py-2 text-xs bg-[#FAF8F5] border border-stone-300 rounded-lg"
                      >
                        <option value="category">Chuyên mục (Category)</option>
                        <option value="page">Trang tĩnh (Page)</option>
                        <option value="home">Trang chủ</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newMenuLabel.trim() || !newMenuSlug.trim()) return;
                          setOptMenu([
                            ...optMenu,
                            {
                              label: newMenuLabel.trim(),
                              slug: newMenuSlug.trim(),
                              type: newMenuType,
                            },
                          ]);
                          setNewMenuLabel('');
                          setNewMenuSlug('');
                        }}
                        className="px-4 py-2 text-xs font-semibold text-stone-900 bg-[#F3EFEA] hover:bg-stone-200 border border-stone-300 rounded-lg"
                      >
                        + Thêm Mục Menu
                      </button>
                    </div>
                  </div>

                  {/* Custom Header & Footer Scripts */}
                  <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-semibold text-stone-900 pb-2 border-b border-stone-200">
                      Mã Nhúng Tùy Chỉnh (Header & Footer Scripts)
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="opt-header"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Mã nhúng &lt;head&gt;
                        </label>
                        <textarea
                          id="opt-header"
                          rows={3}
                          value={optHeaderScript}
                          onChange={(e) => setOptHeaderScript(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="opt-footer"
                          className="block text-xs font-medium text-stone-700 mb-1"
                        >
                          Mã nhúng Footer
                        </label>
                        <textarea
                          id="opt-footer"
                          rows={3}
                          value={optFooterScript}
                          onChange={(e) => setOptFooterScript(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FAF8F5] border border-stone-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {/* 8. MAGENTO ORDERS & CATALOG SALES MANAGEMENT */}
              {(activeSection === 'magento-orders' || activeSection === 'magento-catalog') && (
                <MagentoAdminSalesPanel
                  mode={activeSection}
                  adminToken={adminToken}
                  orders={orders}
                  products={products}
                  syncLogs={syncLogs}
                  mediaList={mediaList}
                  onRefreshAll={onRefreshAll}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
