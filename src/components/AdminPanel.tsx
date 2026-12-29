import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Barcode,
  Sparkles,
  Percent,
  Boxes,
  ShoppingBag,
  Bell,
  Truck,
  CreditCard,
  Users,
  BarChart3,
  Star,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import type { AdminSession, DashboardSummary, StoreSettings } from '../types/store';
import { callRpc } from '../lib/supabase';
import { extractErrorMessage } from '../lib/format';
import { BrandLogo } from './BrandLogo';
import { SettingsView, type SettingsSubTab } from './admin/SettingsView';
import { CategoriesView } from './admin/CategoriesView';
import { ProductsView } from './admin/ProductsView';
import { PaymentMethodsView } from './admin/PaymentMethodsView';
import { ShippingView } from './admin/ShippingView';

type AdminTabId =
  | 'overview'
  | 'products'
  | 'categories'
  | 'barcode'
  | 'promos'
  | 'discounts'
  | 'inventory'
  | 'orders'
  | 'notifications'
  | 'shipping'
  | 'payments'
  | 'staff'
  | 'reports'
  | 'reviews'
  | 'settings';

interface NavItem {
  id: AdminTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  stage?: number;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'products', label: 'المنتجات', icon: Package },
  { id: 'categories', label: 'الأقسام', icon: FolderTree },
  { id: 'barcode', label: 'الباركود', icon: Barcode, stage: 7 },
  { id: 'promos', label: 'كروت العروض', icon: Sparkles, stage: 7 },
  { id: 'discounts', label: 'أكواد الخصم', icon: Percent, stage: 7 },
  { id: 'inventory', label: 'المخزون', icon: Boxes, stage: 7 },
  { id: 'orders', label: 'الأوردرات', icon: ShoppingBag, stage: 7 },
  { id: 'notifications', label: 'الإشعارات', icon: Bell, stage: 7 },
  { id: 'shipping', label: 'المحافظات والشحن', icon: Truck },
  { id: 'payments', label: 'بوابات الدفع', icon: CreditCard },
  { id: 'staff', label: 'الموظفين', icon: Users, stage: 7 },
  { id: 'reports', label: 'التقارير والأرباح', icon: BarChart3, stage: 7 },
  { id: 'reviews', label: 'التقييمات', icon: Star, stage: 7 },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

