import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Save, Search, Trash2, Truck } from 'lucide-react';
import type { AdminSession, Governorate, StoreSettings } from '../../types/store';
import { callRpc } from '../../lib/supabase';
import { extractErrorMessage, formatEGP } from '../../lib/format';
import { invalidateCatalogCache } from '../../lib/catalogCache';

interface ShippingViewProps {
  session: AdminSession;
  storeSettings: StoreSettings;
  onSettingsUpdated: (settings: StoreSettings) => void;
  onCatalogChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

export const ShippingView: React.FC<ShippingViewProps> = ({
  session,
  storeSettings,
  onSettingsUpdated,
  onCatalogChanged,
  onToast,
  onSessionExpired,
}) => {
  const [govs, setGovs] = useState<Governorate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Global shipping settings
  const [shippingEnabled, setShippingEnabled] = useState(storeSettings.shipping_enabled !== false);
  const [freeThreshold, setFreeThreshold] = useState(
    storeSettings.free_shipping_threshold !== null && storeSettings.free_shipping_threshold !== undefined
      ? String(storeSettings.free_shipping_threshold)
      : '',
  );
  const [savingGlobal, setSavingGlobal] = useState(false);

  // Add new governorate / area form
  const [newName, setNewName] = useState('');
  const [newFee, setNewFee] = useState('60');
  const [newSortOrder, setNewSortOrder] = useState('30');
  const [adding, setAdding] = useState(false);

  const loadGovs = async () => {
    setLoading(true);
    try {
      const res = await callRpc<Governorate[]>('admin_list_governorates', {
        p_token: session.token,
      });
      setGovs(Array.isArray(res) ? res : []);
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
    loadGovs();
  }, [session.token]);

  useEffect(() => {
    setShippingEnabled(storeSettings.shipping_enabled !== false);
    setFreeThreshold(
      storeSettings.free_shipping_threshold !== null && storeSettings.free_shipping_threshold !== undefined
        ? String(storeSettings.free_shipping_threshold)
        : '',
    );
  }, [storeSettings.shipping_enabled, storeSettings.free_shipping_threshold]);

  const filteredGovs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return govs;
    return govs.filter((g) => g.name.toLowerCase().includes(q));
  }, [govs, search]);

  const updateRow = (id: string, patch: Partial<Governorate>) => {
    setGovs((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = freeThreshold.trim();
    const thresholdValue = trimmed === '' ? null : Math.max(0, Number(trimmed));
    if (thresholdValue !== null && !Number.isFinite(thresholdValue)) {
      onToast('error', 'حد الشحن المجاني يجب أن يكون رقماً صحيحاً.');
      return;
    }

    setSavingGlobal(true);
    try {
      const updated = await callRpc<StoreSettings>('admin_update_settings', {
        p_token: session.token,
        p_payload: {
          shipping_enabled: shippingEnabled,
          free_shipping_threshold: thresholdValue,
        },
      });
      invalidateCatalogCache();
      onSettingsUpdated({ ...storeSettings, ...updated });
      onToast('success', 'تم حفظ إعدادات الشحن العامة.');
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleAddGov = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onToast('error', 'اكتب اسم المحافظة أو المنطقة.');
      return;
    }
    const fee = Math.max(0, Number(newFee || 0));
    if (!Number.isFinite(fee)) {
      onToast('error', 'سعر الشحن غير صالح.');
      return;
    }

    setAdding(true);
    try {
      const saved = await callRpc<Governorate>('admin_save_governorate', {
        p_token: session.token,
        p_payload: {
          name: newName.trim(),
          shipping_fee: fee,
          is_active: true,
          sort_order: Number(newSortOrder || 30),
        },
      });
      setGovs((prev) => [...prev, saved].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name, 'ar')));
      setNewName('');
      setNewFee('60');
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', `تمت إضافة "${saved.name}" بسعر شحن ${formatEGP(saved.shipping_fee)}.`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setAdding(false);
    }
  };

  const handleSaveGov = async (g: Governorate) => {
    if (!g.name.trim()) {
      onToast('error', 'اسم المحافظة أو المنطقة مطلوب.');
      return;
    }
    const fee = Math.max(0, Number(g.shipping_fee ?? 0));
    if (!Number.isFinite(fee)) {
      onToast('error', 'سعر الشحن غير صالح.');
      return;
    }
    setSavingId(g.id);
    try {
      const saved = await callRpc<Governorate>('admin_save_governorate', {
        p_token: session.token,
        p_payload: {
          id: g.id,
          name: g.name.trim(),
          shipping_fee: fee,
          is_active: g.is_active !== false,
          sort_order: Number(g.sort_order ?? 50),
        },
      });
      setGovs((prev) => prev.map((item) => (item.id === g.id ? saved : item)));
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', `تم حفظ سعر شحن "${saved.name}" (${formatEGP(saved.shipping_fee)}).`);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg.includes('انتهت صلاحية الجلسة') || msg.includes('غير مصرح')) {
        onSessionExpired();
        return;
      }
      onToast('error', msg);
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteGov = async (g: Governorate) => {
    if (!window.confirm(`هل تريد حذف "${g.name}" من قائمة الشحن؟`)) return;
    setDeletingId(g.id);
    try {
      await callRpc('admin_delete_governorate', {
        p_token: session.token,
        p_id: g.id,
      });
      setGovs((prev) => prev.filter((item) => item.id !== g.id));
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', `تم حذف "${g.name}".`);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Global Shipping Controls */}
      <form
        onSubmit={handleSaveGlobal}
        className="rounded-2xl border border-black/8 bg-white p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#FF5A4E]" />
          <h2 className="text-lg font-extrabold text-[#14162B]">إعدادات الشحن العامة</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-black/12 bg-[#FAF8F5] px-4 py-3 text-sm font-bold">
            <input
              type="checkbox"
              checked={shippingEnabled}
              onChange={(e) => setShippingEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#FF5A4E]"
            />
            <span>{shippingEnabled ? 'احتساب رسوم الشحن مفعل' : 'الشحن مجاني لكل الطلبات'}</span>
          </label>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#14162B]">
              شحن مجاني للطلبات فوق (ج.م) — اتركه فارغاً للإلغاء
            </label>
            <input
              type="number"
              min={0}
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(e.target.value)}
              placeholder="مثال: 1500"
              className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm tabular-nums outline-none focus:border-[#14162B] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingGlobal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14162B] px-5 py-3 text-sm font-bold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {savingGlobal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>حفظ الإعداد العام</span>
          </button>
        </div>
      </form>

      {/* Add Governorate / Area */}
      <form
        onSubmit={handleAddGov}
        className="rounded-2xl border border-black/8 bg-white p-5 space-y-4"
      >
        <h3 className="text-base font-extrabold text-[#14162B]">إضافة محافظة أو منطقة جديدة</h3>
        <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-[#5C6178]">اسم المحافظة أو المنطقة</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="مثال: الشيخ زايد / التجمع الخامس / مطروح..."
              className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#5C6178]">سعر الشحن (ج.م)</label>
            <input
              type="number"
              min={0}
              step="1"
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm tabular-nums outline-none focus:border-[#14162B] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-2.5 text-sm font-bold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>إضافة</span>
          </button>
        </div>
        <div className="hidden">
          <input value={newSortOrder} onChange={(e) => setNewSortOrder(e.target.value)} />
        </div>
      </form>

      {/* Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6178]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن محافظة أو منطقة..."
            className="w-full rounded-xl border border-black/12 bg-white py-2.5 pl-4 pr-10 text-sm outline-none focus:border-[#14162B]"
          />
        </div>
        <span className="text-xs font-bold text-[#5C6178] tabular-nums">
          الإجمالي: {govs.length} محافظة / منطقة
        </span>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-black/8 bg-white">
          <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
        </div>
      ) : filteredGovs.length === 0 ? (
        <div className="rounded-2xl border border-black/8 bg-white p-8 text-center text-sm text-[#5C6178]">
          لا توجد نتائج مطابقة.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-black/8 bg-white">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-black/8 bg-[#FAF8F5] text-right text-xs font-bold text-[#5C6178]">
                <th className="px-4 py-3">المحافظة / المنطقة</th>
                <th className="px-3 py-3 w-36">سعر الشحن (ج.م)</th>
                <th className="px-3 py-3 w-24">الترتيب</th>
                <th className="px-3 py-3 w-28">الحالة</th>
                <th className="px-4 py-3 w-36">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6">
              {filteredGovs.map((g) => (
                <tr key={g.id} className="hover:bg-[#FAF8F5]/70">
                  <td className="px-4 py-2.5">
                    <input
                      type="text"
                      value={g.name}
                      onChange={(e) => updateRow(g.id, { name: e.target.value })}
                      className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-sm font-bold text-[#14162B] outline-none focus:border-[#14162B]"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={g.shipping_fee}
                      onChange={(e) =>
                        updateRow(g.id, { shipping_fee: Number(e.target.value || 0) })
                      }
                      className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-sm font-extrabold tabular-nums text-[#14162B] outline-none focus:border-[#14162B]"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={0}
                      value={g.sort_order ?? 50}
                      onChange={(e) =>
                        updateRow(g.id, { sort_order: Number(e.target.value || 0) })
                      }
                      className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-[#14162B]"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={g.is_active !== false}
                        onChange={(e) => updateRow(g.id, { is_active: e.target.checked })}
                        className="h-4 w-4 accent-[#FF5A4E]"
                      />
                      <span>{g.is_active !== false ? 'مفعلة' : 'موقوفة'}</span>
                    </label>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingId === g.id}
                        onClick={() => handleSaveGov(g)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#14162B] px-3 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        {savingId === g.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>حفظ</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === g.id}
                        onClick={() => handleDeleteGov(g)}
                        aria-label={`حذف ${g.name}`}
                        className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        {deletingId === g.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
