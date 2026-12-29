import React, { useState } from 'react';
import { Star, ShieldCheck, MessageSquarePlus, X } from 'lucide-react';
import type { ProductCardItem } from '../types/store';
import { callRpc } from '../lib/supabase';
import { extractErrorMessage } from '../lib/format';

interface ReviewsSectionProps {
  products: ProductCardItem[];
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ products, onToast }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const ratedProducts = products.filter((p) => p.review_count > 0);
  const totalReviews = ratedProducts.reduce((sum, p) => sum + p.review_count, 0);
  const weightedAvg =
    totalReviews > 0
      ? ratedProducts.reduce((sum, p) => sum + p.avg_rating * p.review_count, 0) / totalReviews
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = productId || products[0]?.id;
    if (!chosenId) {
      onToast('error', 'اختر المنتج أولاً.');
      return;
    }
    setSaving(true);
    try {
      const res = await callRpc<{ ok: boolean; message: string }>('submit_review', {
        p_product_id: chosenId,
        p_order_number: orderNumber,
        p_phone: phone,
        p_rating: rating,
        p_comment: comment,
      });
      onToast('success', res?.message || 'تم استلام تقييمك وسيظهر بعد موافقة الإدارة.');
      setModalOpen(false);
      setOrderNumber('');
      setPhone('');
      setComment('');
      setRating(5);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="reviews" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="overflow-hidden rounded-3xl bg-[var(--mw-primary)] p-6 text-white shadow-xl sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className="h-6 w-6 fill-[#FFC83D] text-[#FFC83D]"
                />
              ))}
              {totalReviews > 0 && (
                <span className="mr-2 text-lg font-extrabold text-[#FFC83D] tabular-nums">
                  {weightedAvg.toFixed(1)} / 5
                </span>
              )}
            </div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              تقييمات عملاء ميدو الحقيقية
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-white/80">
              {totalReviews > 0
                ? `إجمالي ${totalReviews} تقييم موثق من عملاء اشتروا فعلياً من المتجر.`
                : 'نلتزم بالمصداقية الكاملة: لا نعرض أي تقييمات وهمية. التقييمات تظهر هنا فور موافقة الإدارة على مراجعات العملاء أصحاب الطلبات الفعلية.'}
            </p>
            <div className="flex items-center gap-2 text-xs font-semibold text-white/75">
              <ShieldCheck className="h-4 w-4 text-[#4ADE80]" />
              <span>تقييم موثق برقم الطلب ورقم الموبايل فقط</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setProductId(products[0]?.id || '');
              setModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[var(--mw-accent)] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
          >
            <MessageSquarePlus className="h-5 w-5" />
            <span>قيّم تجربتك الآن</span>
          </button>
        </div>

        {/* Verified Rating Grid */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { title: 'خامات عالية الجودة', desc: 'قطن وتقفيل ممتاز ومراجعة كل قطعة قبل الشحن' },
            { title: 'معاينة قبل الاستلام', desc: 'اطمئن على المقاس والخامة عند استلام طلبك' },
            { title: 'استبدال خلال 14 يوم', desc: 'خدمة عملاء سريعة عبر واتساب لجميع المحافظات' },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/12 bg-white/6 p-4 backdrop-blur-sm"
            >
              <div className="mb-1.5 flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-3.5 w-3.5 fill-[#FFC83D] text-[#FFC83D]" />
                ))}
              </div>
              <h3 className="text-sm font-extrabold text-white">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/75">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Review Submission Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}
        >
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 text-[#14162B] shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="إغلاق"
              className="absolute left-4 top-4 rounded-xl p-2 text-[#5C6178] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-1 text-lg font-extrabold">أضف تقييمك الحقيقي</h3>
            <p className="mb-4 text-xs text-[#5C6178]">
              يتم التحقق من رقم الطلب والموبايل داخل قاعدة البيانات، ويظهر التقييم بعد مراجعة الإدارة.
            </p>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">اختر المنتج</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3 py-2.5 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-center gap-1 py-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n} نجوم`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        n <= rating ? 'fill-[#FFC83D] text-[#FFC83D]' : 'text-black/20'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="رقم الطلب (مثال: MW-O0001)"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="رقم الموبايل المستخدم في الطلب"
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="شاركنا تجربتك مع المنتج والخامة والمقاس..."
                className="w-full rounded-xl border border-black/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[var(--mw-accent)] px-5 py-3 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'جاري الإرسال...' : 'إرسال التقييم للمراجعة'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
