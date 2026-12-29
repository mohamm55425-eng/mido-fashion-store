import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error('إعدادات الاتصال بقاعدة البيانات (Supabase) غير موجودة.');
  }
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 0,
        },
      },
    });
  }
  return client;
}

export async function callRpc<T>(
  fnName: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const sb = getSupabase();
  const { data, error } = await sb.rpc(fnName, params ?? {});
  if (error) {
    throw new Error(error.message || 'تعذر تنفيذ العملية في قاعدة البيانات.');
  }
  return data as T;
}
