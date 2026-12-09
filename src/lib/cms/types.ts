import type { Theme, CurrencyCode } from '@eshobe/site-runtime';

export type Locale = 'fa' | 'en';

export type Media = {
  id?: string;
  url?: string | null;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
  mimeType?: string;
  updatedAt?: string;
  caption?: RichText;
  sizes?: Record<string, Media>;
};

export type RichNode = {
  type?: string;
  text?: string;
  format?: number;
  tag?: string;
  listType?: string;
  direction?: 'ltr' | 'rtl';
  children?: RichNode[];
  fields?: Record<string, unknown>;
  value?: Media;
  relationTo?: string;
  url?: string;
};

export type RichText = { root?: RichNode } | null;

export type LinkData = {
  type?: 'custom' | 'reference';
  url?: string;
  label?: string;
  newTab?: boolean;
  appearance?: 'default' | 'outline';
  reference?: {
    relationTo?: string;
    value?: string | { id?: string; slug?: string; _status?: string; status?: string };
  };
};

export type BindingRef = {
  id?: string | null;
  type?: string | null;
  slug?: string | null;
  title?: string | null;
};

export type ResponsiveFontSizeBreakpoint = {
  desktop?: number;
  tablet?: number;
  mobile?: number;
};

export type ResponsiveFontSizeValue = {
  desktop: number;
  tablet?: number;
  mobile?: number;
  unit?: 'px';
  locales?: Partial<Record<Locale, ResponsiveFontSizeBreakpoint>>;
};

export type ThemeRuntime = {
  theme?: { key?: string } | null;
  package?: { key?: string } | null;
  settingsVersion?: number;
  settings?: Record<string, unknown> | null;
  bindings?: Record<string, BindingRef | null> | null;
};

export type MenuSummary = {
  id: string;
  slug: string;
  name?: string;
  location?: string | null;
  locations?: string[];
  updatedAt?: string;
};

export type MenuItemDoc = {
  key?: string;
  id?: string;
  parentKey?: string | null;
  depth?: number;
  menuOrder?: number;
  label?: string;
  description?: string;
  status?: 'published' | 'draft' | string;
  cssClasses?: string;
  newTab?: boolean;
  url?: string | null;
  reference?: {
    relationTo?: string;
    value?:
      | string
      | {
          id?: string;
          slug?: string;
          _status?: string;
          status?: string;
          title?: string;
          name?: string;
          contentType?: string | { key?: string; archiveSlug?: string };
          taxonomy?: string | { key?: string; archiveSlug?: string };
        };
  } | null;
};

export type MenuDoc = {
  id: string;
  slug: string;
  name?: string;
  description?: string;
  location?: string | null;
  locations?: string[];
  isActive?: boolean;
  items?: MenuItemDoc[];
  site?: string | { id: string };
};

export type NavTreeItem = {
  key: string;
  label: string;
  href: string;
  description?: string;
  newTab?: boolean;
  event?: 'demo_cta' | 'onboarding_click';
  children: NavTreeItem[];
};

export interface SiteDescriptor {
  id?: string;
  domainVerified?: boolean;
  contractVersion: number;
  domain: string;
  name: string;
  slug: string;
  status?: 'active' | 'suspended' | 'archived' | string;
  type: 'business' | 'portfolio' | 'store';
  defaultLocale?: Locale;
  availableLocales?: Locale[];
  blocks?: string[];
  theme?: Theme;
  store?: { currency?: CurrencyCode; paymentProvider?: string; shippingEnabled?: boolean };
  branding?: {
    displayName?: string;
    displayNameFa?: string;
    shortName?: string | null;
    tagline?: string | null;
    primaryLogo?: Media | null;
    logo?: Media | null;
    compactLogo?: Media | null;
    logoCompact?: Media | null;
    homeLogo?: Media | null;
    lightLogo?: Media | null;
    darkLogo?: Media | null;
    favicon?: Media | null;
    socialImage?: Media | null;
    defaultOgImage?: Media | null;
  };
  media?: { origin: string; basePath: string };
  menus?: {
    items?: MenuSummary[];
    locations?: string[];
  };
  payments?: {
    provider?: string | null;
    methods?: unknown[];
  } | null;
  shipping?: {
    enabled?: boolean;
    [key: string]: unknown;
  } | null;
  themeRuntime?: ThemeRuntime | null;
}

