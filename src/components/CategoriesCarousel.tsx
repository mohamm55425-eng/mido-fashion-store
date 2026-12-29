import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Category } from '../types/store';
import { getCategoryVisual } from '../lib/trendyAssets';

interface CategoriesCarouselProps {
  categories: Category[];
  totalProducts: number;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
}

interface SlideItem {
  id: string | null;
  name: string;
  slug: string;
  image_url: string;
  count: number;
}

export const CategoriesCarousel: React.FC<CategoriesCarouselProps> = ({
  categories,
  totalProducts,
  selectedCategoryId,
  onSelectCategory,
}) => {
  const items = useMemo<SlideItem[]>(
    () => [
      { id: null, name: 'الكل', slug: 'all', image_url: '', count: totalProducts },
      ...categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        image_url: c.thumb_url || c.image_url,
        count: c.product_count,
      })),
    ],
    [categories, totalProducts],
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );
  const dragRef = useRef<{ active: boolean; startX: number; deltaX: number; moved: boolean }>({
    active: false,
    startX: 0,
    deltaX: 0,
    moved: false,
  });

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const safeActive = items.length > 0 ? Math.min(activeIdx, items.length - 1) : 0;

  const go = (nextIdx: number) => {
    const clamped = (nextIdx + items.length) % items.length;
    setActiveIdx(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, startX: e.clientX, deltaX: 0, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    dragRef.current.deltaX = dx;
    if (Math.abs(dx) > 10) {
      dragRef.current.moved = true;
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    const { deltaX } = dragRef.current;
    dragRef.current.active = false;
    if (Math.abs(deltaX) > 45) {
      // RTL swipe feel
      if (deltaX > 0) go(safeActive - 1);
      else go(safeActive + 1);
    }
    window.setTimeout(() => {
      dragRef.current.moved = false;
    }, 50);
  };

  const handleCardClick = (idx: number, item: SlideItem) => {
    if (dragRef.current.moved) return;
    setActiveIdx(idx);
    onSelectCategory(item.id);
    const el = document.getElementById('products');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (items.length === 0) return null;

  return (
    <section id="categories" className="mx-auto max-w-7xl overflow-x-clip px-3 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-5 flex items-end justify-between gap-3 sm:mb-6 sm:gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[var(--mw-primary)] sm:text-3xl">
            تصفح الأقسام
          </h2>
          <p className="mt-1 text-sm text-[#5C6178]">
            اسحب يمين أو شمال واختر قسمك المفضل
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="القسم السابق"
            onClick={() => go(safeActive - 1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 bg-white text-[var(--mw-primary)] shadow-sm transition-colors hover:bg-[var(--mw-primary)] hover:text-white cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="القسم التالي"
            onClick={() => go(safeActive + 1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 bg-white text-[var(--mw-primary)] shadow-sm transition-colors hover:bg-[var(--mw-primary)] hover:text-white cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Stacked Carousel Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'pan-y' }}
        className="relative mx-auto flex h-[250px] w-full max-w-5xl select-none items-center justify-center sm:h-[310px] lg:h-[340px]"
      >
        {items.map((item, idx) => {
          const total = items.length;
          let offset = idx - safeActive;
          if (offset > total / 2) offset -= total;
          if (offset < -total / 2) offset += total;
          const abs = Math.abs(offset);
          if (abs > 2) return null;

          const isSelected = selectedCategoryId === item.id;
          const isFront = offset === 0;
          const visual = getCategoryVisual(item.slug, item.image_url);

          const step1 = viewportWidth < 480 ? 96 : viewportWidth < 768 ? 140 : 180;
          const step2 = viewportWidth < 480 ? 155 : viewportWidth < 768 ? 230 : 300;
          const translateX = offset * (abs === 1 ? -step1 : -step2);
          const scale = isFront ? 1 : abs === 1 ? 0.84 : 0.7;
          const opacity = isFront ? 1 : abs === 1 ? 0.86 : 0.5;
          const zIndex = 30 - abs * 10;

          return (
            <button
              key={item.id ?? 'all'}
              type="button"
              onClick={() => handleCardClick(idx, item)}
              style={{
                transform: `translate3d(${translateX}px, 0, 0) scale(${scale})`,
                opacity,
                zIndex,
              }}
              className={`group absolute h-[230px] w-[180px] overflow-hidden rounded-3xl bg-[#14162B] text-right shadow-[0_18px_42px_rgba(20,22,43,0.22)] transition-all duration-300 ease-out cursor-pointer sm:h-[280px] sm:w-[235px] lg:h-[310px] lg:w-[270px] ${
                isSelected
                  ? 'ring-4 ring-[var(--mw-accent)] ring-offset-2 ring-offset-[var(--mw-bg)]'
                  : isFront
                    ? 'ring-2 ring-white/80'
                    : ''
              }`}
            >
              <img
                src={visual.src}
                alt={item.name}
                loading="lazy"
                draggable={false}
                referrerPolicy="no-referrer"
                style={{
                  objectPosition: visual.objectPosition,
                  transform: visual.scale ? `scale(${visual.scale})` : undefined,
                }}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                <div className="text-xl font-extrabold leading-tight sm:text-2xl">
                  {item.name}
                </div>
                <div className="mt-1 text-xs font-semibold text-white/85 tabular-nums">
                  {item.count} منتج متاح
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick Category Strip Buttons */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {items.map((item, idx) => {
          const active = selectedCategoryId === item.id;
          return (
            <button
              key={`pill-${item.id ?? 'all'}`}
              type="button"
              onClick={() => handleCardClick(idx, item)}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                active
                  ? 'bg-[var(--mw-primary)] text-white shadow-sm'
                  : 'bg-white text-[#4A4F66] border border-black/8 hover:border-[var(--mw-primary)] hover:text-[var(--mw-primary)]'
              }`}
            >
              {item.name} ({item.count})
            </button>
          );
        })}
      </div>
    </section>
  );
};
