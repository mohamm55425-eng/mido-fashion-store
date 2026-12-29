import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import type {
  AdminSession,
  CartItem,
  ProductCardItem,
  ProductDetail,
  StoreBootstrap,
  StoreSettings,
  ToastMessage,
} from './types/store';
import { isSupabaseConfigured, callRpc } from './lib/supabase';
import { loadStoreBootstrapSmart } from './lib/catalogCache';
import {
  applyThemeColors,
  extractErrorMessage,
  safeUrl,
} from './lib/format';
import { getHeroSlideBackground } from './lib/trendyAssets';
import { BrandLogo } from './components/BrandLogo';
import { SocialIcons } from './components/SocialIcons';
import { DraggableWhatsApp } from './components/DraggableWhatsApp';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CategoriesCarousel } from './components/CategoriesCarousel';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { ReviewsSection } from './components/ReviewsSection';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { ToastStack } from './components/Toast';

const AdminPanel = lazy(() => import('./components/AdminPanel'));
const CART_STORAGE_KEY = 'mw_cart_v1';

function readStoredCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<StoreBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Storefront catalog state (paginated 20/page from Supabase list_products)
  const [products, setProducts] = useState<ProductCardItem[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'trending' | 'price_asc' | 'price_desc'>('newest');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalMatching, setTotalMatching] = useState(0);

  // Real localStorage-persisted cart
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readStoredCart());
  const [cartOpen, setCartOpen] = useState(false);

  // Hero banner slide index
  const [slideIdx, setSlideIdx] = useState(0);

  // Modals
  const [loginOpen, setLoginOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [activeProductId, setActiveProductId] = useState<string | null>(null);

  // Admin session in React memory only (never localStorage)
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist cart in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage write errors
    }
  }, [cartItems]);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const loadStore = useCallback(async (forceRefresh = false) => {
    if (!isSupabaseConfigured) {
      setLoadError(
        'متغيرات الاتصال بقاعدة البيانات (VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY) غير مضافة.',
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');
    try {
      const { data } = await loadStoreBootstrapSmart(forceRefresh);
      if (!data?.settings) {
        throw new Error('لم يتم العثور على إعدادات المتجر في قاعدة البيانات.');
      }
      setBootstrap(data);
      applyThemeColors(data.settings.theme_colors);
      if (data.settings.store_name) {
        document.title = data.settings.store_name;
      }
    } catch (err) {
      setLoadError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStore(false);
  }, [loadStore]);

  // Fetch paginated products from Supabase RPC
  const loadProducts = useCallback(
    async (targetPage: number, append = false) => {
      if (!isSupabaseConfigured) return;
      setProductsLoading(true);
      try {
        const res = await callRpc<{
          items: ProductCardItem[];
          total: number;
          has_more: boolean;
        }>('list_products', {
          p_category_id: selectedCategoryId,
          p_search: debouncedSearch || null,
          p_sort: sortBy,
          p_page: targetPage,
          p_page_size: 20,
        });
        const items = res?.items ?? [];
        setProducts((prev) => (append ? [...prev, ...items] : items));
        setHasMore(Boolean(res?.has_more));
        setTotalMatching(Number(res?.total ?? items.length));
      } catch (err) {
        pushToast('error', extractErrorMessage(err));
      } finally {
        setProductsLoading(false);
      }
    },
    [selectedCategoryId, debouncedSearch, sortBy, pushToast],
  );

  useEffect(() => {
    if (bootstrap) {
      loadProducts(1, false);
    }
  }, [bootstrap?.settings?.catalog_version, selectedCategoryId, debouncedSearch, sortBy]);

  // Secret desktop shortcut: Ctrl + Shift + A
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key.toLowerCase() === 'a' || e.code === 'KeyA')) {
        e.preventDefault();
        if (adminSession) setShowAdmin(true);
        else setLoginOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [adminSession]);

  const handleOpenSecretEntry = useCallback(() => {
    if (adminSession) setShowAdmin(true);
    else setLoginOpen(true);
  }, [adminSession]);

  const handleLoginSuccess = useCallback(
    (session: AdminSession) => {
      setAdminSession(session);
      setLoginOpen(false);
      setShowAdmin(true);
      pushToast('success', `مرحباً ${session.actor_name}`);
    },
    [pushToast],
  );

  const handleLogout = useCallback(async () => {
    if (adminSession?.token) {
      try {
        await callRpc('admin_logout', { p_token: adminSession.token });
      } catch {
        // Ignore network errors
      }
    }
    setAdminSession(null);
    setShowAdmin(false);
    pushToast('info', 'تم تسجيل الخروج بنجاح.');
  }, [adminSession, pushToast]);

  const handleSessionExpired = useCallback(() => {
    setAdminSession(null);
    setShowAdmin(false);
    setLoginOpen(true);
    pushToast('error', 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
  }, [pushToast]);

  const handleSettingsUpdated = useCallback(
    (updated: StoreSettings, isDefaultPassword?: boolean) => {
      setBootstrap((prev) => (prev ? { ...prev, settings: updated } : prev));
      applyThemeColors(updated.theme_colors);
      if (updated.store_name) document.title = updated.store_name;
      if (typeof isDefaultPassword === 'boolean') {
        setAdminSession((prev) =>
          prev ? { ...prev, is_default_password: isDefaultPassword } : prev,
        );
      }
      setSlideIdx(0);
    },
    [],
  );

  const handleCatalogChanged = useCallback(() => {
    loadStore(true);
  }, [loadStore]);

  const handleAddToCart = useCallback(
    (incoming: Omit<CartItem, 'quantity'>, openDrawer = false) => {
      let capped = false;
      setCartItems((prev) => {
        const idx = prev.findIndex((i) => i.variant_id === incoming.variant_id);
        if (idx >= 0) {
          const existing = prev[idx];
          const nextQty = Math.min(incoming.max_stock, existing.quantity + 1);
          if (nextQty === existing.quantity) {
            capped = true;
            return prev;
          }
          const copy = [...prev];
          copy[idx] = { ...existing, quantity: nextQty, max_stock: incoming.max_stock, unit_price: incoming.unit_price };
          return copy;
        }
        return [...prev, { ...incoming, quantity: 1 }];
      });
      if (capped) {
        pushToast('info', `وصلت للحد الأقصى المتاح في المخزون (${incoming.max_stock}).`);
      } else {
        pushToast('success', `تمت إضافة "${incoming.product_name}" (${incoming.size} / ${incoming.color}) للسلة.`);
      }
      if (openDrawer) setCartOpen(true);
    },
    [pushToast],
  );

  const handleUpdateCartQty = useCallback((variantId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.variant_id !== variantId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.variant_id === variantId
          ? { ...i, quantity: Math.min(i.max_stock, nextQty) }
          : i,
      ),
    );
  }, []);

  const handleRemoveCartItem = useCallback((variantId: string) => {
    setCartItems((prev) => prev.filter((i) => i.variant_id !== variantId));
  }, []);

  const handleQuickAdd = useCallback(
    async (product: ProductCardItem) => {
      try {
        const detail = await callRpc<ProductDetail | null>('get_product_detail', {
          p_product_id: product.id,
        });
        const firstAvail = detail?.variants?.find((v) => v.id && v.stock > 0);
        if (!detail || !firstAvail?.id) {
          setActiveProductId(product.id);
          return;
        }
        handleAddToCart({
          product_id: detail.id,
          variant_id: firstAvail.id,
          product_code: detail.code,
          product_name: detail.name,
          category_name: detail.category_name,
          size: firstAvail.size,
          color: firstAvail.color,
          color_hex: firstAvail.color_hex || '#14162B',
          unit_price: Number(detail.price_after),
          max_stock: Number(firstAvail.stock),
          image_url: detail.primary_thumb_url || detail.primary_image_url || '',
        });
      } catch (err) {
        pushToast('error', extractErrorMessage(err));
      }
    },
    [handleAddToCart, pushToast],
  );

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  // Loading state
  if (loading && !bootstrap) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--mw-bg)] p-6 text-[var(--mw-text)]">
        <BrandLogo size="xl" />
        <Loader2 className="h-6 w-6 animate-spin text-[var(--mw-primary)]" />
        <p className="text-sm font-semibold text-[#5C6178]">جاري تحميل متجر ميدو للملابس...</p>
      </div>
    );
  }

  // Error state
  if (loadError || !bootstrap) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--mw-bg)] p-6 text-center text-[var(--mw-text)]">
        <BrandLogo size="xl" onLongPress={handleOpenSecretEntry} />
        <h1 className="text-xl font-extrabold">تعذر الاتصال بقاعدة البيانات</h1>
        <p className="max-w-md text-sm text-[#5C6178]">{loadError}</p>
        <button
          type="button"
          onClick={() => loadStore(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--mw-primary)] px-6 py-3 text-sm font-bold text-white cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>إعادة المحاولة</span>
        </button>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const { settings, categories, total_products, payment_methods, governorates } = bootstrap;
  const activeSlides = (settings.banner_slides ?? []).filter((s) => s.is_active !== false);
  const safeSlideIdx = activeSlides.length > 0 ? slideIdx % activeSlides.length : 0;
  const currentSlide = activeSlides[safeSlideIdx];
  const currentSlideImage = getHeroSlideBackground(safeSlideIdx, currentSlide?.image_url);
  const selectedCategoryName = selectedCategoryId
    ? categories.find((c) => c.id === selectedCategoryId)?.name || 'القسم المختار'
    : 'جميع المنتجات';

  if (showAdmin && adminSession) {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#F4F2EE]">
              <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
            </div>
          }
        >
          <AdminPanel
            session={adminSession}
            storeSettings={settings}
            onExit={() => setShowAdmin(false)}
            onLogout={handleLogout}
            onSettingsUpdated={handleSettingsUpdated}
            onCatalogChanged={handleCatalogChanged}
            onToast={pushToast}
            onSessionExpired={handleSessionExpired}
          />
        </Suspense>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[var(--mw-bg)] text-[var(--mw-text)]">
      {/* Always-visible PWA Install Bar & Mobile Install Gate */}
      <PWAInstallPrompt logoUrl={settings.logo_url} storeName={settings.store_name} />

      {/* Slim Top Promo Bar */}
      {settings.free_shipping_threshold && (
        <div className="bg-[var(--mw-primary)] px-3 py-1.5 text-center text-[11px] font-bold text-white sm:px-4 sm:text-xs">
          <span className="text-[var(--mw-offer)]">شحن مجاني</span> للطلبات فوق{' '}
          <span className="tabular-nums">{settings.free_shipping_threshold}</span> ج.م لجميع محافظات مصر
        </div>
      )}

      {/* Sticky Light Header */}
      <header className="sticky top-0 z-30 border-b border-black/8 bg-[var(--mw-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BrandLogo
              logoUrl={settings.logo_url}
              storeName={settings.store_name}
              size="md"
              onLongPress={handleOpenSecretEntry}
            />
            <span className="truncate whitespace-nowrap text-sm font-extrabold tracking-tight text-[var(--mw-primary)] sm:text-lg">
              {settings.store_name}
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-bold text-[#4A4F66] md:flex">
            <a href="#hero" className="whitespace-nowrap hover:text-[var(--mw-accent)] transition-colors">
              الرئيسية
            </a>
            <a href="#categories" className="whitespace-nowrap hover:text-[var(--mw-accent)] transition-colors">
              الأقسام
            </a>
            <a href="#products" className="whitespace-nowrap hover:text-[var(--mw-accent)] transition-colors">
              المنتجات
            </a>
            <a href="#reviews" className="whitespace-nowrap hover:text-[var(--mw-accent)] transition-colors">
              التقييمات
            </a>
            <button
              type="button"
              onClick={() => setPolicyOpen(true)}
              className="whitespace-nowrap hover:text-[var(--mw-accent)] transition-colors cursor-pointer"
            >
              الاسترجاع
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {adminSession && (
              <button
                type="button"
                onClick={() => setShowAdmin(true)}
                className="whitespace-nowrap rounded-xl bg-[var(--mw-primary)] px-3.5 py-2 text-xs font-bold text-white cursor-pointer sm:text-sm"
              >
                لوحة التحكم
              </button>
            )}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--mw-accent)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">{cartCount > 0 ? `السلة (${cartCount})` : 'السلة'}</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Vibrant Streetwear Photo Hero Banner */}
        <section id="hero" className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 sm:pt-6 lg:px-8">
          {currentSlide && (
            <div className="relative overflow-hidden rounded-3xl bg-[#14162B] text-white shadow-[0_20px_50px_rgba(20,22,43,0.22)] sm:rounded-[2rem]">
              <img
                src={currentSlideImage}
                alt={currentSlide.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-700"
              />
              {/* Measured RTL editorial scrim for crisp readability */}
              <div className="absolute inset-0 bg-gradient-to-l from-[#0F1123]/92 via-[#0F1123]/55 to-transparent" />

              <div className="relative flex min-h-[300px] flex-col items-start justify-center gap-3 px-5 py-10 sm:min-h-[420px] sm:gap-4 sm:px-12 sm:py-12 lg:min-h-[490px] lg:px-16">
                <span className="text-xs font-extrabold tracking-wide text-[var(--mw-offer)] sm:text-sm">
                  {settings.store_tagline}
                </span>
                <h1 className="max-w-xl text-balance text-2xl font-extrabold leading-[1.25] sm:text-4xl lg:text-5xl xl:text-[54px]">
                  {currentSlide.title}
                </h1>
                {currentSlide.subtitle && (
                  <p className="max-w-md text-xs font-medium leading-relaxed text-white/90 sm:text-base lg:text-lg">
                    {currentSlide.subtitle}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={safeUrl(currentSlide.cta_link, '#products')}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[var(--mw-accent)] px-7 py-3.5 text-sm font-extrabold text-white shadow-lg transition-transform duration-150 hover:-translate-y-0.5 sm:text-base"
                  >
                    <span>{currentSlide.cta_text || 'تسوق الآن'}</span>
                    <ChevronLeft className="h-4.5 w-4.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-bold text-white backdrop-blur-sm hover:bg-white/20 cursor-pointer"
                  >
                    <Ruler className="h-4 w-4" />
                    <span>دليل المقاسات</span>
                  </button>
                </div>
              </div>

              {activeSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="الشريحة السابقة"
                    onClick={() =>
                      setSlideIdx((i) => (i - 1 + activeSlides.length) % activeSlides.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2.5 text-white backdrop-blur-sm hover:bg-black/65 cursor-pointer sm:right-5"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="الشريحة التالية"
                    onClick={() => setSlideIdx((i) => (i + 1) % activeSlides.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2.5 text-white backdrop-blur-sm hover:bg-black/65 cursor-pointer sm:left-5"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2">
                    {activeSlides.map((s, i) => (
                      <button
                        key={s.id || i}
                        type="button"
                        aria-label={`عرض الشريحة ${i + 1}`}
                        onClick={() => setSlideIdx(i)}
                        className={`h-2.5 rounded-full transition-all cursor-pointer ${
                          i === safeSlideIdx ? 'w-8 bg-[var(--mw-offer)]' : 'w-2.5 bg-white/55'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* 2. Interactive Stacked Categories Carousel */}
        <CategoriesCarousel
          categories={categories}
          totalProducts={total_products}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={(id) => {
            setSelectedCategoryId(id);
            setPage(1);
          }}
        />

        {/* 3. Live Products Grid (4 desktop / 3 tablet / 2 mobile) */}
        <section id="products" className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="mb-5 flex flex-col gap-3 sm:mb-6 md:flex-row md:items-end md:justify-between md:gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-[var(--mw-primary)] sm:text-2xl lg:text-3xl">
                {selectedCategoryName}
              </h2>
              <p className="mt-1 text-xs text-[#5C6178] tabular-nums sm:text-sm">
                {totalMatching} منتج متاح · اختيارات ترند شبابية
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6178]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن تيشيرت، هودي، كارجو..."
                  className="w-full rounded-xl border border-black/12 bg-white py-2.5 pl-3 pr-9 text-sm outline-none focus:border-[var(--mw-primary)]"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as typeof sortBy);
                  setPage(1);
                }}
                aria-label="ترتيب المنتجات"
                className="w-full rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-sm font-bold text-[var(--mw-primary)] outline-none focus:border-[var(--mw-primary)] sm:w-auto"
              >
                <option value="newest">الأحدث</option>
                <option value="trending">الترند</option>
                <option value="price_asc">الأقل سعراً</option>
                <option value="price_desc">الأعلى سعراً</option>
              </select>
            </div>
          </div>

          {productsLoading && products.length === 0 ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-3xl bg-white">
              <Loader2 className="h-7 w-7 animate-spin text-[var(--mw-primary)]" />
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-3xl bg-white p-12 text-center shadow-sm">
              <p className="text-base font-extrabold text-[var(--mw-primary)]">
                لا توجد منتجات مطابقة لبحثك حالياً
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setSearchQuery('');
                }}
                className="mt-4 rounded-xl bg-[var(--mw-primary)] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                عرض كل المنتجات
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenDetail={(id) => setActiveProductId(id)}
                    onQuickAdd={handleQuickAdd}
                  />
                ))}
              </div>

              {hasMore && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    disabled={productsLoading}
                    onClick={() => {
                      const next = page + 1;
                      setPage(next);
                      loadProducts(next, true);
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[var(--mw-primary)] px-8 py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    {productsLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>عرض المزيد</span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* 4. Honest 5-Star Reviews & Quality Trust Section */}
        <ReviewsSection products={products} onToast={pushToast} />
      </main>

      {/* Rich Multi-Column Footer with All 4 Brand Social Icons */}
      <footer className="mt-6 bg-[#14162B] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand & Description */}
            <div className="space-y-4 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-3">
                <BrandLogo
                  logoUrl={settings.logo_url}
                  storeName={settings.store_name}
                  size="lg"
                  onLongPress={handleOpenSecretEntry}
                />
                <div>
                  <div className="text-lg font-extrabold">{settings.store_name}</div>
                  <div className="text-xs font-semibold text-[#FFC83D]">
                    {settings.store_tagline}
                  </div>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-white/75">
                {settings.store_description}
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="mb-4 text-sm font-extrabold text-[#FFC83D]">روابط سريعة</h3>
              <ul className="space-y-2.5 text-sm font-semibold text-white/80">
                <li>
                  <a href="#hero" className="hover:text-white transition-colors">
                    الصفحة الرئيسية
                  </a>
                </li>
                <li>
                  <a href="#categories" className="hover:text-white transition-colors">
                    الأقسام
                  </a>
                </li>
                <li>
                  <a href="#products" className="hover:text-white transition-colors">
                    جميع المنتجات
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    دليل المقاسات
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    سياسة الاستبدال والاسترجاع
                  </button>
                </li>
              </ul>
            </div>

            {/* Payment & Shipping */}
            <div>
              <h3 className="mb-4 text-sm font-extrabold text-[#FFC83D]">الشحن وطرق الدفع</h3>
              <div className="space-y-3 text-sm text-white/80">
                <div className="flex items-start gap-2">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
                  <span>شحن سريع لجميع محافظات مصر الـ 27 مع معاينة الطلب قبل الاستلام.</span>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FFC83D]" />
                  <span>
                    طرق الدفع:{' '}
                    {payment_methods.length > 0
                      ? payment_methods.map((pm) => pm.name).join(' · ')
                      : 'الدفع عند الاستلام · فودافون كاش · إنستا باي'}
                  </span>
                </div>
              </div>
            </div>

            {/* Follow Us & Social Icons */}
            <div>
              <h3 className="mb-4 text-sm font-extrabold text-[#FFC83D]">تابعنا وتواصل معنا</h3>
              <p className="mb-4 text-sm text-white/75">
                أحدث الكولكشنات والعروض الحصرية يومياً على صفحاتنا الرسمية:
              </p>
              <SocialIcons
                links={settings.social_links}
                fallbackWhatsApp={settings.whatsapp_number}
                showAll={true}
                onMissingLink={(msg) => pushToast('info', msg)}
              />
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 text-center text-xs font-semibold text-white/65">
            {settings.footer_text}
          </div>
        </div>
      </footer>

      {/* Floating Draggable WhatsApp Button */}
      <DraggableWhatsApp phone={settings.whatsapp_number} storeName={settings.store_name} />

      {/* Product Detail Modal */}
      <ProductDetailModal
        productId={activeProductId}
        onClose={() => setActiveProductId(null)}
        onOpenSizeGuide={() => setSizeGuideOpen(true)}
        onAddToCart={handleAddToCart}
        onToast={pushToast}
      />

      {/* Real Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        governorates={governorates}
        paymentMethods={payment_methods}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOrderCreated={() => {
          setCartItems([]);
          loadStore(true);
        }}
        onToast={pushToast}
      />

      {/* Secret Admin Login Modal */}
      <AdminLoginModal
        open={loginOpen}
        logoUrl={settings.logo_url}
        storeName={settings.store_name}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setSizeGuideOpen(false)}
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 text-[#14162B] shadow-2xl">
            <button
              type="button"
              onClick={() => setSizeGuideOpen(false)}
              aria-label="إغلاق"
              className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-4 text-lg font-extrabold">دليل المقاسات</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-right text-xs text-[#5C6178]">
                    <th className="py-2">المقاس</th>
                    <th className="py-2">الطول (سم)</th>
                    <th className="py-2">الوزن (كجم)</th>
                    <th className="py-2">الصدر (سم)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6 tabular-nums">
                  {(settings.size_guide?.rows ?? []).map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 font-extrabold">{row.size}</td>
                      <td className="py-2.5">{row.height_cm}</td>
                      <td className="py-2.5">{row.weight_kg}</td>
                      <td className="py-2.5">{row.chest_cm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {settings.size_guide?.note && (
              <p className="mt-4 rounded-xl bg-[#F7F5F2] p-3 text-xs leading-relaxed text-[#5C6178]">
                {settings.size_guide.note}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Return Policy Modal */}
      {policyOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setPolicyOpen(false)}
        >
          <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 text-[#14162B] shadow-2xl">
            <button
              type="button"
              onClick={() => setPolicyOpen(false)}
              aria-label="إغلاق"
              className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-4 text-lg font-extrabold">سياسة الاستبدال والاسترجاع</h3>
            <div className="whitespace-pre-line text-sm leading-relaxed text-[#4A4F66]">
              {settings.return_policy}
            </div>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
