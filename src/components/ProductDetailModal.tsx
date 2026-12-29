import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Loader2,
  Star,
  Share2,
  Ruler,
  ShoppingCart,
  Check,
  MessageSquarePlus,
  Zap,
} from 'lucide-react';
import type { CartItem, ProductDetail, ProductReview } from '../types/store';
import { callRpc } from '../lib/supabase';
import { extractErrorMessage, formatEGP, safeUrl } from '../lib/format';
import { getProductVisual } from '../lib/trendyAssets';

interface ProductDetailModalProps {
  productId: string | null;
  onClose: () => void;
  onOpenSizeGuide: () => void;
  onAddToCart: (item: Omit<CartItem, 'quantity'>, openDrawer?: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  productId,
  onClose,
  onOpenSizeGuide,
  onAddToCart,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');

  // Verified review form
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setProduct(null);
      setSelectedImageIdx(0);
      setShowReviewForm(false);
      try {
        const [detail, revRes] = await Promise.all([
          callRpc<ProductDetail | null>('get_product_detail', { p_product_id: productId }),
          callRpc<{ items: ProductReview[] }>('get_product_reviews', {
            p_product_id: productId,
            p_page: 1,
            p_page_size: 20,
          }),
        ]);
        if (!active) return;
        setProduct(detail);
        setReviews(revRes?.items ?? []);
        if (detail?.variants?.length) {
          const firstAvail = detail.variants.find((v) => v.stock > 0) ?? detail.variants[0];
          setSelectedSize(firstAvail.size);
          setSelectedColor(firstAvail.color);
        }
      } catch (err) {
        onToast('error', extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [productId, onToast]);

  const sizes = useMemo(() => {
    if (!product?.variants) return [];
    return Array.from(new Set(product.variants.map((v) => v.size)));
  }, [product]);

  const colors = useMemo(() => {
    if (!product?.variants) return [];
    const map = new Map<string, string>();
    for (const v of product.variants) {
      if (!map.has(v.color)) map.set(v.color, v.color_hex || '#14162B');
    }
    return Array.from(map.entries()).map(([color, hex]) => ({ color, hex }));
  }, [product]);

  const activeVariant = useMemo(() => {
    if (!product?.variants) return null;
    return (
      product.variants.find((v) => v.size === selectedSize && v.color === selectedColor) ??
      null
    );
  }, [product, selectedSize, selectedColor]);

  if (!productId) return null;

  const visualFallback = getProductVisual(
    product?.code,
    product?.category_name,
    product?.primary_image_url,
  );
  const rawImages = (product?.images ?? []).map((u) => safeUrl(u)).filter(Boolean);
  const displayImages =
    rawImages.length > 0 ? rawImages : [visualFallback.src];

  const handleShare = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/?product=${encodeURIComponent(product.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text: product.name, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        onToast('success', 'تم نسخ رابط المنتج.');
      }
    } catch {
      // User cancelled share
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const res = await callRpc<{ ok: boolean; message: string }>('submit_review', {
        p_product_id: product.id,
        p_order_number: orderNumber,
        p_phone: phone,
        p_rating: rating,
        p_comment: comment,
      });
      onToast('success', res?.message || 'تم استلام تقييمك وسيظهر بعد موافقة الإدارة.');
      setOrderNumber('');
      setPhone('');
      setComment('');
      setRating(5);
      setShowReviewForm(false);
    } catch (err) {
      onToast('error', extractErrorMessage(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white text-[#14162B] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="sticky left-4 top-4 z-20 float-left ml-4 mt-4 rounded-xl bg-white/90 p-2 text-[#14162B] shadow-md hover:bg-black/5 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !product ? (
          <div className="flex min-h-[360px] items-center justify-center p-10">
            <Loader2 className="h-8 w-8 animate-spin text-[#14162B]" />
          </div>
        ) : (
          <div className="p-4 sm:p-6 lg:p-8">
            <div className="grid gap-5 md:grid-cols-2 lg:gap-8">
              {/* Gallery */}
              <div className="space-y-3">
                <div className="aspect-[4/4] overflow-hidden rounded-2xl bg-[#F3EFEA]">
                  <img
                    src={displayImages[selectedImageIdx] ?? displayImages[0]}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    style={
                      rawImages.length === 0
                        ? {
                            objectPosition: visualFallback.objectPosition,
                            transform: visualFallback.scale
                              ? `scale(${visualFallback.scale})`
                              : undefined,
                          }
                        : undefined
                    }
                    className="h-full w-full object-cover"
                  />
                </div>
                {displayImages.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {displayImages.slice(0, 4).map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedImageIdx(i)}
                        className={`aspect-square overflow-hidden rounded-xl border-2 cursor-pointer ${
                          i === selectedImageIdx ? 'border-[var(--mw-accent)]' : 'border-transparent'
                        }`}
                      >
                        <img
                          src={img}
                          alt={`${product.name} ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C6178]">
                  <span>
                    {product.category_name || 'أزياء شبابية'} ·{' '}
                    <span dir="ltr" className="font-mono">{product.code}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-bold text-[#14162B] hover:bg-black/5 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>مشاركة</span>
                  </button>
                </div>

                <h2 className="text-2xl font-extrabold leading-tight">{product.name}</h2>

                <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                  <span className="text-xl font-extrabold text-emerald-700 sm:text-2xl">
                    {formatEGP(product.price_after)}
                  </span>
                  {product.price_before && product.price_before > product.price_after && (
                    <span className="text-sm font-semibold text-black line-through sm:text-base">
                      {formatEGP(product.price_before)}
                    </span>
                  )}
                </div>

                {/* Sizes */}
                {sizes.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-bold">اختر المقاس</span>
                      <button
                        type="button"
                        onClick={onOpenSizeGuide}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--mw-accent)] hover:underline cursor-pointer"
                      >
                        <Ruler className="h-3.5 w-3.5" />
                        <span>دليل المقاسات</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map((size) => {
                        const active = selectedSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`min-w-[48px] rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--mw-primary)] bg-[var(--mw-primary)] text-white'
                                : 'border-black/15 bg-[#FAF8F5] text-[#14162B] hover:border-[var(--mw-primary)]'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Colors */}
                {colors.length > 0 && (
                  <div>
                    <div className="mb-2 text-sm font-bold">
                      اختر اللون: <span className="font-semibold text-[#5C6178]">{selectedColor}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {colors.map(({ color, hex }) => {
                        const active = selectedColor === color;
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setSelectedColor(color)}
                            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                              active
                                ? 'border-[var(--mw-primary)] bg-[#14162B]/6'
                                : 'border-black/12 bg-white hover:border-[var(--mw-primary)]'
                            }`}
                          >
                            <span
                              className="h-4 w-4 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                            <span>{color}</span>
                            {active && <Check className="h-3.5 w-3.5 text-[var(--mw-primary)]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="text-xs font-semibold text-[#5C6178] tabular-nums">
                  {activeVariant
                    ? activeVariant.stock > 0
                      ? `متاح في المخزون: ${activeVariant.stock} قطعة`
                      : 'هذا المقاس/اللون غير متاح حالياً'
                    : 'اختر المقاس واللون لمعرفة المتاح'}
                </div>

                <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:gap-2.5">
                  <button
                    type="button"
                    disabled={!activeVariant || !activeVariant.id || activeVariant.stock <= 0}
                    onClick={() => {
                      if (!activeVariant?.id) return;
                      onAddToCart({
                        product_id: product.id,
                        variant_id: activeVariant.id,
                        product_code: product.code,
                        product_name: product.name,
                        category_name: product.category_name,
                        size: activeVariant.size,
                        color: activeVariant.color,
                        color_hex: activeVariant.color_hex || '#14162B',
                        unit_price: Number(product.price_after),
                        max_stock: Number(activeVariant.stock),
                        image_url: product.primary_thumb_url || product.primary_image_url || '',
                      });
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-black/15 bg-[#FAF8F5] px-4 py-3.5 text-sm font-bold text-[#14162B] hover:bg-[#14162B] hover:text-white disabled:opacity-45 cursor-pointer"
                  >
                    <ShoppingCart className="h-4.5 w-4.5" />
                    <span>أضف للسلة</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeVariant || !activeVariant.id || activeVariant.stock <= 0}
                    onClick={() => {
                      if (!activeVariant?.id) return;
                      onAddToCart(
                        {
                          product_id: product.id,
                          variant_id: activeVariant.id,
                          product_code: product.code,
                          product_name: product.name,
                          category_name: product.category_name,
                          size: activeVariant.size,
                          color: activeVariant.color,
                          color_hex: activeVariant.color_hex || '#14162B',
                          unit_price: Number(product.price_after),
                          max_stock: Number(activeVariant.stock),
                          image_url: product.primary_thumb_url || product.primary_image_url || '',
                        },
                        true,
                      );
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--mw-accent)] px-4 py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-45 cursor-pointer"
                  >
                    <Zap className="h-4.5 w-4.5" />
                    <span>اشتر الآن</span>
                  </button>
                </div>

                {/* Description lines */}
                {product.description && (
                  <div className="border-t border-black/8 pt-4">
                    <h3 className="mb-2 text-sm font-extrabold">تفاصيل المنتج</h3>
                    <div className="space-y-1.5 text-sm leading-relaxed text-[#4A4F66]">
                      {product.description
                        .split('\n')
                        .map((line) => line.trim())
                        .filter(Boolean)
                        .map((line, i) => (
                          <p key={i}>• {line}</p>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Verified Reviews */}
            <div className="mt-8 border-t border-black/8 pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold">التقييمات الحقيقية</h3>
                  <span className="text-xs font-semibold text-[#5C6178] tabular-nums">
                    ({reviews.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReviewForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--mw-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>أضف تقييمك</span>
                </button>
              </div>

              {showReviewForm && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="mb-5 space-y-3 rounded-2xl border border-black/10 bg-[#FAF8F5] p-4"
                >
                  <p className="text-xs text-[#5C6178]">
                    التقييم متاح للعملاء الذين لديهم طلب فعلي فقط، ويظهر بعد موافقة الإدارة.
                  </p>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className="p-1 cursor-pointer"
                        aria-label={`${n} نجوم`}
                      >
                        <Star
                          className={`h-6 w-6 ${
                            n <= rating ? 'fill-[#FFC83D] text-[#FFC83D]' : 'text-black/20'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="رقم الطلب (مثال: MW-O0001)"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="رقم الموبايل المستخدم في الطلب"
                      className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="اكتب رأيك في الخامة والمقاس..."
                    className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="rounded-xl bg-[var(--mw-accent)] px-5 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {submittingReview ? 'جاري الإرسال...' : 'إرسال التقييم'}
                  </button>
                </form>
              )}

              {reviews.length === 0 ? (
                <p className="rounded-2xl bg-[#FAF8F5] p-5 text-center text-sm text-[#5C6178]">
                  لا توجد تقييمات معتمدة لهذا المنتج بعد. كن أول من يشارك رأيه بعد استلام طلبه!
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-black/8 bg-[#FAF8F5] p-4"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold">{r.customer_name}</span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`h-3.5 w-3.5 ${
                                n <= r.rating
                                  ? 'fill-[#FFC83D] text-[#FFC83D]'
                                  : 'text-black/15'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {r.comment && <p className="text-sm text-[#4A4F66]">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
