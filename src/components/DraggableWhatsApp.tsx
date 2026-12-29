import React, { useCallback, useEffect, useRef, useState } from 'react';
import { buildWhatsAppUrl } from '../lib/format';

interface DraggableWhatsAppProps {
  phone: string;
  storeName: string;
}

const BTN_SIZE = 54;
const EDGE_MARGIN = 12;
const STORAGE_KEY = 'mw_wa_btn_pos_v1';

function getViewportSize() {
  if (typeof window === 'undefined') return { w: 1024, h: 768 };
  const w = document.documentElement.clientWidth || window.innerWidth;
  const h = window.innerHeight || document.documentElement.clientHeight;
  return { w, h };
}

function clampPos(x: number, y: number): { x: number; y: number } {
  const { w, h } = getViewportSize();
  const maxX = Math.max(EDGE_MARGIN, w - BTN_SIZE - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, h - BTN_SIZE - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, y), maxY),
  };
}

function loadInitialPos(): { x: number; y: number } {
  const { h } = getViewportSize();
  const fallback = clampPos(EDGE_MARGIN, Math.max(EDGE_MARGIN, h - BTN_SIZE - 84));
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number' && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      return clampPos(parsed.x, parsed.y);
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

export const DraggableWhatsApp: React.FC<DraggableWhatsAppProps> = ({ phone, storeName }) => {
  const url = buildWhatsAppUrl(phone, `أهلاً ${storeName}، لدي استفسار.`);
  const elRef = useRef<HTMLAnchorElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => loadInitialPos());
  const posRef = useRef<{ x: number; y: number }>(pos);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastDragEndAt: number;
  }>({
    active: false,
    pointerId: null,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    lastDragEndAt: 0,
  });

  const applyTransform = useCallback((next: { x: number; y: number }) => {
    posRef.current = next;
    if (elRef.current) {
      elRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
    }
  }, []);

  const persistPos = useCallback((next: { x: number; y: number }) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  useEffect(() => {
    const onResize = () => {
      const clamped = clampPos(posRef.current.x, posRef.current.y);
      applyTransform(clamped);
      setPos(clamped);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [applyTransform]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      if (drag.pointerId !== null && e.pointerId !== drag.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
      }
      const next = clampPos(drag.origX + dx, drag.origY + dy);
      applyTransform(next);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (dragRef.current.active) {
        e.preventDefault();
      }
    };

    const finishDrag = (e?: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      if (e && drag.pointerId !== null && e.pointerId !== drag.pointerId) return;

      const didMove = drag.moved;
      const pointerId = drag.pointerId;
      drag.active = false;
      drag.pointerId = null;
      drag.moved = false;
      if (didMove) {
        drag.lastDragEndAt = Date.now();
      }

      if (pointerId !== null && elRef.current) {
        try {
          if (elRef.current.hasPointerCapture(pointerId)) {
            elRef.current.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore unsupported capture release
        }
      }

      setIsDragging(false);
      const finalPos = clampPos(posRef.current.x, posRef.current.y);
      applyTransform(finalPos);
      setPos(finalPos);
      if (didMove) {
        persistPos(finalPos);
      }
    };

    const onBlur = () => finishDrag();

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('blur', onBlur);
    };
  }, [applyTransform, persistPos]);

  if (!url) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    dragRef.current = {
      ...dragRef.current,
      active: true,
      pointerId: e.pointerId,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: posRef.current.x,
      origY: posRef.current.y,
    };

    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback window listeners handle movement seamlessly
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (dragRef.current.moved || Date.now() - dragRef.current.lastDragEndAt < 220) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLAnchorElement>) => {
    e.preventDefault();
  };

  return (
    <a
      ref={elRef}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      aria-label="تواصل عبر واتساب"
      title="اسحب لتحريك الزر في أي مكان أو اضغط للمحادثة على واتساب"
      onPointerDown={handlePointerDown}
      onDragStart={handleDragStart}
      onClick={handleClick}
      style={{
        left: 0,
        top: 0,
        right: 'auto',
        bottom: 'auto',
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        width: `${BTN_SIZE}px`,
        height: `${BTN_SIZE}px`,
        touchAction: 'none',
        willChange: 'transform',
      }}
      className={`mw-no-select fixed z-50 flex items-center justify-center rounded-full bg-[#25D366] text-white transition-shadow ${
        isDragging
          ? 'cursor-grabbing shadow-[0_14px_32px_rgba(37,211,102,0.65)] ring-4 ring-white/50'
          : 'cursor-grab shadow-[0_8px_24px_rgba(37,211,102,0.42)] hover:shadow-[0_10px_28px_rgba(37,211,102,0.55)]'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7 pointer-events-none select-none" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15.02L2.2 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 17.98a8.06 8.06 0 0 1-4.1-1.12l-.3-.18-3.04.8.81-2.96-.2-.3a8.07 8.07 0 1 1 6.83 3.76Zm4.43-6.04c-.24-.12-1.44-.71-1.66-.8-.22-.08-.39-.12-.55.12-.16.24-.63.8-.78.96-.14.16-.28.18-.52.06a6.62 6.62 0 0 1-1.95-1.2 7.36 7.36 0 0 1-1.35-1.68c-.14-.24-.01-.37.1-.5.11-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.32-.75-1.8-.2-.47-.4-.41-.55-.42h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.16 1.52.1.46-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.46-.28Z" />
      </svg>
    </a>
  );
};
