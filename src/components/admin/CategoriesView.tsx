import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Save, Loader2, X, Upload, Image as ImageIcon } from 'lucide-react';
import type { AdminSession, Category } from '../../types/store';
import { callRpc } from '../../lib/supabase';
import { extractErrorMessage } from '../../lib/format';
import { invalidateCatalogCache } from '../../lib/catalogCache';
import { uploadImageViaFunction } from '../../lib/imageCompress';
import { getCategoryVisual, TRENDY_PRESET_LIST } from '../../lib/trendyAssets';

interface CategoriesViewProps {
  session: AdminSession;
  onCatalogChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

const EMPTY_FORM = {
  id: '',
  name: '',
  slug: '',
  image_url: '',
  thumb_url: '',
  sort_order: 0,
  is_active: true,
};

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  session,
  onCatalogChanged,
  onToast,
  onSessionExpired,
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => {
    setLoading(true);
    try {
      const list = await callRpc<Category[]>('admin_list_categories', { p_token: session.token });
      setCategories(Array.isArray(list) ? list : []);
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
    load();
  }, [session.token]);

  const openNew = () => {
    setForm({ ...EMPTY_FORM, sort_order: categories.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setForm({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      image_url: cat.image_url || '',
      thumb_url: cat.thumb_url || '',
      sort_order: cat.sort_order ?? 0,
      is_active: cat.is_active !== false,
    });
    setModalOpen(true);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImageViaFunction(file, session.token);
      setForm((prev) => ({ ...prev, image_url: res.url, thumb_url: res.thumb_url }));
      onToast('success', 'تم رفع صورة القسم بنجاح.');
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      onToast('error', 'اسم القسم مطلوب.');
      return;
    }
    setSaving(true);
    try {
      await callRpc('admin_save_category', {
        p_token: session.token,
        p_payload: {
          id: form.id || undefined,
          name: form.name.trim(),
          slug: form.slug.trim() || undefined,
          image_url: form.image_url.trim(),
          thumb_url: form.thumb_url.trim() || form.image_url.trim(),
          sort_order: Number(form.sort_order || 0),
          is_active: form.is_active,
        },
      });
      invalidateCatalogCache();
      onCatalogChanged();
      setModalOpen(false);
      onToast('success', form.id ? 'تم تحديث القسم بنجاح.' : 'تمت إضافة القسم بنجاح.');
      await load();
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    const ok = window.confirm(
      `هل تريد حذف قسم "${cat.name}"؟ لن يتم حذف أي منتجات بداخله (ستبقى بدون قسم).`,
    );
    if (!ok) return;
    try {
      await callRpc('admin_delete_category', {
        p_token: session.token,
        p_category_id: cat.id,
      });
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', `تم حذف قسم "${cat.name}".`);
      await load();
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#14162B]">إدارة الأقسام</h2>
          <p className="text-xs text-[#5C6178]">
            أضف أقساماً جديدة (مثل: تيشيرتات، هوديز، بنطلونات) وعدّل صورها وترتيبها. حذف أي قسم لا يحذف منتجاته.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>إضافة قسم جديد</span>
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-black/8 bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-black/8 bg-white p-10 text-center text-sm text-[#5C6178]">
          لا توجد أقسام بعد. اضغط «إضافة قسم جديد» للبدء.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => {
            const visual = getCategoryVisual(cat.slug, cat.thumb_url || cat.image_url);
            return (
              <div
                key={cat.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-black/8 bg-white"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-[#EFECE7]">
                  <img
                    src={visual.src}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    style={{
                      objectPosition: visual.objectPosition,
                      transform: visual.scale ? `scale(${visual.scale})` : undefined,
                    }}
                    className="h-full w-full object-cover"
                  />
                  {cat.is_active === false && (
                    <span className="absolute right-2.5 top-2.5 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-bold text-white">
                      مخفي
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-[#14162B]">{cat.name}</h3>
                    <p className="text-xs font-semibold text-[#5C6178] tabular-nums">
                      {cat.product_count} منتج · ترتيب {cat.sort_order}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label={`تعديل ${cat.name}`}
                      className="rounded-xl border border-black/12 p-2 text-[#14162B] hover:bg-black/5 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      aria-label={`حذف ${cat.name}`}
                      className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && !saving && setModalOpen(false)}
        >
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 text-[#14162B] shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="إغلاق"
              className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-4 text-lg font-extrabold">
              {form.id ? 'تعديل القسم' : 'إضافة قسم جديد'}
            </h3>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">اسم القسم *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="مثال: هوديز شتوي"
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">ترتيب العرض</label>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value || 0) })}
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">صورة القسم (رابط أو رفع)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value, thumb_url: e.target.value })}
                    placeholder="https://... أو /src/assets/images/..."
                    className="flex-1 rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2 text-xs"
                  />
                  <label className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#14162B] px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    <span>رفع</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadFile}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#5C6178]">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>أو اختر من صور الاستوديو الجاهزة (تعمل على GitHub وVercel):</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TRENDY_PRESET_LIST.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, image_url: preset.url, thumb_url: preset.url })
                      }
                      className={`overflow-hidden rounded-xl border-2 text-right cursor-pointer ${
                        form.image_url === preset.url ? 'border-[#FF5A4E]' : 'border-transparent'
                      }`}
                    >
                      <img src={preset.url} alt={preset.label} className="h-14 w-full object-cover" />
                      <div className="truncate bg-[#FAF8F5] px-1.5 py-1 text-[10px] font-bold">
                        {preset.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="h-4 w-4 accent-[#14162B]"
                />
                <span>القسم ظاهر في المتجر</span>
              </label>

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
                  <span>حفظ القسم</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
