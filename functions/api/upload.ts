interface Env {
  IMGBB_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function isSafeExternalImageUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token.length < 20) {
    return jsonResponse({ error: 'جلسة غير صالحة. يرجى تسجيل الدخول.' }, 401);
  }

  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  const imgbbKey = (env.IMGBB_API_KEY || '').trim();

  if (!supabaseUrl || !supabaseKey) {
    return jsonResponse({ error: 'إعدادات Supabase غير مكتملة على السيرفر.' }, 500);
  }
  if (!imgbbKey) {
    return jsonResponse(
      { error: 'مفتاح IMGBB_API_KEY غير مضاف في إعدادات Cloudflare Secrets.' },
      500,
    );
  }

  // Verify admin/staff session against Supabase RPC
  const verifyRes = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_verify_session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
    },
    body: JSON.stringify({ p_token: token }),
  });

  const verifyJson = (await verifyRes.json().catch(() => null)) as { valid?: boolean } | null;
  if (!verifyRes.ok || !verifyJson?.valid) {
    return jsonResponse({ error: 'غير مصرح لك برفع الصور أو انتهت الجلسة.' }, 401);
  }

  const formData = await request.formData();
  const file = formData.get('image');
  const imageUrlInput = String(formData.get('image_url') || '').trim();

  const imgbbForm = new FormData();
  imgbbForm.append('key', imgbbKey);

  if (file instanceof File) {
    if (file.size > MAX_BYTES) {
      return jsonResponse({ error: 'حجم الصورة يتجاوز الحد المسموح (5 ميجابايت).' }, 400);
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return jsonResponse({ error: 'نوع الصورة غير مدعوم. المسموح: JPG, PNG, WebP, GIF.' }, 400);
    }
    imgbbForm.append('image', file);
  } else if (imageUrlInput) {
    if (!isSafeExternalImageUrl(imageUrlInput)) {
      return jsonResponse({ error: 'رابط الصورة غير صالح أو غير مسموح.' }, 400);
    }
    imgbbForm.append('image', imageUrlInput);
  } else {
    return jsonResponse({ error: 'لم يتم إرسال صورة أو رابط.' }, 400);
  }

  const upRes = await fetch('https://api.imgbb.com/1/upload', {
    method: 'POST',
    body: imgbbForm,
  });

  const upJson = (await upRes.json().catch(() => null)) as {
    success?: boolean;
    error?: { message?: string };
    data?: {
      url?: string;
      display_url?: string;
      thumb?: { url?: string };
      medium?: { url?: string };
    };
  } | null;

  if (!upRes.ok || !upJson?.success || !upJson?.data?.url) {
    return jsonResponse(
      { error: upJson?.error?.message || 'فشل رفع الصورة إلى ImgBB.' },
      502,
    );
  }

  return jsonResponse({
    url: upJson.data.url,
    display_url: upJson.data.display_url || upJson.data.url,
    thumb_url: upJson.data.thumb?.url || upJson.data.url,
    medium_url: upJson.data.medium?.url || upJson.data.display_url || upJson.data.url,
  });
}
