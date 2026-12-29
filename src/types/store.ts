export interface ThemeColors {
  primary: string;
  accent: string;
  offer: string;
  background: string;
  surface: string;
  text: string;
}

export interface BannerSlide {
  id: string;
  title: string;
  subtitle: string;
  cta_text: string;
  cta_link: string;
  image_url: string;
  mobile_image_url?: string;
  bg_color?: string;
  is_active: boolean;
  sort_order: number;
}

export interface SocialLinks {
  facebook: string;
  instagram: string;
  tiktok: string;
  whatsapp: string;
}

export interface SizeGuideRow {
  size: string;
  height_cm: string;
  weight_kg: string;
  chest_cm: string;
}

export interface SizeGuide {
  note: string;
  rows: SizeGuideRow[];
}

export interface StoreSettings {
  store_name: string;
  store_tagline: string;
  store_description: string;
  logo_url: string;
  footer_text: string;
  banner_slides: BannerSlide[];
  theme_colors: ThemeColors;
  whatsapp_number: string;
  social_links: SocialLinks;
  shipping_enabled: boolean;
  free_shipping_threshold: number | null;
  low_stock_threshold: number;
  meta_pixel_id: string;
  tiktok_pixel_id: string;
  size_guide: SizeGuide;
  return_policy: string;
  qr_url: string;
  catalog_version: number;
  is_default_password?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  image_url: string;
  thumb_url: string;
  sort_order: number;
  product_count: number;
  is_active?: boolean;
}

export interface Governorate {
  id: string;
  name: string;
  shipping_fee: number;
  sort_order: number;
  is_active?: boolean;
}

export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  account_number: string;
  instructions: string;
  is_active?: boolean;
  sort_order: number;
}

export interface PromoCard {
  id: string;
  title: string;
  subtitle: string;
  badge_text: string;
  image_url: string;
  thumb_url: string;
  target_type: 'product' | 'category' | 'custom';
  target_id: string | null;
  target_ids: string[];
  cta_text: string;
  bg_color: string;
  sort_order: number;
}

export interface VisibleDiscountCode {
  code: string;
  discount_percent: number;
  description: string;
  min_order_amount: number;
  expires_at: string | null;
}

export interface StoreBootstrap {
  settings: StoreSettings;
  total_products: number;
  categories: Category[];
  governorates: Governorate[];
  payment_methods: PaymentMethod[];
  promo_cards: PromoCard[];
  visible_discount_codes: VisibleDiscountCode[];
}

export interface ProductCardItem {
  id: string;
  code: string;
  category_id: string | null;
  category_name: string | null;
  name: string;
  price_before: number | null;
  price_after: number;
  primary_image_url: string;
  primary_thumb_url: string;
  is_trending: boolean;
  is_new: boolean;
  is_recommended: boolean;
  avg_rating: number;
  review_count: number;
  total_stock: number;
  available_sizes: string[];
  available_colors: string[];
}

export interface ProductVariant {
  id?: string;
  sku?: string;
  size: string;
  color: string;
  color_hex: string;
  stock: number;
  is_active?: boolean;
}

export interface ProductDetail extends ProductCardItem {
  description: string;
  images: string[];
  image_thumbs: string[];
  variants: ProductVariant[];
  complete_look: ProductCardItem[];
}

export interface ProductReview {
  id: string;
  product_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface AdminProductRow extends ProductCardItem {
  cost_price: number;
  is_visible: boolean;
  variant_count: number;
  created_at: string;
}

export interface AdminProductFull extends ProductDetail {
  cost_price: number;
  is_visible: boolean;
  sort_order: number;
  complete_look_ids: string[];
}

export interface AdminPermissions {
  products?: boolean;
  categories?: boolean;
  barcode?: boolean;
  promos?: boolean;
  discounts?: boolean;
  inventory?: boolean;
  orders?: boolean;
  notifications?: boolean;
  shipping?: boolean;
  staff?: boolean;
  reports?: boolean;
  reviews?: boolean;
  settings?: boolean;
}

export interface AdminSession {
  token: string;
  expires_at: string;
  actor_type: 'admin' | 'staff';
  actor_name: string;
  permissions: AdminPermissions;
  is_default_password: boolean;
}

export interface DashboardSummary {
  total_products: number;
  total_categories: number;
  new_orders: number;
  total_orders: number;
  unread_notifications: number;
  pending_reviews: number;
  low_stock_variants: number;
  is_default_password: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface CartItem {
  product_id: string;
  variant_id: string;
  product_code: string;
  product_name: string;
  category_name: string | null;
  size: string;
  color: string;
  color_hex: string;
  unit_price: number;
  max_stock: number;
  quantity: number;
  image_url: string;
}

export interface CreatedOrderItemSummary {
  product_name: string;
  product_code: string;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface CreatedOrderResult {
  already_exists: boolean;
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  governorate_name: string;
  address: string;
  notes?: string;
  payment_method_code: string;
  payment_method_name: string;
  payment_instructions: string;
  discount_code: string | null;
  discount_percent: number;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  total: number;
  items: CreatedOrderItemSummary[];
  created_at: string;
}
