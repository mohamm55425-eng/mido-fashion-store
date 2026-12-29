import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  CartItem,
  CreatedOrderResult,
  Governorate,
  PaymentMethod,
  StoreSettings,
} from '../types/store';
import { callRpc } from '../lib/supabase';
import {
  buildWhatsAppUrl,
  extractErrorMessage,
  formatEGP,
  isValidEgyptianPhone,
} from '../lib/format';
import { getProductVisual } from '../lib/trendyAssets';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  governorates: Governorate[];
  paymentMethods: PaymentMethod[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (variantId: string, qty: number) => void;
  onRemoveItem: (variantId: string) => void;
  onOrderCreated: (order: CreatedOrderResult) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mw-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function buildInvoiceWhatsAppText(order: CreatedOrderResult, storeName: string): string {
  const lines: string[] = [];
  lines.push(`🧾 فاتورة طلب جديد - ${storeName}`);
  lines.push(`رقم الطلب: ${order.order_number}`);
  lines.push(`----------------------`);
  lines.push(`👤 الاسم: ${order.customer_name}`);
  lines.push(`📱 الموبايل: ${order.customer_phone}`);
  lines.push(`📍 المحافظة: ${order.governorate_name}`);
  lines.push(`🏠 العنوان: ${order.address}`);
  if (order.notes?.trim()) {
    lines.push(`📝 ملاحظات: ${order.notes.trim()}`);
  }
  lines.push(`----------------------`);
  lines.push(`🛍️ المنتجات:`);
  order.items.forEach((item, idx) => {
    lines.push(
      `${idx + 1}) ${item.product_name} (${item.size} / ${item.color}) × ${item.quantity} = ${formatEGP(item.line_total)}`,
    );
  });
  lines.push(`----------------------`);
  lines.push(`المجموع الفرعي: ${formatEGP(order.subtotal)}`);
  if (order.discount_amount > 0) {
    lines.push(
      `الخصم${order.discount_code ? ` (${order.discount_code})` : ''}: -${formatEGP(order.discount_amount)}`,
    );
  }
  lines.push(`الشحن: ${order.shipping_fee > 0 ? formatEGP(order.shipping_fee) : 'مجاني'}`);
  lines.push(`💰 الإجمالي المطلوب: ${formatEGP(order.total)}`);
  lines.push(`----------------------`);
  lines.push(`💳 طريقة الدفع: ${order.payment_method_name}`);
  if (order.payment_instructions?.trim()) {
    lines.push(`📌 بيانات/تعليمات الدفع: ${order.payment_instructions.trim()}`);
  }
  return lines.join('\n');
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  governorates,
  paymentMethods,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
  onToast,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [governorateId, setGovernorateId] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentCode, setPaymentCode] = useState('');

  // Discount code
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    percent: number;
    amount: number;
    message: string;
  } | null>(null);
  const [checkingDiscount, setCheckingDiscount] = useState(false);

  // Order submission
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<CreatedOrderResult | null>(null);

  const activeGovernorates = useMemo(
    () => governorates.filter((g) => g.is_active !== false),
    [governorates],
  );

  const activePayments = useMemo(
    () => paymentMethods.filter((pm) => pm.is_active !== false),
    [paymentMethods],
  );

  useEffect(() => {
    if (!open) return;
    if (confirmedOrder && step === 'done') return;
    if (!governorateId && activeGovernorates.length > 0) {
      setGovernorateId(activeGovernorates[0].id);
    }
    if ((!paymentCode || !activePayments.some((p) => p.code === paymentCode)) && activePayments.length > 0) {
      setPaymentCode(activePayments[0].code);
    }
  }, [open, activeGovernorates, activePayments, governorateId, paymentCode, confirmedOrder, step]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [items],
  );

  const discountAmount = useMemo(() => {
    if (!appliedDiscount) return 0;
    return Math.round(((subtotal * appliedDiscount.percent) / 100) * 100) / 100;
  }, [subtotal, appliedDiscount]);

  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const selectedGov = activeGovernorates.find((g) => g.id === governorateId) ?? null;
  const selectedPayment = activePayments.find((p) => p.code === paymentCode) ?? null;

  const shippingFee = useMemo(() => {
    if (items.length === 0) return 0;
    if (!settings.shipping_enabled) return 0;
    if (
      settings.free_shipping_threshold !== null &&
      settings.free_shipping_threshold !== undefined &&
      afterDiscount >= Number(settings.free_shipping_threshold)
    ) {
      return 0;
    }
    return Number(selectedGov?.shipping_fee ?? 0);
  }, [items.length, settings.shipping_enabled, settings.free_shipping_threshold, afterDiscount, selectedGov]);

  const total = Math.round((afterDiscount + shippingFee) * 100) / 100;

  if (!open) return null;

  const handleClose = () => {
    if (submitting) return;
    if (step === 'done') {
      setConfirmedOrder(null);
      setStep('cart');
      setIdempotencyKey(makeIdempotencyKey());
    }
    onClose();
  };

  const handleApplyDiscount = async () => {
    const code = discountInput.trim();
    if (!code) {
      onToast('error', 'أدخل كود الخصم أولاً.');
      return;
    }
    setCheckingDiscount(true);
    try {
      const res = await callRpc<{
        valid: boolean;
        code?: string;
        discount_percent?: number;
        discount_amount?: number;
        message?: string;
      }>('validate_discount_code', {
        p_code: code,
        p_subtotal: subtotal,
      });
      if (!res?.valid) {
        setAppliedDiscount(null);
        onToast('error', res?.message || 'كود الخصم غير صحيح.');
        return;
      }
      setAppliedDiscount({
        code: res.code || code.toUpperCase(),
        percent: Number(res.discount_percent ?? 0),
        amount: Number(res.discount_amount ?? 0),
        message: res.message || 'تم تطبيق الخصم.',
      });
      onToast('success', res.message || 'تم تطبيق كود الخصم بنجاح.');
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setCheckingDiscount(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      onToast('error', 'السلة فارغة.');
      return;
    }
    if (customerName.trim().length < 2) {
      onToast('error', 'يرجى إدخال الاسم بالكامل.');
      return;
    }
    if (!isValidEgyptianPhone(customerPhone)) {
      onToast('error', 'يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).');
      return;
    }
    if (!governorateId) {
      onToast('error', 'يرجى اختيار المحافظة.');
      return;
    }
    if (address.trim().length < 5) {
      onToast('error', 'يرجى إدخال العنوان بالتفصيل.');
      return;
    }
    if (!paymentCode) {
      onToast('error', 'يرجى اختيار طريقة الدفع.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await callRpc<CreatedOrderResult>('create_order', {
        p_idempotency_key: idempotencyKey,
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_governorate_id: governorateId,
        p_address: address.trim(),
        p_notes: notes.trim(),
        p_payment_method_code: paymentCode,
        p_discount_code: appliedDiscount?.code ?? null,
        p_items: items.map((item) => ({
          variant_id: item.variant_id,
          quantity: item.quantity,
        })),
      });

      setConfirmedOrder(result);
      setStep('done');
      setAppliedDiscount(null);
      setDiscountInput('');
      setNotes('');
      setIdempotencyKey(makeIdempotencyKey());
      onOrderCreated(result);
      onToast('success', `تم تسجيل طلبك بنجاح برقم ${result.order_number}`);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOrderNumber = async () => {
    if (!confirmedOrder) return;
    try {
      await navigator.clipboard.writeText(confirmedOrder.order_number);
      onToast('success', 'تم نسخ رقم الطلب.');
    } catch {
      onToast('info', `رقم الطلب: ${confirmedOrder.order_number}`);
    }
  };

  const whatsappInvoiceUrl = confirmedOrder
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        buildInvoiceWhatsAppText(confirmedOrder, settings.store_name),
      )
    : '';

  return (
    <div
      className="fixed inset-0 z-[75] flex justify-end bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && handleClose()}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white text-[#14162B] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/8 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#FF5A4E]" />
            <h2 className="text-lg font-extrabold">
              {step === 'cart' && `سلة التسوق (${items.reduce((s, i) => s + i.quantity, 0)})`}
              {step === 'checkout' && 'إتمام الطلب'}
              {step === 'done' && 'تم تسجيل طلبك بنجاح'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق"
            className="rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                  <ShoppingBag className="h-12 w-12 text-black/15" />
                  <p className="text-sm font-bold text-[#5C6178]">السلة فارغة حالياً</p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="rounded-xl bg-[#14162B] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                  >
                    تصفح المنتجات
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => {
                    const visual = getProductVisual(item.product_code, item.category_name, item.image_url);
                    return (
                      <div
                        key={item.variant_id}
                        className="flex gap-3 rounded-2xl border border-black/8 bg-[#FAF8F5] p-3"
                      >
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#EFECE7]">
                          <img
                            src={visual.src}
                            alt={item.product_name}
                            referrerPolicy="no-referrer"
                            style={
                              !item.image_url
                                ? {
                                    objectPosition: visual.objectPosition,
                                    transform: visual.scale ? `scale(${visual.scale})` : undefined,
                                  }
                                : undefined
                            }
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-extrabold">{item.product_name}</div>
                              <div className="text-xs font-semibold text-[#5C6178]">
                                {item.size} · {item.color}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.variant_id)}
                              aria-label="حذف المنتج"
                              className="rounded-lg p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center rounded-xl border border-black/12 bg-white">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.variant_id, item.quantity - 1)}
                                className="p-1.5 text-[#14162B] hover:bg-black/5 cursor-pointer"
                                aria-label="إنقاص الكمية"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[28px] text-center text-xs font-extrabold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={item.quantity >= item.max_stock}
                                onClick={() => onUpdateQty(item.variant_id, item.quantity + 1)}
                                className="p-1.5 text-[#14162B] hover:bg-black/5 disabled:opacity-40 cursor-pointer"
                                aria-label="زيادة الكمية"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <span className="text-sm font-extrabold text-[#14162B] tabular-nums">
                              {formatEGP(item.unit_price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="mw-checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold">الاسم بالكامل *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">رقم الموبايل (مصري) *</label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-right text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                  <Truck className="h-3.5 w-3.5 text-[#FF5A4E]" />
                  <span>المحافظة / المنطقة *</span>
                </label>
                <select
                  required
                  value={governorateId}
                  onChange={(e) => setGovernorateId(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#14162B] focus:bg-white"
                >
                  {activeGovernorates.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} — {settings.shipping_enabled ? formatEGP(g.shipping_fee) : 'شحن مجاني'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">العنوان بالتفصيل *</label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="الشارع، رقم العمارة، الدور، الشقة، علامة مميزة"
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: وقت التواصل المفضل"
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#14162B] focus:bg-white"
                />
              </div>

              {/* Discount Code */}
              <div className="rounded-2xl border border-black/10 bg-[#FAF8F5] p-3.5 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold">
                  <Tag className="h-3.5 w-3.5 text-[#FF5A4E]" />
                  <span>كود الخصم</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="أدخل الكود"
                    className="flex-1 rounded-xl border border-black/12 bg-white px-3 py-2 text-sm uppercase outline-none focus:border-[#14162B]"
                  />
                  <button
                    type="button"
                    disabled={checkingDiscount}
                    onClick={handleApplyDiscount}
                    className="rounded-xl bg-[#14162B] px-4 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {checkingDiscount ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تطبيق'}
                  </button>
                </div>
                {appliedDiscount && (
                  <p className="text-xs font-bold text-emerald-700">{appliedDiscount.message}</p>
                )}
              </div>

              {/* Payment Methods (live from Admin -> بوابات الدفع) */}
              <div className="space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-bold">
                  <CreditCard className="h-3.5 w-3.5 text-[#FF5A4E]" />
                  <span>طريقة الدفع *</span>
                </label>
                {activePayments.map((pm) => {
                  const active = paymentCode === pm.code;
                  return (
                    <label
                      key={pm.id}
                      className={`block cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                        active
                          ? 'border-[#FF5A4E] bg-[#FF5A4E]/5'
                          : 'border-black/12 bg-white hover:border-[#14162B]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="payment_method"
                          checked={active}
                          onChange={() => setPaymentCode(pm.code)}
                          className="h-4 w-4 accent-[#FF5A4E]"
                        />
                        <span className="text-sm font-extrabold text-[#14162B]">{pm.name}</span>
                      </div>
                      {active && (pm.account_number || pm.instructions) && (
                        <div className="mt-2 space-y-1 rounded-xl bg-white/90 p-2.5 text-xs text-[#4A4F66] border border-black/6">
                          {pm.account_number && (
                            <div className="font-bold text-[#14162B]">
                              الرقم / الحساب:{' '}
                              <span dir="ltr" className="font-mono select-all">
                                {pm.account_number}
                              </span>
                            </div>
                          )}
                          {pm.instructions && <p className="leading-relaxed">{pm.instructions}</p>}
                        </div>
                      )}
                    </label>
                  );
                })}
                {selectedPayment && selectedPayment.code !== 'cod' && !selectedPayment.account_number && !selectedPayment.instructions && (
                  <p className="text-[11px] text-[#5C6178]">
                    سيتم تأكيد تفاصيل التحويل معك عبر واتساب بعد تسجيل الطلب.
                  </p>
                )}
              </div>
            </form>
          )}

          {step === 'done' && confirmedOrder && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
                <div className="text-base font-extrabold text-emerald-950">تم تسجيل طلبك بنجاح!</div>
                <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-extrabold text-[#14162B] shadow-sm">
                  <span dir="ltr" className="font-mono">{confirmedOrder.order_number}</span>
                  <button
                    type="button"
                    onClick={handleCopyOrderNumber}
                    aria-label="نسخ رقم الطلب"
                    className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
                  >
                    <Copy className="h-4 w-4 text-[#5C6178]" />
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-black/8 bg-[#FAF8F5] p-4 space-y-2 text-xs">
                <div className="font-extrabold text-sm text-[#14162B]">ملخص الطلب</div>
                {confirmedOrder.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span>
                      {it.product_name} ({it.size}/{it.color}) × {it.quantity}
                    </span>
                    <span className="font-bold tabular-nums shrink-0">{formatEGP(it.line_total)}</span>
                  </div>
                ))}
                <div className="border-t border-black/10 pt-2 space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#5C6178]">المجموع الفرعي</span>
                    <span className="font-bold">{formatEGP(confirmedOrder.subtotal)}</span>
                  </div>
                  {confirmedOrder.discount_amount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>الخصم ({confirmedOrder.discount_code})</span>
                      <span className="font-bold">-{formatEGP(confirmedOrder.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#5C6178]">الشحن ({confirmedOrder.governorate_name})</span>
                    <span className="font-bold">
                      {confirmedOrder.shipping_fee > 0 ? formatEGP(confirmedOrder.shipping_fee) : 'مجاني'}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 text-sm font-extrabold text-[#14162B]">
                    <span>الإجمالي</span>
                    <span>{formatEGP(confirmedOrder.total)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-black/8 bg-white p-4 text-xs space-y-1">
                <div className="font-extrabold text-[#14162B]">
                  طريقة الدفع: {confirmedOrder.payment_method_name}
                </div>
                {confirmedOrder.payment_instructions && (
                  <p className="leading-relaxed text-[#4A4F66]">
                    {confirmedOrder.payment_instructions}
                  </p>
                )}
              </div>

              {whatsappInvoiceUrl && (
                <a
                  href={whatsappInvoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95"
                >
                  <span>إرسال الفاتورة التفصيلية على واتساب</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm font-bold text-[#14162B] cursor-pointer"
              >
                متابعة التسوق
              </button>
            </div>
          )}
        </div>

        {/* Footer Totals & Action */}
        {step !== 'done' && items.length > 0 && (
          <div className="border-t border-black/8 bg-white p-5 space-y-3">
            <div className="space-y-1 text-sm tabular-nums">
              <div className="flex justify-between text-[#5C6178]">
                <span>المجموع الفرعي</span>
                <span className="font-bold text-[#14162B]">{formatEGP(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>الخصم</span>
                  <span className="font-bold">-{formatEGP(discountAmount)}</span>
                </div>
              )}
              {step === 'checkout' && (
                <div className="flex justify-between text-[#5C6178]">
                  <span>الشحن ({selectedGov?.name || 'اختر المحافظة'})</span>
                  <span className="font-bold text-[#14162B]">
                    {shippingFee > 0 ? formatEGP(shippingFee) : 'مجاني'}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-black/8 pt-2 text-base font-extrabold text-[#14162B]">
                <span>الإجمالي</span>
                <span>{formatEGP(step === 'checkout' ? total : afterDiscount)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full rounded-2xl bg-[#FF5A4E] py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95 cursor-pointer"
              >
                إتمام الطلب
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep('cart')}
                  className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold text-[#5C6178] cursor-pointer"
                >
                  رجوع
                </button>
                <button
                  type="submit"
                  form="mw-checkout-form"
                  disabled={submitting || activePayments.length === 0 || activeGovernorates.length === 0}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF5A4E] py-3.5 text-sm font-extrabold text-white shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>تأكيد الطلب</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