interface AdminPanelProps {
  session: AdminSession;
  storeSettings: StoreSettings;
  onExit: () => void;
  onLogout: () => void;
  onSettingsUpdated: (settings: StoreSettings, isDefaultPassword?: boolean) => void;
  onCatalogChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

export default function AdminPanel({
  session,
  storeSettings,
  onExit,
  onLogout,
  onSettingsUpdated,
  onCatalogChanged,
  onToast,
  onSessionExpired,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('identity');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  useEffect(() => {
    let active = true;
    const loadSummary = async () => {
      setLoadingSummary(true);
      try {
        const res = await callRpc<DashboardSummary>('admin_get_dashboard_summary', {
          p_token: session.token,
        });
        if (active) setSummary(res);
      } catch (err) {
        const msg = extractErrorMessage(err);
        if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
          onSessionExpired();
          return;
        }
        onToast('error', msg);
      } finally {
        if (active) setLoadingSummary(false);
      }
    };
    if (activeTab === 'overview') {
      loadSummary();
    }
    return () => {
      active = false;
    };
  }, [activeTab, session.token]);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F4F2EE] text-[#14162B]" dir="rtl">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Right Sidebar (RTL) */}
      <aside
        className={`fixed bottom-0 right-0 top-0 z-50 flex w-72 flex-col bg-[#14162B] text-white transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 p-4">
          <div className="flex items-center gap-3">
            <BrandLogo
              logoUrl={storeSettings.logo_url}
              storeName={storeSettings.store_name}
              size="sm"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold">{storeSettings.store_name}</div>
              <div className="text-xs text-white/65">{session.actor_name}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="إغلاق القائمة"
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const locked =
              session.actor_type === 'staff' &&
              item.id !== 'overview' &&
              !(item.id === 'payments' ? session.permissions?.settings : session.permissions?.[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                disabled={Boolean(locked)}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#FF5A4E] text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.stage && (
                  <span className="text-[11px] font-normal text-white/60">م{item.stage}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-1.5">
          <button
            type="button"
            onClick={onExit}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white/85 hover:bg-white/10 cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة للمتجر</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/15 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen flex-col lg:pr-72">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-black/8 bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح القائمة"
              className="rounded-xl border border-black/10 p-2 text-[#14162B] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-extrabold text-[#14162B] sm:text-xl">
              {currentNav.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-black/12 bg-[#FAF8F5] px-3.5 py-2 text-xs font-bold text-[#14162B] hover:bg-black/5 cursor-pointer"
          >
            <span>معاينة المتجر</span>
            <ArrowRight className="h-3.5 w-3.5 rotate-180" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6">

          {activeTab === 'overview' && (
            <div className="space-y-6">
              {loadingSummary || !summary ? (
                <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-black/8 bg-white">
                  <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: 'إجمالي المنتجات', value: summary.total_products },
                    { label: 'الأقسام', value: summary.total_categories },
                    { label: 'الأوردرات الجديدة', value: summary.new_orders },
                    { label: 'إجمالي الأوردرات', value: summary.total_orders },
                    { label: 'إشعارات غير مقروءة', value: summary.unread_notifications },
                    { label: 'تقييمات بانتظار الموافقة', value: summary.pending_reviews },
                    { label: 'أصناف بمخزون منخفض', value: summary.low_stock_variants },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-2xl border border-black/8 bg-white p-5"
                    >
                      <div className="text-xs font-semibold text-[#5C6178]">{kpi.label}</div>
                      <div className="mt-2 text-3xl font-extrabold text-[#14162B] tabular-nums">
                        {kpi.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-3 text-sm font-bold text-white cursor-pointer"
                >
                  <Package className="h-4 w-4" />
                  <span>إدارة المنتجات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('categories')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#14162B] px-5 py-3 text-sm font-bold text-white cursor-pointer"
                >
                  <FolderTree className="h-4 w-4" />
                  <span>إضافة وإدارة الأقسام</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/15 bg-white px-5 py-3 text-sm font-bold text-[#14162B] cursor-pointer"
                >
                  <CreditCard className="h-4 w-4 text-[#FF5A4E]" />
                  <span>بوابات الدفع</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('shipping')}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/15 bg-white px-5 py-3 text-sm font-bold text-[#14162B] cursor-pointer"
                >
                  <Truck className="h-4 w-4 text-[#14162B]" />
                  <span>المحافظات والشحن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsSubTab('identity');
                    setActiveTab('settings');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/15 bg-white px-5 py-3 text-sm font-bold text-[#14162B] cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  <span>الإعدادات</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <ProductsView
              session={session}
              onGoCategories={() => setActiveTab('categories')}
              onCatalogChanged={onCatalogChanged}
              onToast={onToast}
              onSessionExpired={onSessionExpired}
            />
          )}

          {activeTab === 'categories' && (
            <CategoriesView
              session={session}
              onCatalogChanged={onCatalogChanged}
              onToast={onToast}
              onSessionExpired={onSessionExpired}
            />
          )}

          {activeTab === 'shipping' && (
            <ShippingView
              session={session}
              storeSettings={storeSettings}
              onSettingsUpdated={(updated) => onSettingsUpdated(updated)}
              onCatalogChanged={onCatalogChanged}
              onToast={onToast}
              onSessionExpired={onSessionExpired}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentMethodsView
              session={session}
              onCatalogChanged={onCatalogChanged}
              onToast={onToast}
              onSessionExpired={onSessionExpired}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              session={session}
              initialSubTab={settingsSubTab}
              onSettingsUpdated={onSettingsUpdated}
              onToast={onToast}
              onSessionExpired={onSessionExpired}
            />
          )}

          {activeTab !== 'overview' &&
            activeTab !== 'products' &&
            activeTab !== 'categories' &&
            activeTab !== 'shipping' &&
            activeTab !== 'payments' &&
            activeTab !== 'settings' && (
              <div className="rounded-2xl border border-black/8 bg-white p-8 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F2EE] text-[#14162B]">
                  <currentNav.icon className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-extrabold text-[#14162B]">{currentNav.label}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#5C6178]">
                  هذا القسم مجدول للتنفيذ الفعلي مع الربط الكامل بقاعدة البيانات في المرحلة{' '}
                  {currentNav.stage ?? 7}. لا توجد أزرار شكلية أو بيانات مؤقتة.
                </p>
              </div>
            )}
        </main>
      </div>
    </div>
  );
}
