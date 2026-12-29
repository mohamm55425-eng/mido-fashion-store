import React from 'react';
import type { SocialLinks } from '../types/store';
import { buildWhatsAppUrl, safeUrl } from '../lib/format';

interface SocialIconsProps {
  links: SocialLinks;
  fallbackWhatsApp?: string;
  size?: 'sm' | 'md';
  showAll?: boolean;
  onMissingLink?: (label: string) => void;
}

export const SocialIcons: React.FC<SocialIconsProps> = ({
  links,
  fallbackWhatsApp,
  size = 'md',
  showAll = true,
  onMissingLink,
}) => {
  const dim = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const iconDim = size === 'sm' ? 'h-4.5 w-4.5' : 'h-5.5 w-5.5';

  const fb = safeUrl(links?.facebook);
  const ig = safeUrl(links?.instagram);
  const tt = safeUrl(links?.tiktok);
  const wa = buildWhatsAppUrl(links?.whatsapp || fallbackWhatsApp || '');

  const items = [
    {
      key: 'facebook',
      label: 'فيسبوك',
      href: fb,
      bgStyle: { backgroundColor: '#1877F2' },
      svg: (
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor" aria-hidden="true">
          <path d="M13.5 22v-8.5h2.9l.4-3.3h-3.3V8.1c0-.95.27-1.6 1.65-1.6H17V3.55C16.68 3.5 15.6 3.4 14.37 3.4c-2.6 0-4.37 1.58-4.37 4.48v2.32H7.1v3.3H10V22h3.5Z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'إنستجرام',
      href: ig,
      bgStyle: {
        background:
          'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
      },
      svg: (
        <svg viewBox="0 0 24 24" className={iconDim} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'tiktok',
      label: 'تيك توك',
      href: tt,
      bgStyle: { backgroundColor: '#000000' },
      svg: (
        <svg viewBox="0 0 24 24" className={iconDim} aria-hidden="true">
          <path
            d="M15.8 3c.35 1.85 1.48 3.35 3.2 4.1V10a6.7 6.7 0 0 1-3.2-.92v5.42a5.5 5.5 0 1 1-4.8-5.45v2.86a2.65 2.65 0 1 0 1.9 2.54V3h2.9Z"
            fill="#25F4EE"
            transform="translate(-0.7, -0.4)"
          />
          <path
            d="M15.8 3c.35 1.85 1.48 3.35 3.2 4.1V10a6.7 6.7 0 0 1-3.2-.92v5.42a5.5 5.5 0 1 1-4.8-5.45v2.86a2.65 2.65 0 1 0 1.9 2.54V3h2.9Z"
            fill="#FE2C55"
            transform="translate(0.7, 0.4)"
          />
          <path
            d="M15.8 3c.35 1.85 1.48 3.35 3.2 4.1V10a6.7 6.7 0 0 1-3.2-.92v5.42a5.5 5.5 0 1 1-4.8-5.45v2.86a2.65 2.65 0 1 0 1.9 2.54V3h2.9Z"
            fill="#FFFFFF"
          />
        </svg>
      ),
    },
    {
      key: 'whatsapp',
      label: 'واتساب',
      href: wa,
      bgStyle: { backgroundColor: '#25D366' },
      svg: (
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15.02L2.2 22l5.12-1.34A9.9 9.9 0 1 0 12.04 2Zm0 17.98a8.06 8.06 0 0 1-4.1-1.12l-.3-.18-3.04.8.81-2.96-.2-.3a8.07 8.07 0 1 1 6.83 3.76Zm4.43-6.04c-.24-.12-1.44-.71-1.66-.8-.22-.08-.39-.12-.55.12-.16.24-.63.8-.78.96-.14.16-.28.18-.52.06a6.62 6.62 0 0 1-1.95-1.2 7.36 7.36 0 0 1-1.35-1.68c-.14-.24-.01-.37.1-.5.11-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.32-.75-1.8-.2-.47-.4-.41-.55-.42h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.16 1.52.1.46-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.46-.28Z" />
        </svg>
      ),
    },
  ];

  const visible = showAll ? items : items.filter((item) => Boolean(item.href));
  if (visible.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {visible.map((item) =>
        item.href ? (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
            title={item.label}
            style={item.bgStyle}
            className={`${dim} flex items-center justify-center rounded-xl text-white shadow-md transition-transform duration-150 hover:-translate-y-1`}
          >
            {item.svg}
          </a>
        ) : (
          <button
            key={item.key}
            type="button"
            aria-label={item.label}
            title={`أضف رابط ${item.label} من الإعدادات`}
            style={item.bgStyle}
            onClick={() =>
              onMissingLink?.(`يمكنك إضافة رابط ${item.label} من لوحة التحكم ← الإعدادات ← واتساب والسوشيال.`)
            }
            className={`${dim} flex items-center justify-center rounded-xl text-white opacity-80 shadow-sm transition-all duration-150 hover:-translate-y-1 hover:opacity-100 cursor-pointer`}
          >
            {item.svg}
          </button>
        ),
      )}
    </div>
  );
};
