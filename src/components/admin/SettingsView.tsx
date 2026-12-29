import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Save,
  Loader2,
  Plus,
  Trash2,
  Download,
  RotateCcw,
  KeyRound,
  Palette,
  Store,
  MessageCircle,
  CreditCard,
  Ruler,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
} from 'lucide-react';
import type {
  AdminSession,
  BannerSlide,
  PaymentMethod,
  SizeGuideRow,
  StoreSettings,
} from '../../types/store';
import { callRpc } from '../../lib/supabase';
import {
  DEFAULT_LOGO_PATH,
  DEFAULT_THEME_COLORS,
  extractErrorMessage,
  normalizeWhatsApp,
  safeUrl,
} from '../../lib/format';
import { invalidateCatalogCache } from '../../lib/catalogCache';
import { BrandLogo } from '../BrandLogo';

export type SettingsSubTab =
  | 'identity'
  | 'banner'
  | 'social'
  | 'payments'
  | 'policies'
  | 'security';

interface SettingsViewProps {
  session: AdminSession;
  initialSubTab?: SettingsSubTab;
  onSettingsUpdated: (settings: StoreSettings, isDefaultPassword?: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

const SUB_TABS: { id: SettingsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'identity', label: 'الهوية وQR', icon: Store },
  { id: 'banner', label: 'البنر والألوان', icon: Palette },
  { id: 'social', label: 'واتساب والسوشيال', icon: MessageCircle },
  { id: 'payments', label: 'طرق الدفع', icon: CreditCard },
  { id: 'policies', label: 'المقاسات والسياسة', icon: Ruler },
  { id: 'security', label: 'التتبع وكلمة السر', icon: SlidersHorizontal },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  session,
  initialSubTab = 'identity',
  onSettingsUpdated,
  onToast,
  onSessionExpired,
}) => {
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [payments, setPayments] = useState<PaymentMethod[]>([]);
  const [savingPmId, setSavingPmId] = useState<string | null>(null);

  // Password form
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // QR Canvas
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [sData, pmData] = await Promise.all([
          callRpc<StoreSettings>('admin_get_settings', { p_token: session.token }),
          callRpc<PaymentMethod[]>('admin_list_payment_methods', { p_token: session.token }),
        ]);
        if (!active) return;
        setSettings({
          ...sData,
          banner_slides: Array.isArray(sData.banner_slides) ? sData.banner_slides : [],
          theme_colors: { ...DEFAULT_THEME_COLORS, ...(sData.theme_colors ?? {}) },
          social_links: {
            facebook: sData.social_links?.facebook ?? '',
            instagram: sData.social_links?.instagram ?? '',
            tiktok: sData.social_links?.tiktok ?? '',
            whatsapp: sData.social_links?.whatsapp ?? '',
          },
          size_guide: {
            note: sData.size_guide?.note ?? '',
            rows: Array.isArray(sData.size_guide?.rows) ? sData.size_guide.rows : [],
          },
        });
        setPayments(Array.isArray(pmData) ? pmData : []);
      } catch (err) {
        const msg = extractErrorMessage(err);
        if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
          onSessionExpired();
          return;
        }
        onToast('error', msg);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [session.token]);

  const effectiveQrUrl =
    (settings?.qr_url ?? '').trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  useEffect(() => {
    if (subTab !== 'identity' || !qrCanvasRef.current || !effectiveQrUrl) return;
    QRCode.toCanvas(
      qrCanvasRef.current,
      effectiveQrUrl,
      {
        width: 180,
        margin: 2,
        color: {
          dark: settings?.theme_colors?.primary || '#14162B',
          light: '#FFFFFF',
        },
      },
      () => {},
    );
  }, [subTab, effectiveQrUrl, settings?.theme_colors?.primary]);

  const handleSaveSettings = async (patch?: Partial<StoreSettings>) => {
    if (!settings) return;
    const payload = { ...settings, ...(patch ?? {}) };
    setSaving(true);
    try {
      const updated = await callRpc<StoreSettings>('admin_update_settings', {
        p_token: session.token,
        p_payload: {
          store_name: payload.store_name,
          store_tagline: payload.store_tagline,
          store_description: payload.store_description,
          logo_url: payload.logo_url,
          footer_text: payload.footer_text,
          banner_slides: payload.banner_slides,
          theme_colors: payload.theme_colors,
          whatsapp_number: payload.whatsapp_number,
          social_links: payload.social_links,
          shipping_enabled: payload.shipping_enabled,
          free_shipping_threshold:
            payload.free_shipping_threshold === null || payload.free_shipping_threshold === undefined
              ? ''
              : payload.free_shipping_threshold,
          low_stock_threshold: payload.low_stock_threshold,
          meta_pixel_id: payload.meta_pixel_id,
          tiktok_pixel_id: payload.tiktok_pixel_id,
          size_guide: payload.size_guide,
          return_policy: payload.return_policy,
          qr_url: payload.qr_url,
        },
      });
      invalidateCatalogCache();
      const merged: StoreSettings = {
        ...updated,
        is_default_password: settings.is_default_password,
      };
      setSettings(merged);
      onSettingsUpdated(merged, settings.is_default_password);
      onToast('success', 'تم حفظ الإعدادات وتطبيقها فوراً على المتجر.');
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePaymentMethod = async (pm: PaymentMethod) => {
    setSavingPmId(pm.id);
    try {
      const updated = await callRpc<PaymentMethod>('admin_save_payment_method', {
        p_token: session.token,
        p_payload: pm,
      });
      invalidateCatalogCache();
      setPayments((prev) => prev.map((x) => (x.id === pm.id ? updated : x)));
      onToast('success', `تم حفظ طريقة الدفع "${updated.name}".`);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSavingPmId(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPass || !newPass || !confirmPass) {
      onToast('error', 'يرجى تعبئة جميع حقول كلمة السر.');
      return;
    }
    if (newPass.length < 4) {
      onToast('error', 'كلمة السر الجديدة يجب أن تكون 4 أحرف/أرقام على الأقل.');
      return;
    }
    if (newPass !== confirmPass) {
      onToast('error', 'كلمة السر الجديدة وتأكيدها غير متطابقين.');
      return;
    }
    setChangingPass(true);
    try {
      await callRpc('admin_change_password', {
        p_token: session.token,
        p_old_password: oldPass,
        p_new_password: newPass,
        p_confirm_password: confirmPass,
      });
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      if (settings) {
        const updated = { ...settings, is_default_password: false };
        setSettings(updated);
        onSettingsUpdated(updated, false);
      }
      onToast('success', 'تم تغيير كلمة السر بنجاح.');
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setChangingPass(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrCanvasRef.current) return;
    const link = document.createElement('a');
    link.download = 'mido-wear-qr.png';
    link.href = qrCanvasRef.current.toDataURL('image/png');
    link.click();
  };

  const updateSlide = (idx: number, patch: Partial<BannerSlide>) => {
    if (!settings) return;
    const slides = settings.banner_slides.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setSettings({ ...settings, banner_slides: slides });
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    if (!settings) return;
    const target = idx + dir;
    if (target < 0 || target >= settings.banner_slides.length) return;
    const copy = [...settings.banner_slides];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSettings({
      ...settings,
      banner_slides: copy.map((s, i) => ({ ...s, sort_order: i + 1 })),
    });
  };

  const addSlide = () => {
    if (!settings) return;
    const next: BannerSlide = {
      id: `slide-${Date.now()}`,
      title: 'عرض جديد',
      subtitle: 'وصف قصير للعرض',
      cta_text: 'تسوق الآن',
      cta_link: '#products',
      image_url: '',
      bg_color: '#14162B',
      is_active: true,
      sort_order: settings.banner_slides.length + 1,
    };
    setSettings({ ...settings, banner_slides: [...settings.banner_slides, next] });
  };

  const removeSlide = (idx: number) => {
    if (!settings || settings.banner_slides.length <= 1) {
      onToast('error', 'يجب إبقاء شريحة واحدة على الأقل.');
      return;
    }
    setSettings({
      ...settings,
      banner_slides: settings.banner_slides.filter((_, i) => i !== idx),
    });
  };

  const updateSizeRow = (idx: number, patch: Partial<SizeGuideRow>) => {
    if (!settings) return;
    const rows = settings.size_guide.rows.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    setSettings({ ...settings, size_guide: { ...settings.size_guide, rows } });
  };

  if (loading || !settings) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-black/8 bg-white p-8">
        <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14162B] text-white'
                  : 'bg-white text-[#5C6178] border border-black/8 hover:text-[#14162B]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Identity & QR */}
      {subTab === 'identity' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-black/8 bg-white p-5 lg:col-span-2 sm:p-6">
            <h3 className="text-lg font-extrabold text-[#14162B]">الهوية الأساسية والفوتر</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">اسم المتجر</label>
                <input
                  type="text"
                  value={settings.store_name}
                  onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold">الشعار النصي القصير</label>
                <input
                  type="text"
                  value={settings.store_tagline}
                  onChange={(e) => setSettings({ ...settings, store_tagline: e.target.value })}
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">وصف المتجر</label>
              <textarea
                rows={3}
                value={settings.store_description}
                onChange={(e) => setSettings({ ...settings, store_description: e.target.value })}
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">رابط صورة اللوجو</label>
              <div className="flex items-center gap-3">
                <BrandLogo logoUrl={settings.logo_url} storeName={settings.store_name} size="lg" />
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.logo_url}
                    onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                    placeholder={DEFAULT_LOGO_PATH}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, logo_url: DEFAULT_LOGO_PATH })}
                    className="text-xs font-bold text-[#FF5A4E] hover:underline cursor-pointer"
                  >
                    استعادة لوجو ميدو المرفق
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">نص الفوتر</label>
              <input
                type="text"
                value={settings.footer_text}
                onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveSettings()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-6 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>حفظ الهوية والفوتر</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <div className="w-full text-center">
              <h3 className="text-lg font-extrabold text-[#14162B]">QR المتجر</h3>
              <p className="mt-1 text-xs text-[#5C6178]">يُستخدم في المطبوعات والفواتير</p>
            </div>
            <div className="rounded-2xl border border-black/10 bg-white p-3">
              <canvas ref={qrCanvasRef} />
            </div>
            <div className="w-full space-y-2">
              <label className="block text-xs font-semibold text-[#5C6178]">الرابط داخل رمز QR</label>
              <input
                type="url"
                dir="ltr"
                value={settings.qr_url}
                onChange={(e) => setSettings({ ...settings, qr_url: e.target.value })}
                placeholder={typeof window !== 'undefined' ? window.location.origin : 'https://...'}
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3 py-2 text-xs outline-none focus:border-[#14162B] focus:bg-white"
              />
              <button
                type="button"
                onClick={handleDownloadQr}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14162B] px-4 py-2.5 text-sm font-bold text-white hover:opacity-95 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>تحميل صورة QR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Banner & Colors */}
      {subTab === 'banner' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-extrabold text-[#14162B]">ألوان الهوية البصرية</h3>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, theme_colors: { ...DEFAULT_THEME_COLORS } })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/12 px-3 py-1.5 text-xs font-bold text-[#5C6178] hover:text-[#14162B] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة الألوان الافتراضية</span>
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['primary', 'اللون الأساسي (كحلي)'],
                  ['accent', 'لون أزرار الشراء (مرجاني)'],
                  ['offer', 'لون العروض (أصفر)'],
                  ['background', 'خلفية المتجر'],
                  ['surface', 'خلفية الكروت'],
                  ['text', 'لون النصوص'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-black/10 bg-[#FAF8F5] px-4 py-3"
                >
                  <span className="text-sm font-semibold">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs uppercase text-[#5C6178]">
                      {settings.theme_colors[key]}
                    </span>
                    <input
                      type="color"
                      value={settings.theme_colors[key]}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          theme_colors: { ...settings.theme_colors, [key]: e.target.value },
                        })
                      }
                      className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-extrabold text-[#14162B]">
                شرائح البنر ({settings.banner_slides.length})
              </h3>
              <button
                type="button"
                onClick={addSlide}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#14162B] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة شريحة</span>
              </button>
            </div>

            <div className="space-y-4">
              {settings.banner_slides.map((slide, idx) => (
                <div
                  key={slide.id || idx}
                  className="space-y-3 rounded-2xl border border-black/10 bg-[#FAF8F5] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#14162B]">
                      شريحة {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={slide.is_active}
                          onChange={(e) => updateSlide(idx, { is_active: e.target.checked })}
                          className="h-4 w-4 accent-[#14162B]"
                        />
                        <span>مفعّلة</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, -1)}
                        disabled={idx === 0}
                        aria-label="تحريك لأعلى"
                        className="rounded-lg border border-black/10 bg-white p-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, 1)}
                        disabled={idx === settings.banner_slides.length - 1}
                        aria-label="تحريك لأسفل"
                        className="rounded-lg border border-black/10 bg-white p-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlide(idx)}
                        aria-label="حذف الشريحة"
                        className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={slide.title}
                      onChange={(e) => updateSlide(idx, { title: e.target.value })}
                      placeholder="العنوان الرئيسي"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#14162B]"
                    />
                    <input
                      type="text"
                      value={slide.subtitle}
                      onChange={(e) => updateSlide(idx, { subtitle: e.target.value })}
                      placeholder="العنوان الفرعي"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#14162B]"
                    />
                    <input
                      type="text"
                      value={slide.cta_text}
                      onChange={(e) => updateSlide(idx, { cta_text: e.target.value })}
                      placeholder="نص الزر"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#14162B]"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={slide.cta_link}
                      onChange={(e) => updateSlide(idx, { cta_link: e.target.value })}
                      placeholder="#products"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#14162B]"
                    />
                    <input
                      type="url"
                      dir="ltr"
                      value={slide.image_url}
                      onChange={(e) => updateSlide(idx, { image_url: e.target.value })}
                      placeholder="رابط صورة الشريحة (اختياري)"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#14162B]"
                    />
                    <label className="flex items-center justify-between rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm">
                      <span className="text-[#5C6178]">لون الخلفية</span>
                      <input
                        type="color"
                        value={slide.bg_color || '#14162B'}
                        onChange={(e) => updateSlide(idx, { bg_color: e.target.value })}
                        className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>

                  {safeUrl(slide.image_url) && (
                    <div className="overflow-hidden rounded-xl border border-black/10 bg-[#14162B]">
                      <img
                        src={safeUrl(slide.image_url)}
                        alt={slide.title}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full object-cover"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-5">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveSettings()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-6 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>حفظ البنر والألوان</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: WhatsApp & Social */}
      {subTab === 'social' && (
        <div className="space-y-5 rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-[#14162B]">رقم واتساب وروابط السوشيال</h3>
          <p className="text-sm text-[#5C6178]">
            يمكنك كتابة الرقم المصري بصيغة <span dir="ltr">01283460724</span> وسيتم تحويله تلقائياً إلى{' '}
            <span dir="ltr" className="font-bold text-[#14162B]">
              201283460724
            </span>
            . أي رابط سوشيال تتركه فارغاً تختفي أيقونته من الفوتر تلقائياً.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold">رقم واتساب المتجر (للزر والفواتير)</label>
              <input
                type="text"
                dir="ltr"
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                placeholder="01283460724"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
              {settings.whatsapp_number && (
                <p className="mt-1 text-xs text-[#5C6178]">
                  بعد التحويل التلقائي:{' '}
                  <span dir="ltr" className="font-mono font-bold text-[#14162B]">
                    {normalizeWhatsApp(settings.whatsapp_number)}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">رقم واتساب الفوتر</label>
              <input
                type="text"
                dir="ltr"
                value={settings.social_links.whatsapp}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    social_links: { ...settings.social_links, whatsapp: e.target.value },
                  })
                }
                placeholder="01283460724"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">رابط فيسبوك</label>
              <input
                type="url"
                dir="ltr"
                value={settings.social_links.facebook}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    social_links: { ...settings.social_links, facebook: e.target.value },
                  })
                }
                placeholder="https://facebook.com/..."
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">رابط إنستجرام</label>
              <input
                type="url"
                dir="ltr"
                value={settings.social_links.instagram}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    social_links: { ...settings.social_links, instagram: e.target.value },
                  })
                }
                placeholder="https://instagram.com/..."
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">رابط تيك توك</label>
              <input
                type="url"
                dir="ltr"
                value={settings.social_links.tiktok}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    social_links: { ...settings.social_links, tiktok: e.target.value },
                  })
                }
                placeholder="https://tiktok.com/@..."
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveSettings()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-6 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>حفظ روابط التواصل</span>
          </button>
        </div>
      )}

      {/* Tab 4: Payment Methods */}
      {subTab === 'payments' && (
        <div className="space-y-4">
          {payments.map((pm) => (
            <div key={pm.id} className="space-y-4 rounded-2xl border border-black/8 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-base font-extrabold text-[#14162B]">{pm.name}</h4>
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(pm.is_active)}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x) => (x.id === pm.id ? { ...x, is_active: e.target.checked } : x)),
                      )
                    }
                    className="h-4 w-4 accent-[#14162B]"
                  />
                  <span>ظاهرة للعملاء</span>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#5C6178]">الاسم</label>
                  <input
                    type="text"
                    value={pm.name}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x) => (x.id === pm.id ? { ...x, name: e.target.value } : x)),
                      )
                    }
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#5C6178]">
                    رقم الحساب / المحفظة (إن وجد)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={pm.account_number}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x) =>
                          x.id === pm.id ? { ...x, account_number: e.target.value } : x,
                        ),
                      )
                    }
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C6178]">
                  تعليمات التحويل / الدفع
                </label>
                <textarea
                  rows={2}
                  value={pm.instructions}
                  onChange={(e) =>
                    setPayments((prev) =>
                      prev.map((x) =>
                        x.id === pm.id ? { ...x, instructions: e.target.value } : x,
                      ),
                    )
                  }
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>
              <button
                type="button"
                disabled={savingPmId === pm.id}
                onClick={() => handleSavePaymentMethod(pm)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14162B] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {savingPmId === pm.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>حفظ {pm.name}</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Size Guide & Return Policy */}
      {subTab === 'policies' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-[#14162B]">دليل المقاسات (بالطول والوزن)</h3>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    size_guide: {
                      ...settings.size_guide,
                      rows: [
                        ...settings.size_guide.rows,
                        { size: '', height_cm: '', weight_kg: '', chest_cm: '' },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#14162B] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة صف مقاس</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-right text-xs text-[#5C6178]">
                    <th className="py-2 pl-2">المقاس</th>
                    <th className="py-2 pl-2">الطول (سم)</th>
                    <th className="py-2 pl-2">الوزن (كجم)</th>
                    <th className="py-2 pl-2">محيط الصدر (سم)</th>
                    <th className="py-2 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6">
                  {settings.size_guide.rows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pl-2">
                        <input
                          type="text"
                          value={row.size}
                          onChange={(e) => updateSizeRow(idx, { size: e.target.value })}
                          className="w-full rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-sm"
                        />
                      </td>
                      <td className="py-2 pl-2">
                        <input
                          type="text"
                          value={row.height_cm}
                          onChange={(e) => updateSizeRow(idx, { height_cm: e.target.value })}
                          className="w-full rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-sm tabular-nums"
                        />
                      </td>
                      <td className="py-2 pl-2">
                        <input
                          type="text"
                          value={row.weight_kg}
                          onChange={(e) => updateSizeRow(idx, { weight_kg: e.target.value })}
                          className="w-full rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-sm tabular-nums"
                        />
                      </td>
                      <td className="py-2 pl-2">
                        <input
                          type="text"
                          value={row.chest_cm}
                          onChange={(e) => updateSizeRow(idx, { chest_cm: e.target.value })}
                          className="w-full rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-sm tabular-nums"
                        />
                      </td>
                      <td className="py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              size_guide: {
                                ...settings.size_guide,
                                rows: settings.size_guide.rows.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          aria-label="حذف الصف"
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-semibold">ملاحظة أسفل دليل المقاسات</label>
              <input
                type="text"
                value={settings.size_guide.note}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    size_guide: { ...settings.size_guide, note: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <h3 className="mb-3 text-lg font-extrabold text-[#14162B]">سياسة الاستبدال والاسترجاع</h3>
            <textarea
              rows={8}
              value={settings.return_policy}
              onChange={(e) => setSettings({ ...settings, return_policy: e.target.value })}
              className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-3 text-sm leading-relaxed outline-none focus:border-[#14162B] focus:bg-white"
            />
            <div className="mt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveSettings()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-6 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>حفظ دليل المقاسات والسياسة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Tracking, Shipping Defaults & Password */}
      {subTab === 'security' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <h3 className="text-lg font-extrabold text-[#14162B]">التتبع وإعدادات الشحن العامة</h3>

            <label className="flex items-center justify-between rounded-xl border border-black/10 bg-[#FAF8F5] px-4 py-3">
              <span className="text-sm font-semibold">تفعيل الشحن للمتجر كله</span>
              <input
                type="checkbox"
                checked={settings.shipping_enabled}
                onChange={(e) => setSettings({ ...settings, shipping_enabled: e.target.checked })}
                className="h-5 w-5 accent-[#14162B]"
              />
            </label>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                الشحن المجاني فوق مبلغ (بعد الخصم — اتركه فارغاً لإلغائه)
              </label>
              <input
                type="number"
                min={0}
                value={settings.free_shipping_threshold ?? ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    free_shipping_threshold:
                      e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                placeholder="1500"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm tabular-nums outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">حد تنبيه المخزون المنخفض</label>
              <input
                type="number"
                min={0}
                value={settings.low_stock_threshold}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    low_stock_threshold: Math.max(0, Number(e.target.value || 0)),
                  })
                }
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm tabular-nums outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">Meta Pixel ID</label>
              <input
                type="text"
                dir="ltr"
                value={settings.meta_pixel_id}
                onChange={(e) => setSettings({ ...settings, meta_pixel_id: e.target.value })}
                placeholder="مثال: 123456789012345"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold">TikTok Pixel ID</label>
              <input
                type="text"
                dir="ltr"
                value={settings.tiktok_pixel_id}
                onChange={(e) => setSettings({ ...settings, tiktok_pixel_id: e.target.value })}
                placeholder="مثال: CXXXXXXXXXXXXXXX"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-6 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>حفظ إعدادات التتبع والشحن</span>
            </button>
          </div>

          <div className="rounded-2xl border border-black/8 bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#14162B]" />
              <h3 className="text-lg font-extrabold text-[#14162B]">تغيير كلمة سر المدير</h3>
            </div>

            {session.actor_type !== 'admin' ? (
              <p className="rounded-xl bg-[#FAF8F5] p-4 text-sm text-[#5C6178]">
                تغيير كلمة السر الرئيسية متاح للمدير الرئيسي فقط.
              </p>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                {settings.is_default_password && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>ما زلت تستخدم كلمة السر الافتراضية (5555). يُرجى تغييرها فوراً.</span>
                  </div>
                )}
                <div>
                  <label className="mb-1.5 block text-sm font-semibold">كلمة السر الحالية</label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={oldPass}
                    onChange={(e) => setOldPass(e.target.value)}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold">كلمة السر الجديدة</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold">تأكيد كلمة السر الجديدة</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={changingPass}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#14162B] px-6 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
                >
                  {changingPass ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>تغيير كلمة السر</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
