import { safeUrl } from './format';

export const TRENDY_IMAGES = {
  heroCampaign: '/src/assets/images/hero_streetwear_campaign_1798570568047.jpg',
  tshirts: '/src/assets/images/cat_tshirts_trend_1798570568102.jpg',
  sweatshirts: '/src/assets/images/cat_sweatshirts_hoodie_1798570567365.jpg',
  pants: '/src/assets/images/cat_pants_cargo_denim_1798570568312.jpg',
  jacketsShirts: '/src/assets/images/cat_shirts_jackets_1798570568945.jpg',
  shoesAccessories: '/src/assets/images/cat_shoes_accessories_1798570569969.jpg',
} as const;

export const TRENDY_PRESET_LIST = [
  { label: 'حملة ستريت وير', url: TRENDY_IMAGES.heroCampaign },
  { label: 'تيشيرتات أوفر سايز', url: TRENDY_IMAGES.tshirts },
  { label: 'هوديز وسويت شيرتات', url: TRENDY_IMAGES.sweatshirts },
  { label: 'جينز وكارجو', url: TRENDY_IMAGES.pants },
  { label: 'جاكيتات وقمصان', url: TRENDY_IMAGES.jacketsShirts },
  { label: 'سنيكرز وكاب وشنطة', url: TRENDY_IMAGES.shoesAccessories },
];

export interface VisualFrame {
  src: string;
  objectPosition?: string;
  scale?: number;
}

export function getHeroSlideBackground(slideIndex: number, imageUrl?: string): string {
  const safe = safeUrl(imageUrl);
  if (safe) return safe;
  const fallbacks = [
    TRENDY_IMAGES.heroCampaign,
    TRENDY_IMAGES.jacketsShirts,
    TRENDY_IMAGES.sweatshirts,
  ];
  return fallbacks[slideIndex % fallbacks.length];
}

export function getCategoryVisual(slug: string, imageUrl?: string): VisualFrame {
  const safe = safeUrl(imageUrl);
  if (safe) return { src: safe, objectPosition: 'center center', scale: 1 };

  switch (slug) {
    case 'all':
      return { src: TRENDY_IMAGES.heroCampaign, objectPosition: '35% 22%', scale: 1 };
    case 'tshirts':
      return { src: TRENDY_IMAGES.tshirts, objectPosition: 'center center', scale: 1 };
    case 'sweatshirts':
      return { src: TRENDY_IMAGES.sweatshirts, objectPosition: 'center center', scale: 1 };
    case 'pants':
      return { src: TRENDY_IMAGES.pants, objectPosition: 'center center', scale: 1 };
    case 'shirts':
      return { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '85% center', scale: 1.15 };
    case 'jackets':
      return { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '22% center', scale: 1.1 };
    case 'shoes':
      return { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '70% 55%', scale: 1.18 };
    case 'accessories':
      return { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '25% 52%', scale: 1.15 };
    default:
      return { src: TRENDY_IMAGES.heroCampaign, objectPosition: 'center 25%', scale: 1 };
  }
}

export function getProductVisual(
  code?: string,
  categoryName?: string | null,
  imageUrl?: string,
): VisualFrame {
  const safe = safeUrl(imageUrl);
  if (safe) return { src: safe, objectPosition: 'center center', scale: 1 };

  const c = (code ?? '').toUpperCase();
  const byCode: Record<string, VisualFrame> = {
    'MW-P0001': { src: TRENDY_IMAGES.tshirts, objectPosition: '20% center', scale: 1.38 },
    'MW-P0002': { src: TRENDY_IMAGES.tshirts, objectPosition: '82% center', scale: 1.38 },
    'MW-P0003': { src: TRENDY_IMAGES.sweatshirts, objectPosition: '22% 45%', scale: 1.35 },
    'MW-P0004': { src: TRENDY_IMAGES.sweatshirts, objectPosition: '72% 40%', scale: 1.35 },
    'MW-P0005': { src: TRENDY_IMAGES.pants, objectPosition: '82% center', scale: 1.45 },
    'MW-P0006': { src: TRENDY_IMAGES.pants, objectPosition: '18% center', scale: 1.45 },
    'MW-P0007': { src: TRENDY_IMAGES.tshirts, objectPosition: '50% 82%', scale: 1.32 },
    'MW-P0008': { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '88% center', scale: 1.65 },
    'MW-P0009': { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '14% center', scale: 1.65 },
    'MW-P0010': { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '50% center', scale: 1.65 },
    'MW-P0011': { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '72% 52%', scale: 1.55 },
    'MW-P0012': { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '60% 62%', scale: 1.45 },
    'MW-P0013': { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '22% 24%', scale: 1.72 },
    'MW-P0014': { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '20% 78%', scale: 1.72 },
  };
  if (byCode[c]) return byCode[c];

  const cat = (categoryName ?? '').trim();
  if (cat.includes('تيشيرت')) return { src: TRENDY_IMAGES.tshirts, objectPosition: 'center center', scale: 1 };
  if (cat.includes('سويت') || cat.includes('هودي')) return { src: TRENDY_IMAGES.sweatshirts, objectPosition: 'center center', scale: 1 };
  if (cat.includes('بنطلون') || cat.includes('جينز')) return { src: TRENDY_IMAGES.pants, objectPosition: 'center center', scale: 1 };
  if (cat.includes('قميص')) return { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '85% center', scale: 1.35 };
  if (cat.includes('جاكيت')) return { src: TRENDY_IMAGES.jacketsShirts, objectPosition: '20% center', scale: 1.35 };
  if (cat.includes('أحذية') || cat.includes('كوتشي')) return { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '70% 52%', scale: 1.35 };
  if (cat.includes('إكسسوار')) return { src: TRENDY_IMAGES.shoesAccessories, objectPosition: '22% 52%', scale: 1.35 };

  return { src: TRENDY_IMAGES.heroCampaign, objectPosition: 'center 25%', scale: 1 };
}
