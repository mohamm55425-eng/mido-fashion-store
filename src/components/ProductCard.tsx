import React from 'react';
import { ShoppingCart, Star, Zap } from 'lucide-react';
import type { ProductCardItem } from '../types/store';
import { formatEGP } from '../lib/format';
import { getProductVisual } from '../lib/trendyAssets';

interface ProductCardProps {
  product: ProductCardItem;
  onOpenDetail: (productId: string) => void;
  onQuickAdd: (product: ProductCardItem) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onOpenDetail,
  onQuickAdd,
}) => {
  const visual = getProductVisual(
    product.code,
    product.category_name,
    product.primary_thumb_url || product.primary_image_url,
  );

  const hasDiscount =
    product.price_before !== null &&
    product.price_before > product.price_after;
  const discountPct = hasDiscount
    ? Math.round(
        ((Number(product.price_before) - Number(product.price_after)) /
          Number(product.price_before)) *
          100,
      )
    : 0;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-[var(--mw-surface)] mw-card-shadow transition-transform duration-200 hover:-translate-y-1">
      {/* Image */}
      <button
        type="button"
        onClick={() => onOpenDetail(product.id)}
        className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#EFECE7] text-right cursor-pointer"
      >
        <img
          src={visual.src}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          style={{
            objectPosition: visual.objectPosition,
            transform: visual.scale ? `scale(${visual.scale})` : undefined,
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Single clean corner tag */}
        {discountPct > 0 ? (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-[var(--mw-offer)] px-2.5 py-1 text-[11px] font-extrabold text-[#14162B] shadow-sm tabular-nums">
            خصم {discountPct}%
          </span>
        ) : product.is_new ? (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-[var(--mw-primary)] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            جديد
          </span>
        ) : null}

        {product.total_stock <= 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#14162B]">
              نفدت الكمية
            </span>
          </div>
        )}
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-3.5 lg:p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-[10.5px] font-semibold text-[#5C6178] sm:text-[11px]">
          <span className="truncate">{product.category_name || 'أزياء شبابية'}</span>
          {product.review_count > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[#14162B] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#FFC83D] text-[#FFC83D]" />
              <span>{Number(product.avg_rating).toFixed(1)}</span>
            </span>
          ) : product.is_trending ? (
            <span className="shrink-0 text-[var(--mw-accent)] font-bold">ترند</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product.id)}
          className="line-clamp-2 min-h-[2.45rem] text-right text-xs font-extrabold leading-snug text-[var(--mw-primary)] hover:text-[var(--mw-accent)] cursor-pointer sm:min-h-[2.6rem] sm:text-sm lg:text-[15px]"
        >
          {product.name}
        </button>

        {/* Price baseline: after-discount green, before-discount black strikethrough */}
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
          <span className="text-sm font-extrabold text-emerald-700 sm:text-base lg:text-lg">
            {formatEGP(product.price_after)}
          </span>
          {hasDiscount && (
            <span className="text-[11px] font-semibold text-black line-through sm:text-xs">
              {formatEGP(product.price_before)}
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="mt-auto grid grid-cols-1 gap-1.5 pt-3 min-[380px]:grid-cols-2 sm:gap-2">
          <button
            type="button"
            disabled={product.total_stock <= 0}
            onClick={() => onQuickAdd(product)}
            className="flex items-center justify-center gap-1 rounded-xl border border-black/12 bg-[#FAF8F5] px-1.5 py-2 text-[10.5px] font-bold text-[var(--mw-primary)] transition-colors hover:bg-[var(--mw-primary)] hover:text-white disabled:opacity-45 cursor-pointer whitespace-nowrap sm:px-2 sm:py-2.5 sm:text-xs"
          >
            <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
            <span>أضف للسلة</span>
          </button>
          <button
            type="button"
            disabled={product.total_stock <= 0}
            onClick={() => onOpenDetail(product.id)}
            className="flex items-center justify-center gap-1 rounded-xl bg-[var(--mw-accent)] px-1.5 py-2 text-[10.5px] font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-45 cursor-pointer whitespace-nowrap sm:px-2 sm:py-2.5 sm:text-xs"
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>اشتر الآن</span>
          </button>
        </div>
      </div>
    </article>
  );
};
