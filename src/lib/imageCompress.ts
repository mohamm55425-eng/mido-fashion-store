const MAX_WIDTH = 1200;
const QUALITY = 0.84;

export async function compressImageToWebp(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('الملف المختار ليس صورة صالحة.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 15 ميجابايت قبل الضغط).');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const ratio = bitmap.width > MAX_WIDTH ? MAX_WIDTH / bitmap.width : 1;
    const targetW = Math.max(1, Math.round(bitmap.width * ratio));
    const targetH = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر تجهيز الصورة للضغط.');
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', QUALITY),
    );
    if (!blob) throw new Error('فشل ضغط الصورة.');
    return blob;
  } finally {
    bitmap.close();
  }
}

export interface UploadedImageResult {
  url: string;
  thumb_url: string;
  medium_url: string;
}

export async function uploadImageViaFunction(
  fileOrUrl: File | string,
  sessionToken: string,
): Promise<UploadedImageResult> {
  const form = new FormData();
  if (typeof fileOrUrl === 'string') {
    form.append('image_url', fileOrUrl.trim());
  } else {
    const compressed = await compressImageToWebp(fileOrUrl);
    form.append('image', compressed, `${Date.now()}.webp`);
  }

  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sessionToken}`,
    },
    body: form,
  });

  const data = (await res.json().catch(() => null)) as
    | (UploadedImageResult & { error?: string })
    | null;

  if (!res.ok || !data?.url) {
    throw new Error(
      data?.error ||
        'تعذر رفع الصورة الآن. تأكد من نشر الدالة /api/upload وإضافة IMGBB_API_KEY في Cloudflare، أو الصق رابط الصورة مباشرة.',
    );
  }
  return {
    url: data.url,
    thumb_url: data.thumb_url || data.url,
    medium_url: data.medium_url || data.url,
  };
}
