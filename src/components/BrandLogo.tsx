import React, { useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import { DEFAULT_LOGO_PATH, safeUrl } from '../lib/format';

interface BrandLogoProps {
  logoUrl?: string;
  storeName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onLongPress?: () => void;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-10 w-10 rounded-xl',
  md: 'h-13 w-13 rounded-2xl',
  lg: 'h-16 w-16 rounded-2xl',
  xl: 'h-24 w-24 rounded-3xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  storeName = 'ميدو للملابس – Mido Wear',
  size = 'md',
  onLongPress,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const resolvedSrc = safeUrl(logoUrl, DEFAULT_LOGO_PATH) || DEFAULT_LOGO_PATH;

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onLongPress) return;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    clearTimer();
    startPosRef.current = { x: e.clientX, y: e.clientY };
    timerRef.current = window.setTimeout(() => {
      clearTimer();
      onLongPress();
    }, 700);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPosRef.current) return;
    const dx = Math.abs(e.clientX - startPosRef.current.x);
    const dy = Math.abs(e.clientY - startPosRef.current.y);
    if (dx > 10 || dy > 10) {
      clearTimer();
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onPointerLeave={clearTimer}
      onContextMenu={(e) => {
        if (onLongPress) e.preventDefault();
      }}
      className={`mw-logo-frame mw-no-select relative shrink-0 overflow-hidden transition-transform duration-200 ${SIZE_MAP[size]} ${
        onLongPress ? 'cursor-pointer active:scale-95' : ''
      } ${className}`}
      title={storeName}
    >
      {!imgError ? (
        <img
          src={resolvedSrc}
          alt={storeName}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#14162B] text-[#FFC83D]">
          <Crown className="h-1/2 w-1/2" />
        </div>
      )}
    </div>
  );
};
