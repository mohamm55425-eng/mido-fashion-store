// Lazy-loaded SheetJS (xlsx) helpers so the storefront bundle stays small and fast.

export interface CatalogExcelPayloadRow {
  code: string;
  name: string;
  category: string;
  description: string;
  price_before: string | number | null;
  price_after: number;
  cost_price: number;
  size: string;
  color: string;
  stock: number;
  image_1: string;
  image_2: string;
  image_3: string;
  image_4: string;
  thumb_1: string;
  thumb_2: string;
  thumb_3: string;
  thumb_4: string;
  is_trending: boolean;
  is_new: boolean;
  is_visible: boolean;
}

export interface ParsedCatalogExcelResult {
  rows: CatalogExcelPayloadRow[];
  errors: { row: number; error: string }[];
}

const HEADERS_AR = [
  'كود المنتج',
  'اسم المنتج',
  'القسم',
  'الوصف',
  'السعر قبل الخصم',
  'السعر بعد الخصم',
  'سعر التكلفة',
  'المقاس',
  'اللون',
  'المخزون',
  'رابط الصورة 1',
  'رابط الصورة 2',
  'رابط الصورة 3',
  'رابط الصورة 4',
  'ترند',
  'جديد',
  'ظاهر',
];

function parseBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return fallback;
  if (['true', '1', 'yes', 'y', 'نعم', 'ظاهر', 'مفعل', 'صح'].includes(s)) return true;
  if (['false', '0', 'no', 'n', 'لا', 'مخفي', 'موقف', 'خطأ'].includes(s)) return false;
  return fallback;
}

function getField(record: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(record, k) && record[k] !== undefined) {
      return record[k];
    }
  }
  const normalizedMap = new Map<string, unknown>();
  for (const [rk, rv] of Object.entries(record)) {
    normalizedMap.set(rk.trim().toLowerCase(), rv);
  }
  for (const k of keys) {
    const hit = normalizedMap.get(k.trim().toLowerCase());
    if (hit !== undefined) return hit;
  }
  return '';
}

export async function downloadCatalogTemplate(): Promise<void> {
  const XLSX = await import('xlsx');

  const exampleRow: Record<string, string | number> = {
    'كود المنتج': 'MW-P0100',
    'اسم المنتج': 'تيشيرت أوفر سايز قطن ثقيل',
    'القسم': 'تيشيرتات',
    'الوصف': 'خامة قطن 100% مريحة ومناسبة للاستخدام اليومي',
    'السعر قبل الخصم': 450,
    'السعر بعد الخصم': 350,
    'سعر التكلفة': 220,
    'المقاس': 'L',
    'اللون': 'أسود',
    'المخزون': 15,
    'رابط الصورة 1': 'https://i.ibb.co/example/front.jpg',
    'رابط الصورة 2': '',
    'رابط الصورة 3': '',
    'رابط الصورة 4': '',
    'ترند': 'نعم',
    'جديد': 'نعم',
    'ظاهر': 'نعم',
  };

  const wsProducts = XLSX.utils.json_to_sheet([exampleRow], { header: HEADERS_AR });
  wsProducts['!cols'] = HEADERS_AR.map((h) => ({ wch: h.includes('رابط') || h === 'الوصف' ? 28 : Math.max(14, h.length + 4) }));
  wsProducts['!dir'] = 'rtl';

  const instructionsRows = [
    ['العمود', 'مطلوب؟', 'الشرح وطريقة الكتابة'],
    ['كود المنتج', 'اختياري', 'لو كتبت كود موجود سيتم تحديث المنتج؛ ولو تركته فارغاً سيتم توليد كود جديد تلقائياً.'],
    ['اسم المنتج', 'نعم', 'اسم المنتج كما سيظهر للعملاء في المتجر.'],
    ['القسم', 'نعم', 'اسم القسم (مثال: تيشيرتات، سويت شيرتات، بنطلونات). لو القسم غير موجود سيتم إنشاؤه تلقائياً.'],
    ['الوصف', 'اختياري', 'تفاصيل الخامة والقصّة (يمكن كتابة كل ميزة في سطر).'],
    ['السعر قبل الخصم', 'اختياري', 'رقم فقط بدون كلمة ج.م (لإظهار نسبة الخصم).'],
    ['السعر بعد الخصم', 'نعم', 'السعر الفعلي للبيع للعميل (رقم فقط).'],
    ['سعر التكلفة', 'اختياري', 'سري لحساب صافي الأرباح في التقارير (رقم فقط).'],
    ['المقاس', 'نعم', 'مثال: S أو M أو L أو XL أو XXL أو مقاس 42.'],
    ['اللون', 'نعم', 'مثال: أسود، أبيض، بيج، كحلي.'],
    ['المخزون', 'نعم', 'الكمية المتاحة من هذا المقاس واللون (رقم صحيح 0 أو أكثر).'],
    ['رابط الصورة 1 إلى 4', 'اختياري', 'روابط صور مباشرة (HTTPS). لإضافة أكثر من مقاس/لون لنفس المنتج، كرر نفس كود المنتج في صف جديد.'],
    ['ترند / جديد / ظاهر', 'اختياري', 'اكتب: نعم أو لا (أو true / false). الافتراضي لـ ظاهر هو نعم.'],
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet(instructionsRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 70 }];
  wsGuide['!dir'] = 'rtl';

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, wsProducts, 'المنتجات');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'التعليمات');
  XLSX.writeFile(wb, 'mido-wear-products-template.xlsx');
}

