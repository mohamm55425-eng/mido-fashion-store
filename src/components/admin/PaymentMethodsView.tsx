import React, { useEffect, useState } from 'react';
import { Banknote, CreditCard, Loader2, Save, Smartphone } from 'lucide-react';
import type { AdminSession, PaymentMethod } from '../../types/store';
import { callRpc } from '../../lib/supabase';
import { extractErrorMessage } from '../../lib/format';
import { invalidateCatalogCache } from '../../lib/catalogCache';

interface PaymentMethodsViewProps {
  session: AdminSession;
  onCatalogChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onSessionExpired: () => void;
}

const METHOD_META: Record<
  string,
  { label: string; hint: string; placeholder: string; icon: React.ComponentType<{ className?: string }> }
> = {
  cod: {
    label: 'الدفع عند الاستلام',
    hint: 'يدفع العميل نقداً لمندوب الشحن عند استلام الأوردر.',
    placeholder: 'لا يلزم رقم حساب (اختياري)',
    icon: Banknote,
  },
  vodafone_cash: {
    label: 'فودافون كاش',
    hint: 'أضف رقم المحفظة التي سيحوّل عليها العميل والتعليمات التي ستظهر له في صفحة إتمام الطلب والفاتورة.',
    placeholder: 'مثال: 010XXXXXXXX',
    icon: Smartphone,
  },
  instapay: {
    label: 'إنستا باي (InstaPay)',
    hint: 'أضف عنوان إنستا باي أو رقم الموبايل المرتبط بالحساب والتعليمات التي ستظهر للعميل.',
    placeholder: 'مثال: name@instapay أو 010XXXXXXXX',
    icon: CreditCard,
  },
};

export const PaymentMethodsView: React.FC<PaymentMethodsViewProps> = ({
  session,
  onCatalogChanged,
  onToast,
  onSessionExpired,
}) => {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadMethods = async () => {
    setLoading(true);
    try {
      const res = await callRpc<PaymentMethod[]>('admin_list_payment_methods', {
        p_token: session.token,
      });
      setMethods(Array.isArray(res) ? res : []);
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
    loadMethods();
  }, [session.token]);

  const updateField = (id: string, patch: Partial<PaymentMethod>) => {
    setMethods((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleSave = async (pm: PaymentMethod) => {
    if (!pm.name.trim()) {
      onToast('error', 'اسم طريقة الدفع مطلوب.');
      return;
    }
    setSavingId(pm.id);
    try {
      const saved = await callRpc<PaymentMethod>('admin_save_payment_method', {
        p_token: session.token,
        p_payload: {
          id: pm.id,
          name: pm.name.trim(),
          account_number: (pm.account_number ?? '').trim(),
          instructions: (pm.instructions ?? '').trim(),
          is_active: pm.is_active !== false,
          sort_order: Number(pm.sort_order ?? 10),
        },
      });
      setMethods((prev) => prev.map((m) => (m.id === pm.id ? saved : m)));
      invalidateCatalogCache();
      onCatalogChanged();
      onToast('success', `تم حفظ إعدادات "${saved.name}" وربطها بالسلة وإتمام الطلب.`);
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

  if (loading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-black/8 bg-white">
        <Loader2 className="h-7 w-7 animate-spin text-[#14162B]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-black/8 bg-white p-5">
        <h2 className="text-lg font-extrabold text-[#14162B]">بوابات وطرق الدفع</h2>
        <p className="mt-1 text-sm text-[#5C6178]">
          يمكنك تعديل اسم كل طريقة دفع، رقم المحفظة أو الحساب، والتعليمات التي تظهر للعميل عند إتمام الطلب وفي فاتورة الواتساب، مع إمكانية التفعيل أو الإيقاف في أي وقت.
        </p>
      </div>

      {methods.length === 0 ? (
        <div className="rounded-2xl border border-black/8 bg-white p-8 text-center text-sm text-[#5C6178]">
          لا توجد طرق دفع مسجلة في قاعدة البيانات.
        </div>
      ) : (
        <div className="grid gap-4">
          {methods.map((pm) => {
            const meta = METHOD_META[pm.code] ?? {
              label: pm.name,
              hint: 'عدّل بيانات وتعليمات طريقة الدفع الظاهرة للعميل.',
              placeholder: 'رقم الحساب أو المحفظة',
              icon: CreditCard,
            };
            const Icon = meta.icon;
            const isActive = pm.is_active !== false;
            return (
              <div
                key={pm.id}
                className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        isActive ? 'bg-[#14162B] text-white' : 'bg-[#F4F2EE] text-[#8A8FA3]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#14162B]">{pm.name || meta.label}</h3>
                        <span dir="ltr" className="font-mono text-[11px] text-[#5C6178]">
                          ({pm.code})
                        </span>
                      </div>
                      <p className="text-xs text-[#5C6178]">{meta.hint}</p>
                    </div>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-black/12 bg-[#FAF8F5] px-3.5 py-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => updateField(pm.id, { is_active: e.target.checked })}
                      className="h-4 w-4 accent-[#FF5A4E]"
                    />
                    <span>{isActive ? 'مفعّلة للعملاء' : 'موقوفة'}</span>
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#14162B]">
                      الاسم الظاهر للعميل
                    </label>
                    <input
                      type="text"
                      value={pm.name}
                      onChange={(e) => updateField(pm.id, { name: e.target.value })}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#14162B]">
                      رقم المحفظة / الحساب / إنستا باي
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pm.account_number ?? ''}
                      onChange={(e) => updateField(pm.id, { account_number: e.target.value })}
                      placeholder={meta.placeholder}
                      className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm text-right font-mono outline-none focus:border-[#14162B] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-bold text-[#14162B]">
                    التعليمات الظاهرة للعميل عند إتمام الطلب وفي فاتورة الواتساب
                  </label>
                  <textarea
                    rows={3}
                    value={pm.instructions ?? ''}
                    onChange={(e) => updateField(pm.id, { instructions: e.target.value })}
                    placeholder="مثال: برجاء تحويل المبلغ وإرسال صورة التحويل على واتساب مع رقم الطلب."
                    className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-[#5C6178]">الترتيب:</label>
                    <input
                      type="number"
                      min={0}
                      value={pm.sort_order ?? 10}
                      onChange={(e) => updateField(pm.id, { sort_order: Number(e.target.value || 0) })}
                      className="w-20 rounded-xl border border-black/15 bg-[#FAF8F5] px-3 py-1.5 text-sm tabular-nums outline-none focus:border-[#14162B] focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={savingId === pm.id}
                    onClick={() => handleSave(pm)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A4E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    {savingId === pm.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    <span>حفظ {pm.name}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
