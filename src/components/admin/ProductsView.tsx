import React, { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  Loader2,
  X,
  Upload,
  Search,
  Sparkles,
  FolderTree,
  FileSpreadsheet,
  Download,
  FileUp,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import type {
  AdminProductFull,
  AdminProductRow,
  AdminSession,
  Category,
  ProductVariant,
} from '../../types/store';
import { callRpc } from '../../lib/supabase';
import { extractErrorMessage, formatEGP } from '../../lib/format';
import { invalidateCatalogCache } from '../../lib/catalogCache';
import { uploadImageViaFunction } from '../../lib/imageCompress';
import { getProductVisual, TRENDY_IMAGES, TRENDY_PRESET_LIST } from '../../lib/trendyAssets';
import {
  downloadCatalogTemplate,
  exportCatalogBackup,
  parseCatalogExcelFile,
  type CatalogExcelPayloadRow,
  type ParsedCatalogExcelResult,
} from '../../lib/excelCatalog';

interface ProductsViewProps {
  session: AdminSession;
  onGoCategories: () => void;
  onCatalogChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

interface ProductFormState {
  id: string;
  code: string;
  name: string;
  category_id: string;
  description: string;
  price_before: string;
  price_after: string;
  cost_price: string;
  images: [string, string, string, string];
  thumbs: [string, string, string, string];
  is_trending: boolean;
  is_new: boolean;
  is_recommended: boolean;
  is_visible: boolean;
  variants: ProductVariant[];
}

const createEmptyForm = (defaultCatId = ''): ProductFormState => ({
  id: '',
  code: '',
  name: '',
  category_id: defaultCatId,
  description: '',
  price_before: '',
  price_after: '',
  cost_price: '0',
  images: ['', '', '', ''],
  thumbs: ['', '', '', ''],
  is_trending: false,
  is_new: true,
  is_recommended: false,
  is_visible: true,
  variants: [{ size: 'M', color: 'أسود', color_hex: '#18181B', stock: 10, is_active: true }],
});

export const ProductsView: React.FC<ProductsViewProps> = ({
  session,
  onGoCategories,
  onCatalogChanged,
  onToast,
  onSessionExpired,
}) => {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [applyingDemo, setApplyingDemo] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [loadingForm, setLoadingForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [form, setForm] = useState<ProductFormState>(createEmptyForm());

  // Excel import/export state
  const [excelBusy, setExcelBusy] = useState<'template' | 'export' | 'parse' | 'import' | null>(null);
  const [excelPreview, setExcelPreview] = useState<{ fileName: string; parsed: ParsedCatalogExcelResult } | null>(null);

  const loadData = async (q = search, cid = catFilter) => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        callRpc<{ items: AdminProductRow[] }>('admin_list_products', {
          p_token: session.token,
          p_search: q.trim() || null,
          p_category_id: cid || null,
          p_page: 1,
          p_page_size: 50,
        }),
        callRpc<Category[]>('admin_list_categories', { p_token: session.token }),
      ]);
      setProducts(pRes?.items ?? []);
      setCategories(Array.isArray(cRes) ? cRes : []);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => loadData(search, catFilter), 250);
    return () => window.clearTimeout(t);
  }, [search, catFilter, session.token]);

  const openNew = () => {
    setForm(createEmptyForm(categories[0]?.id || ''));
    setModalOpen(true);
  };

  const openEdit = async (productId: string) => {
    setModalOpen(true);
    setLoadingForm(true);
    try {
      const full = await callRpc<AdminProductFull | null>('admin_get_product_full', {
        p_token: session.token,
        p_product_id: productId,
      });
      if (!full) throw new Error('المنتج غير موجود.');
      const imgs: [string, string, string, string] = ['', '', '', ''];
      const thms: [string, string, string, string] = ['', '', '', ''];
      for (let i = 0; i < 4; i++) {
        imgs[i] = full.images?.[i] || '';
        thms[i] = full.image_thumbs?.[i] || imgs[i];
      }
      setForm({
        id: full.id,
        code: full.code || '',
        name: full.name || '',
        category_id: full.category_id || '',
        description: full.description || '',
        price_before: full.price_before !== null && full.price_before !== undefined ? String(full.price_before) : '',
        price_after: String(full.price_after ?? 0),
        cost_price: String(full.cost_price ?? 0),
        images: imgs,
        thumbs: thms,
        is_trending: Boolean(full.is_trending),
        is_new: Boolean(full.is_new),
        is_recommended: Boolean(full.is_recommended),
        is_visible: full.is_visible !== false,
        variants:
          full.variants?.length > 0
            ? full.variants
            : [{ size: 'مقاس واحد', color: 'افتراضي', color_hex: '#14162B', stock: 0, is_active: true }],
      });
    } catch (err) {
      onToast('error', extractErrorMessage(err));
      setModalOpen(false);
    } finally {
      setLoadingForm(false);
    }
  };

  const handleImageUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const res = await uploadImageViaFunction(file, session.token);
      setForm((prev) => {
        const images: [string, string, string, string] = [...prev.images];
        const thumbs: [string, string, string, string] = [...prev.thumbs];
        images[idx] = res.url;
        thumbs[idx] = res.thumb_url;
        return { ...prev, images, thumbs };
      });
      onToast('success', `تم رفع الصورة ${idx + 1} بنجاح.`);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onToast('error', 'اسم المنتج مطلوب.');
      return;
    }
    const priceAfter = Number(form.price_after);
    if (!Number.isFinite(priceAfter) || priceAfter < 0) {
      onToast('error', 'السعر بعد الخصم غير صالح.');
      return;
    }

    const cleanImages = form.images.map((s) => s.trim()).filter(Boolean);
    const cleanThumbs = form.images
      .map((img, i) => (img.trim() ? form.thumbs[i].trim() || img.trim() : ''))
      .filter(Boolean);

    setSaving(true);
    try {
      await callRpc('admin_save_product', {
        p_token: session.token,
        p_payload: {
          id: form.id || undefined,
          code: form.code.trim() || undefined,
          name: form.name.trim(),
          category_id: form.category_id || null,
          description: form.description,
          price_before: form.price_before.trim() === '' ? null : Number(form.price_before),
          price_after: priceAfter,
          cost_price: Number(form.cost_price || 0),
          images: cleanImages,
          image_thumbs: cleanThumbs,
          is_trending: form.is_trending,
          is_new: form.is_new,
          is_recommended: form.is_recommended,
          is_visible: form.is_visible,
          variants: form.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            size: v.size.trim(),
            color: v.color.trim(),
            color_hex: v.color_hex || '#14162B',
            stock: Math.max(0, Number(v.stock || 0)),
            is_active: v.is_active !== false,
          })),
        },
      });
      invalidateCatalogCache();
      onCatalogChanged();
      setModalOpen(false);
      onToast('success', form.id ? 'تم تحديث المنتج بنجاح.' : 'تمت إضافة المنتج بنجاح.');
      await loadData();
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: AdminProductRow) => {
    if (!window.confirm(`هل تريد حذف المنتج "${product.name}"؟`)) return;
    try {
      await callRpc('admin_delete_product', {
        p_token: session.token,
        p_product_id: product.id,
      });
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', 'تم حذف المنتج بنجاح.');
      await loadData();
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    }
  };

  const handleApplyTrendyImagesToDb = async () => {
    setApplyingDemo(true);
    try {
      const catImages = [
        { slug: 'tshirts', image_url: TRENDY_IMAGES.tshirts, thumb_url: TRENDY_IMAGES.tshirts },
        { slug: 'sweatshirts', image_url: TRENDY_IMAGES.sweatshirts, thumb_url: TRENDY_IMAGES.sweatshirts },
        { slug: 'pants', image_url: TRENDY_IMAGES.pants, thumb_url: TRENDY_IMAGES.pants },
        { slug: 'shirts', image_url: TRENDY_IMAGES.jacketsShirts, thumb_url: TRENDY_IMAGES.jacketsShirts },
        { slug: 'jackets', image_url: TRENDY_IMAGES.jacketsShirts, thumb_url: TRENDY_IMAGES.jacketsShirts },
        { slug: 'shoes', image_url: TRENDY_IMAGES.shoesAccessories, thumb_url: TRENDY_IMAGES.shoesAccessories },
        { slug: 'accessories', image_url: TRENDY_IMAGES.shoesAccessories, thumb_url: TRENDY_IMAGES.shoesAccessories },
      ];
      const prodImages = [
        { code: 'MW-P0001', images: [TRENDY_IMAGES.tshirts], image_thumbs: [TRENDY_IMAGES.tshirts] },
        { code: 'MW-P0002', images: [TRENDY_IMAGES.tshirts], image_thumbs: [TRENDY_IMAGES.tshirts] },
        { code: 'MW-P0003', images: [TRENDY_IMAGES.sweatshirts], image_thumbs: [TRENDY_IMAGES.sweatshirts] },
        { code: 'MW-P0004', images: [TRENDY_IMAGES.sweatshirts], image_thumbs: [TRENDY_IMAGES.sweatshirts] },
        { code: 'MW-P0005', images: [TRENDY_IMAGES.pants], image_thumbs: [TRENDY_IMAGES.pants] },
        { code: 'MW-P0006', images: [TRENDY_IMAGES.pants], image_thumbs: [TRENDY_IMAGES.pants] },
        { code: 'MW-P0007', images: [TRENDY_IMAGES.tshirts], image_thumbs: [TRENDY_IMAGES.tshirts] },
        { code: 'MW-P0008', images: [TRENDY_IMAGES.jacketsShirts], image_thumbs: [TRENDY_IMAGES.jacketsShirts] },
        { code: 'MW-P0009', images: [TRENDY_IMAGES.jacketsShirts], image_thumbs: [TRENDY_IMAGES.jacketsShirts] },
        { code: 'MW-P0010', images: [TRENDY_IMAGES.jacketsShirts], image_thumbs: [TRENDY_IMAGES.jacketsShirts] },
        { code: 'MW-P0011', images: [TRENDY_IMAGES.shoesAccessories], image_thumbs: [TRENDY_IMAGES.shoesAccessories] },
        { code: 'MW-P0012', images: [TRENDY_IMAGES.shoesAccessories], image_thumbs: [TRENDY_IMAGES.shoesAccessories] },
        { code: 'MW-P0013', images: [TRENDY_IMAGES.shoesAccessories], image_thumbs: [TRENDY_IMAGES.shoesAccessories] },
        { code: 'MW-P0014', images: [TRENDY_IMAGES.shoesAccessories], image_thumbs: [TRENDY_IMAGES.shoesAccessories] },
      ];
      const res = await callRpc<{ categories_updated: number; products_updated: number }>(
        'admin_apply_demo_images',
        {
          p_token: session.token,
          p_category_images: catImages,
          p_product_images: prodImages,
        },
      );
      invalidateCatalogCache();
      onCatalogChanged();
      onToast(
        'success',
        `تم حفظ الصور الترند في قاعدة البيانات (${res.categories_updated} قسم، ${res.products_updated} منتج).`,
      );
      await loadData();
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setApplyingDemo(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setExcelBusy('template');
    try {
      await downloadCatalogTemplate();
      onToast('success', 'تم تنزيل قالب شيت الإكسيل (يشمل ورقة التعليمات ومثال جاهز).');
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setExcelBusy(null);
    }
  };

  const handleExportExcel = async () => {
    setExcelBusy('export');
    try {
      const rows = await callRpc<CatalogExcelPayloadRow[]>('admin_export_catalog_rows', {
        p_token: session.token,
      });
      await exportCatalogBackup(Array.isArray(rows) ? rows : []);
      onToast('success', `تم تصدير شيت الإكسيل بنجاح (${Array.isArray(rows) ? rows.length : 0} صف).`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setExcelBusy(null);
    }
  };

  const handlePickExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExcelBusy('parse');
    try {
      const parsed = await parseCatalogExcelFile(file);
      setExcelPreview({ fileName: file.name, parsed });
    } catch (err) {
      onToast('error', `تعذر قراءة ملف الإكسيل: ${extractErrorMessage(err)}`);
    } finally {
      setExcelBusy(null);
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!excelPreview || excelPreview.parsed.errors.length > 0 || excelPreview.parsed.rows.length === 0) return;
    setExcelBusy('import');
    try {
      const res = await callRpc<{
        ok: boolean;
        rows_processed?: number;
        created_products?: number;
        updated_products?: number;
        created_categories?: number;
        errors?: { row: number; error: string }[];
      }>('admin_import_catalog_rows', {
        p_token: session.token,
        p_rows: excelPreview.parsed.rows,
      });

      if (!res?.ok) {
        setExcelPreview({
          fileName: excelPreview.fileName,
          parsed: {
            rows: excelPreview.parsed.rows,
            errors: res?.errors ?? [{ row: 0, error: 'تعذر استيراد الملف.' }],
          },
        });
        onToast('error', 'يوجد أخطاء في صفوف الملف. راجع القائمة قبل الاستيراد.');
        return;
      }

      invalidateCatalogCache();
      onCatalogChanged();
      setExcelPreview(null);
      onToast(
        'success',
        `تم الاستيراد بنجاح: ${res.created_products ?? 0} منتج جديد، ${res.updated_products ?? 0} تم تحديثه، ${res.created_categories ?? 0} قسم جديد.`,
      );
      await loadData();
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setExcelBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>إضافة منتج</span>
          </button>
          <button
            type="button"
            onClick={onGoCategories}
            className="inline-flex items-center gap-2 rounded-xl bg-[#14162B] px-4 py-2.5 text-sm font-bold text-white hover:opacity-95 cursor-pointer"
          >
            <FolderTree className="h-4 w-4" />
            <span>إضافة وإدارة الأقسام</span>
          </button>
        </div>

        <button
          type="button"
          disabled={applyingDemo}
          onClick={handleApplyTrendyImagesToDb}
          className="inline-flex items-center gap-2 rounded-xl border border-black/12 bg-white px-4 py-2.5 text-xs font-bold text-[#14162B] hover:bg-black/5 disabled:opacity-60 cursor-pointer"
        >
          {applyingDemo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-[#FFC83D]" />}
          <span>تطبيق الصور الترند في القاعدة</span>
        </button>
      </div>

      {/* Excel Import / Export / Template Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-[#14162B]">شيت الإكسيل (إضافة وتعديل وتنزيل المنتجات)</div>
            <div className="text-xs text-[#4A4F66]">
              نزّل القالب لمعرفة طريقة الكتابة، أو ارفع شيت الإكسيل لإضافة/تحديث المنتجات دفعة واحدة، أو نزّل نسخة احتياطية كاملة.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={excelBusy !== null}
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 cursor-pointer"
          >
            {excelBusy === 'template' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>تحميل قالب الإكسيل</span>
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer">
            {excelBusy === 'parse' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            <span>رفع شيت إكسيل</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={excelBusy !== null}
              onChange={handlePickExcelFile}
            />
          </label>

          <button
            type="button"
            disabled={excelBusy !== null}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14162B] px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {excelBusy === 'export' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>تصدير المنتجات Excel</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-black/8 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6178]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج أو الكود..."
            className="w-full rounded-xl border border-black/12 bg-[#FAF8F5] py-2.5 pl-4 pr-10 text-sm outline-none focus:border-[#14162B]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-black/12 bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#14162B]"
        >
          <option value="">كل الأقسام</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-black/8 bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-black/8 bg-white p-10 text-center text-sm text-[#5C6178]">
          لا توجد منتجات مطابقة.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-black/8 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-black/8 bg-[#FAF8F5] text-right text-xs font-bold text-[#5C6178]">
                <th className="px-4 py-3">المنتج</th>
                <th className="px-3 py-3">القسم</th>
                <th className="px-3 py-3">السعر</th>
                <th className="px-3 py-3">التكلفة</th>
                <th className="px-3 py-3">المخزون</th>
                <th className="px-3 py-3">الحالة</th>
                <th className="px-4 py-3 w-28">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6">
              {products.map((p) => {
                const visual = getProductVisual(p.code, p.category_name, p.primary_thumb_url || p.primary_image_url);
                return (
                  <tr key={p.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#EFECE7]">
                          <img
                            src={visual.src}
                            alt={p.name}
                            style={{
                              objectPosition: visual.objectPosition,
                              transform: visual.scale ? `scale(${visual.scale})` : undefined,
                            }}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-extrabold text-[#14162B]">{p.name}</div>
                          <div dir="ltr" className="font-mono text-xs text-[#5C6178]">{p.code}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-[#4A4F66]">
                      {p.category_name || 'بدون قسم'}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <div className="font-extrabold text-emerald-700">{formatEGP(p.price_after)}</div>
                      {p.price_before && (
                        <div className="text-[11px] font-semibold text-black line-through">{formatEGP(p.price_before)}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold text-[#5C6178] tabular-nums">
                      {formatEGP(p.cost_price)}
                    </td>
                    <td className="px-3 py-3 font-bold tabular-nums">{p.total_stock}</td>
                    <td className="px-3 py-3 text-xs font-bold">
                      {p.is_visible ? 'ظاهر' : 'مخفي'}
                      {p.is_trending ? ' · ترند' : ''}
                      {p.is_new ? ' · جديد' : ''}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(p.id)}
                          aria-label={`تعديل ${p.name}`}
                          className="rounded-lg border border-black/12 p-1.5 text-[#14162B] hover:bg-black/5 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label={`حذف ${p.name}`}
                          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && !saving && setModalOpen(false)}
        >
          <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 text-[#14162B] shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="إغلاق"
              className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-4 text-lg font-extrabold">
              {form.id ? 'تعديل المنتج' : 'إضافة منتج جديد'}
            </h3>

            {loadingForm ? (
              <div className="flex min-h-[260px] items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold">اسم المنتج *</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">القسم</label>
                    <select
                      value={form.category_id}
                      onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
                    >
                      <option value="">بدون قسم</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">كود المنتج (اختياري — يُولّد تلقائياً)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      placeholder="MW-P0015"
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">السعر بعد الخصم *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={form.price_after}
                      onChange={(e) => setForm({ ...form, price_after: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">السعر قبل الخصم (مشطوب)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.price_before}
                      onChange={(e) => setForm({ ...form, price_before: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">التكلفة (سرية — للتقارير)</label>
                    <input
                      type="number"
                      min={0}
                      value={form.cost_price}
                      onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold">الوصف (كل سطر يظهر كنقطة مستقلة)</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
                  />
                </div>

                {/* Flags */}
                <div className="flex flex-wrap gap-4 rounded-xl bg-[#FAF8F5] px-4 py-3 text-sm font-semibold">
                  {(
                    [
                      ['is_visible', 'ظاهر'],
                      ['is_trending', 'ترند دلوقتي'],
                      ['is_new', 'وصل حديثاً'],
                      ['is_recommended', 'مرشح ليك'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={form[key]}
                        onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                        className="h-4 w-4 accent-[#14162B]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                {/* 4 Images */}
                <div className="space-y-2">
                  <div className="text-xs font-bold">صور المنتج (حتى 4 صور — رفع إلى ImgBB أو رابط)</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <div key={idx} className="flex items-center gap-2 rounded-xl border border-black/10 bg-[#FAF8F5] p-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={form.images[idx]}
                          onChange={(e) => {
                            const images: [string, string, string, string] = [...form.images];
                            images[idx] = e.target.value;
                            setForm({ ...form, images });
                          }}
                          placeholder={`رابط صورة ${idx + 1}`}
                          className="flex-1 bg-transparent px-2 text-xs outline-none"
                        />
                        <label className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#14162B] px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                          {uploadingIdx === idx ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>رفع</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(idx, e)}
                            className="hidden"
                            disabled={uploadingIdx !== null}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {TRENDY_PRESET_LIST.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          const images: [string, string, string, string] = [...form.images];
                          const thumbs: [string, string, string, string] = [...form.thumbs];
                          const slot = images.findIndex((x) => !x.trim());
                          const target = slot === -1 ? 0 : slot;
                          images[target] = preset.url;
                          thumbs[target] = preset.url;
                          setForm({ ...form, images, thumbs });
                        }}
                        className="rounded-lg border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Variants */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">المقاسات والألوان والمخزون</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          variants: [
                            ...form.variants,
                            { size: '', color: '', color_hex: '#14162B', stock: 5, is_active: true },
                          ],
                        })
                      }
                      className="rounded-lg bg-[#14162B] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                    >
                      + إضافة مقاس/لون
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.variants.map((v, i) => (
                      <div key={i} className="grid grid-cols-12 items-center gap-2">
                        <input
                          type="text"
                          value={v.size}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[i] = { ...v, size: e.target.value };
                            setForm({ ...form, variants: next });
                          }}
                          placeholder="المقاس"
                          className="col-span-3 rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={v.color}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[i] = { ...v, color: e.target.value };
                            setForm({ ...form, variants: next });
                          }}
                          placeholder="اللون"
                          className="col-span-3 rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="color"
                          value={v.color_hex || '#14162B'}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[i] = { ...v, color_hex: e.target.value };
                            setForm({ ...form, variants: next });
                          }}
                          className="col-span-2 h-8 w-full cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[i] = { ...v, stock: Math.max(0, Number(e.target.value || 0)) };
                            setForm({ ...form, variants: next });
                          }}
                          placeholder="الكمية"
                          className="col-span-3 rounded-lg border border-black/15 bg-[#FAF8F5] px-2.5 py-1.5 text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              variants: form.variants.filter((_, idx) => idx !== i),
                            })
                          }
                          aria-label="حذف"
                          className="col-span-1 flex justify-center text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-black/15 px-4 py-2.5 text-sm font-bold text-[#5C6178] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    <span>حفظ المنتج</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Excel Import Preview Modal */}
      {excelPreview && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && excelBusy !== 'import' && setExcelPreview(null)}
        >
          <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white text-[#14162B] shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
              <div>
                <h3 className="text-lg font-extrabold">معاينة ملف الإكسيل</h3>
                <p className="text-xs text-[#5C6178]" dir="ltr">{excelPreview.fileName}</p>
              </div>
              <button
                type="button"
                disabled={excelBusy === 'import'}
                onClick={() => setExcelPreview(null)}
                aria-label="إغلاق"
                className="rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {excelPreview.parsed.errors.length > 0 ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-red-800">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>توجد {excelPreview.parsed.errors.length} ملاحظة/خطأ في الملف. يرجى تصحيحها قبل الاستيراد:</span>
                  </div>
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-red-700 pr-2">
                    {excelPreview.parsed.errors.map((err, i) => (
                      <li key={i}>
                        {err.row > 0 ? `صف ${err.row}: ` : ''}
                        {err.error}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>
                    الملف سليم وجاهز للاستيراد ({excelPreview.parsed.rows.length} صف منتجات/مقاسات).
                  </span>
                </div>
              )}

              {excelPreview.parsed.rows.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-black/10">
                  <table className="w-full min-w-[540px] text-xs">
                    <thead>
                      <tr className="bg-[#FAF8F5] text-right text-[#5C6178]">
                        <th className="px-3 py-2">الكود</th>
                        <th className="px-3 py-2">المنتج</th>
                        <th className="px-3 py-2">القسم</th>
                        <th className="px-3 py-2">المقاس / اللون</th>
                        <th className="px-3 py-2">السعر</th>
                        <th className="px-3 py-2">المخزون</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/6">
                      {excelPreview.parsed.rows.slice(0, 15).map((r, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-mono" dir="ltr">{r.code || 'تلقائي'}</td>
                          <td className="px-3 py-2 font-bold">{r.name}</td>
                          <td className="px-3 py-2">{r.category || '-'}</td>
                          <td className="px-3 py-2">{r.size} / {r.color}</td>
                          <td className="px-3 py-2 tabular-nums">{formatEGP(r.price_after)}</td>
                          <td className="px-3 py-2 tabular-nums">{r.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {excelPreview.parsed.rows.length > 15 && (
                    <div className="bg-[#FAF8F5] px-3 py-2 text-center text-[11px] font-semibold text-[#5C6178]">
                      + {excelPreview.parsed.rows.length - 15} صفوف إضافية
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-black/8 px-5 py-4">
              <button
                type="button"
                disabled={excelBusy === 'import'}
                onClick={() => setExcelPreview(null)}
                className="rounded-xl border border-black/15 px-4 py-2.5 text-sm font-bold text-[#5C6178] cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={
                  excelBusy === 'import' ||
                  excelPreview.parsed.errors.length > 0 ||
                  excelPreview.parsed.rows.length === 0
                }
                onClick={handleConfirmExcelImport}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {excelBusy === 'import' && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>تأكيد واستيراد في قاعدة البيانات</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