export async function exportCatalogBackup(rows: CatalogExcelPayloadRow[]): Promise<void> {
  const XLSX = await import('xlsx');

  const sheetData = rows.map((r) => ({
    'كود المنتج': r.code ?? '',
    'اسم المنتج': r.name ?? '',
    'القسم': r.category ?? '',
    'الوصف': r.description ?? '',
    'السعر قبل الخصم': r.price_before ?? '',
    'السعر بعد الخصم': r.price_after ?? 0,
    'سعر التكلفة': r.cost_price ?? 0,
    'المقاس': r.size ?? '',
    'اللون': r.color ?? '',
    'المخزون': r.stock ?? 0,
    'رابط الصورة 1': r.image_1 ?? '',
    'رابط الصورة 2': r.image_2 ?? '',
    'رابط الصورة 3': r.image_3 ?? '',
    'رابط الصورة 4': r.image_4 ?? '',
    'ترند': r.is_trending ? 'نعم' : 'لا',
    'جديد': r.is_new ? 'نعم' : 'لا',
    'ظاهر': r.is_visible ? 'نعم' : 'لا',
  }));

  const ws = XLSX.utils.json_to_sheet(sheetData, { header: HEADERS_AR });
  ws['!cols'] = HEADERS_AR.map((h) => ({ wch: h.includes('رابط') || h === 'الوصف' ? 30 : Math.max(14, h.length + 4) }));
  ws['!dir'] = 'rtl';

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, 'المنتجات');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `mido-wear-catalog-backup-${stamp}.xlsx`);
}

export async function parseCatalogExcelFile(file: File): Promise<ParsedCatalogExcelResult> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { rows: [], errors: [{ row: 0, error: 'الملف لا يحتوي على أي ورقة عمل.' }] };
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const rows: CatalogExcelPayloadRow[] = [];
  const errors: { row: number; error: string }[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2; // Excel row index (header = row 1)
    const code = String(getField(raw, ['كود المنتج', 'الكود', 'code']) ?? '').trim();
    const name = String(getField(raw, ['اسم المنتج', 'الاسم', 'name']) ?? '').trim();
    const category = String(getField(raw, ['القسم', 'الفئة', 'category']) ?? '').trim();
    const description = String(getField(raw, ['الوصف', 'description']) ?? '').trim();
    const priceBeforeRaw = String(getField(raw, ['السعر قبل الخصم', 'قبل الخصم', 'price_before']) ?? '').trim();
    const priceAfterRaw = String(getField(raw, ['السعر بعد الخصم', 'السعر', 'price_after']) ?? '').trim();
    const costRaw = String(getField(raw, ['سعر التكلفة', 'التكلفة', 'cost_price']) ?? '').trim();
    const size = String(getField(raw, ['المقاس', 'size']) ?? '').trim() || 'مقاس واحد';
    const color = String(getField(raw, ['اللون', 'color']) ?? '').trim() || 'افتراضي';
    const stockRaw = String(getField(raw, ['المخزون', 'الكمية', 'stock']) ?? '').trim();

    // Skip completely empty rows
    if (!code && !name && !priceAfterRaw && !category) return;

    if (!name) {
      errors.push({ row: rowNum, error: 'اسم المنتج مطلوب.' });
    }

    const priceAfter = Number(priceAfterRaw);
    if (priceAfterRaw === '' || !Number.isFinite(priceAfter) || priceAfter < 0) {
      errors.push({ row: rowNum, error: 'السعر بعد الخصم غير صالح.' });
    }

    let priceBefore: number | null = null;
    if (priceBeforeRaw !== '') {
      const parsedBefore = Number(priceBeforeRaw);
      if (!Number.isFinite(parsedBefore) || parsedBefore < 0) {
        errors.push({ row: rowNum, error: 'السعر قبل الخصم يجب أن يكون رقماً.' });
      } else {
        priceBefore = parsedBefore;
      }
    }

    let costPrice = 0;
    if (costRaw !== '') {
      const parsedCost = Number(costRaw);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        errors.push({ row: rowNum, error: 'سعر التكلفة يجب أن يكون رقماً.' });
      } else {
        costPrice = parsedCost;
      }
    }

    let stock = 0;
    if (stockRaw !== '') {
      const parsedStock = Number(stockRaw);
      if (!Number.isFinite(parsedStock) || parsedStock < 0) {
        errors.push({ row: rowNum, error: 'المخزون يجب أن يكون رقماً صحيحاً 0 أو أكثر.' });
      } else {
        stock = Math.floor(parsedStock);
      }
    }

    const img1 = String(getField(raw, ['رابط الصورة 1', 'صورة 1', 'image_1']) ?? '').trim();
    const img2 = String(getField(raw, ['رابط الصورة 2', 'صورة 2', 'image_2']) ?? '').trim();
    const img3 = String(getField(raw, ['رابط الصورة 3', 'صورة 3', 'image_3']) ?? '').trim();
    const img4 = String(getField(raw, ['رابط الصورة 4', 'صورة 4', 'image_4']) ?? '').trim();

    rows.push({
      code,
      name,
      category,
      description,
      price_before: priceBefore,
      price_after: Number.isFinite(priceAfter) ? priceAfter : 0,
      cost_price: costPrice,
      size,
      color,
      stock,
      image_1: img1,
      image_2: img2,
      image_3: img3,
      image_4: img4,
      thumb_1: img1,
      thumb_2: img2,
      thumb_3: img3,
      thumb_4: img4,
      is_trending: parseBool(getField(raw, ['ترند', 'is_trending']), false),
      is_new: parseBool(getField(raw, ['جديد', 'is_new']), false),
      is_visible: parseBool(getField(raw, ['ظاهر', 'is_visible']), true),
    });
  });

  if (rows.length === 0 && errors.length === 0) {
    errors.push({ row: 0, error: 'الملف لا يحتوي على أي صفوف منتجات.' });
  }

  return { rows, errors };
}
