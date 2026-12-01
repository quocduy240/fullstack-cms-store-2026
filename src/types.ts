export type PostType = 'post' | 'page';
export type PostStatus = 'publish' | 'draft' | 'trash';

export interface WPTerm {
  id: number;
  name: string;
  slug: string;
  taxonomy: 'category' | 'tag';
  description: string;
  count?: number;
}

export interface WPComment {
  id: number;
  post_id: number;
  post_title?: string;
  post_slug?: string;
  author_name: string;
  author_email: string;
  content: string;
  status: 'approved' | 'pending' | 'spam';
  created_at: string;
}

export interface WPMediaItem {
  id: number;
  file_name: string;
  file_key: string;
  file_url: string;
  file_type: string;
  file_size: number;
  alt_text: string;
  created_at: string;
}

export interface WPNavMenuItem {
  label: string;
  slug: string;
  type: 'home' | 'category' | 'page' | 'custom';
}

export interface WPSiteOptions {
  site_title: string;
  site_tagline: string;
  site_logo: string;
  navigation_menu: WPNavMenuItem[];
  header_script: string;
  footer_script: string;
}

export interface WPPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image: string;
  post_type: PostType;
  status: PostStatus;
  author_name: string;
  view_count: number;
  seo_title: string;
  seo_description: string;
  published_at: string;
  created_at: string;
  updated_at: string;
  categories: WPTerm[];
  tags: WPTerm[];
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface SeoAnalysisResult {
  score: 'good' | 'warning' | 'poor';
  titleLength: number;
  descriptionLength: number;
  wordCount: number;
  readingTimeMinutes: number;
  recommendations: string[];
}