export type FormField = {
  id?: string;
  blockType?: string;
  name?: string;
  label?: string;
  required?: boolean;
  width?: number;
  options?: { label: string; value: string }[];
  message?: RichText;
  defaultValue?: string | boolean;
};

export interface FormDoc {
  id: string;
  title?: string;
  fields?: FormField[];
  submitButtonLabel?: string;
  confirmationType?: 'message' | 'redirect' | string;
  confirmationMessage?: RichText;
  redirect?: { url?: string } | null;
  site?: string | { id: string };
}

export type CategoryDoc = {
  id: string;
  title?: string;
  name?: string;
  slug: string;
  description?: string;
  parent?: string | CategoryDoc | null;
  breadcrumbs?: { doc?: string; url?: string; label?: string }[];
  site?: string | { id: string };
};

export type CommentDoc = {
  id: string;
  authorName?: string;
  commentType?: 'comment' | 'review';
  rating?: number | null;
  body?: RichText;
  submittedAt?: string;
  createdAt?: string;
  status?: 'approved' | 'pending' | 'spam' | 'trash' | string;
  parent?: string | { id?: string } | null;
  targetCollection?: 'posts' | 'pages' | 'products' | 'content-entries';
  targetPost?: string | { id?: string };
  targetPage?: string | { id?: string };
  targetEntry?: string | { id?: string };
  site?: string | { id: string };
};

export type RedirectDoc = {
  id?: string;
  from?: string;
  to?: {
    type?: 'reference' | 'custom';
    url?: string;
    reference?: {
      relationTo?: 'pages' | 'posts' | string;
      value?: string | { id?: string; slug?: string; _status?: string };
    };
  };
  site?: string | { id: string };
};

export type SearchResultDoc = {
  id?: string;
  title?: string;
  slug?: string;
  doc?: {
    relationTo?: 'posts' | 'pages' | string;
    value?: string | PageDoc;
  };
  meta?: { title?: string; description?: string; image?: Media | string };
  categories?: (string | CategoryDoc)[];
};

export type ContentFieldSchema = {
  key: string;
  label?: string;
  fieldType:
    | 'text'
    | 'textarea'
    | 'number'
    | 'boolean'
    | 'date'
    | 'url'
    | 'select'
    | 'multiselect'
    | 'media'
    | 'gallery'
    | 'relationship'
    | 'group'
    | 'repeater'
    | 'json'
    | string;
  required?: boolean;
  searchable?: boolean;
  optionsText?: string;
  relationTo?: string;
  subSchema?: ContentFieldSchema[];
};

export type TaxonomyDef = {
  id: string;
  key: string;
  singularLabel?: string;
  pluralLabel?: string;
  archiveSlug?: string;
  hasArchive?: boolean;
  hierarchical?: boolean;
  site?: string | { id: string };
};

export type TaxonomyTermDoc = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  taxonomy?: string | TaxonomyDef;
  parent?: string | TaxonomyTermDoc | null;
  site?: string | { id: string };
};

export type ContentTypeDef = {
  id: string;
  key: string;
  singularLabel?: string;
  pluralLabel?: string;
  archiveSlug?: string;
  hasArchive?: boolean;
  hierarchical?: boolean;
  permalinkTemplate?: '/{archive}/{slug}' | '/{archive}/{id}' | '/{slug}' | '/{id}' | string;
  taxonomies?: (string | TaxonomyDef)[];
  fieldSchema?: ContentFieldSchema[];
  site?: string | { id: string };
};

