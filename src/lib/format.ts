import type { ThemeColors } from '../types/store';

export const DEFAULT_LOGO_PATH = '/assets/aistudio/________________78d26e13.jpeg';

export const DEFAULT_THEME_COLORS: ThemeColors = {
  primary: '#14162B',
  accent: '#FF5A4E',
  offer: '#FFC83D',
  background: '#F7F5F2',
  surface: '#FFFFFF',
  text: '#14162B',
};

export function safeUrl(raw: string | null | undefined, fallback = ''): string {
  const value = (raw ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (value.startsWith('#')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function normalizeWhatsApp(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (/^01[0125]\d{8}$/.test(digits)) return `2${digits}`;
  if (/^1[0125]\d{8}$/.test(digits)) return `20${digits}`;
  return digits;
}

export function isValidEgyptianPhone(raw: string): boolean {
  let digits = raw.replace(/[^0-9]/g, '');
  if (/^00201[0125]\d{8}$/.test(digits)) digits = `0${digits.slice(4)}`;
  else if (/^201[0125]\d{8}$/.test(digits)) digits = `0${digits.slice(2)}`;
  else if (/^1[0125]\d{8}$/.test(digits)) digits = `0${digits}`;
  return /^01[0125]\d{8}$/.test(digits);
}

export function formatEGP(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '0 ج.م';
  return `${num.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`;
}

export function applyThemeColors(colors: Partial<ThemeColors> | undefined): void {
  const merged: ThemeColors = { ...DEFAULT_THEME_COLORS, ...(colors ?? {}) };
  const root = document.documentElement;
  const isHex = (v: string) => /^#[0-9a-fA-F]{3,8}$/.test(v.trim());
  if (isHex(merged.primary)) root.style.setProperty('--mw-primary', merged.primary);
  if (isHex(merged.accent)) root.style.setProperty('--mw-accent', merged.accent);
  if (isHex(merged.offer)) root.style.setProperty('--mw-offer', merged.offer);
  if (isHex(merged.background)) root.style.setProperty('--mw-bg', merged.background);
  if (isHex(merged.surface)) root.style.setProperty('--mw-surface', merged.surface);
  if (isHex(merged.text)) root.style.setProperty('--mw-text', merged.text);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme && isHex(merged.primary)) {
    metaTheme.setAttribute('content', merged.primary);
  }
}

export function extractErrorMessage(err: unknown): string {
  if (!err) return 'حدث خطأ غير متوقع.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message || 'حدث خطأ غير متوقع.';
  if (typeof err === 'object' && err !== null) {
    const obj = err as { message?: string; details?: string; hint?: string };
    if (obj.message) return obj.message;
    if (obj.details) return obj.details;
  }
  return 'تعذر تنفيذ الطلب. حاول مرة أخرى.';
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const normalized = normalizeWhatsApp(phone);
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