export type ContentRelationDoc = {
  id?: string;
  relationKind?: string;
  targetCollection?: string;
  targetEntry?: string | ContentEntryDoc;
  targetPost?: string | PageDoc;
  targetPage?: string | PageDoc;
  targetMedia?: string | Media;
  menuOrder?: number;
};

export type ContentEntryDoc = {
  id: string;
  contentType?: string | ContentTypeDef;
  title: string;
  slug: string;
  status?: 'draft' | 'pending' | 'published' | 'private' | 'scheduled' | 'trash' | string;
  publishedAt?: string;
  updatedAt?: string;
  excerpt?: string;
  body?: RichText;
  preservedHtml?: string;
  heroImage?: Media | string | null;
  ogImage?: Media | string | null;
  gallery?: (Media | string)[];
  parent?: string | ContentEntryDoc | null;
  menuOrder?: number;
  authorName?: string;
  fieldValues?: Record<string, unknown>;
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  noindex?: boolean;
  termRelations?: {
    id?: string;
    term?: string | TaxonomyTermDoc;
    taxonomy?: string | TaxonomyDef;
  }[];
  outgoingRelations?: ContentRelationDoc[];
  site?: string | { id: string };
};

export type Block = {
  id?: string;
  blockType: string;
  blockName?: string;
  heading?: string;
  intro?: string;
  size?: 'narrow' | 'content' | 'wide' | 'full';
  aspect?: 'auto' | '16/9' | '3/2' | '4/3' | '1/1' | '4/5' | '3/4' | 'original' | string;
  columns?:
    | string
    | { size?: string; richText?: RichText; enableLink?: boolean; link?: LinkData }[];
  richText?: RichText;
  links?: { link: LinkData }[];
  media?: Media | string;
  caption?: RichText | string;
  items?: {
    title?: string;
    description?: string;
    icon?: Media | string;
    question?: string;
    answer?: string;
    quote?: string;
    author?: string;
    role?: string;
    avatar?: Media | string;
  }[];
  plans?: {
    name?: string;
    featured?: boolean;
    price?: number | null;
    unit?: string;
    period?: string;
    features?: (string | { feature?: string })[];
    enableLink?: boolean;
    link?: LinkData;
  }[];
  images?: (Media | string)[];
  logos?: (Media | string)[];
  members?: { name?: string; role?: string; bio?: string; photo?: Media | string }[];
  form?: FormDoc | string;
  enableIntro?: boolean;
  introContent?: RichText;
  address?: string;
  phones?: (string | { phone?: string })[];
  email?: string;
  hours?: string;
  populateBy?: string;
  categories?: (string | CategoryDoc)[];
  selectedDocs?: { relationTo?: string; value?: PageDoc | string }[];
  limit?: number;
};

export interface PageDoc {
  id: string;
  slug: string;
  title?: string;
  _status?: 'published' | 'draft';
  site?: string | { id: string };
  hero?: {
    type?: string;
    richText?: RichText;
    links?: { link: LinkData }[];
    media?: Media | string;
  };
  layout?: Block[];
  content?: RichText;
  categories?: (string | CategoryDoc)[];
  meta?: { title?: string; description?: string; image?: Media | string };
  publishedAt?: string;
  updatedAt?: string;
}

export const PAGE_SLOTS = [
  'home',
  'about',
  'restaurants',
  'pricing',
  'features',
  'demo',
  'privacy',
] as const;

export type SlotKey = (typeof PAGE_SLOTS)[number];

export interface Snapshot {
  site: SiteDescriptor;
  pages: Partial<Record<SlotKey, PageDoc | null>>;
  form: FormDoc | null;
  header: { link: LinkData }[];
  footer: { link: LinkData }[];
  headerMenu: NavTreeItem[];
  footerMenu: NavTreeItem[];
  categories: CategoryDoc[];
  posts: PageDoc[];
  contentTypes: ContentTypeDef[];
  taxonomies: TaxonomyDef[];
  productMedia: Media | null;
  locale: Locale;
  preview: boolean;
  demo: boolean;
  showcase: boolean;
}
