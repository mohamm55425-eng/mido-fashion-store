import type { StoreBootstrap } from '../types/store';
import { callRpc } from './supabase';

const BOOTSTRAP_CACHE_KEY = 'mido_wear_bootstrap_v1';

interface CachedBootstrap {
  version: number;
  savedAt: number;
  data: StoreBootstrap;
}

function readCache(): CachedBootstrap | null {
  try {
    const raw = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedBootstrap;
    if (!parsed || typeof parsed.version !== 'number' || !parsed.data?.settings) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(data: StoreBootstrap): void {
  try {
    const version = Number(data.settings?.catalog_version ?? 1);
    const payload: CachedBootstrap = {
      version,
      savedAt: Date.now(),
      data,
    };
    localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function invalidateCatalogCache(): void {
  try {
    localStorage.removeItem(BOOTSTRAP_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export async function loadStoreBootstrapSmart(
  forceRefresh = false,
): Promise<{ data: StoreBootstrap; fromCache: boolean }> {
  const cached = !forceRefresh ? readCache() : null;

  if (cached) {
    // Lightweight single-number version check to protect free-tier egress
    const remoteVersion = Number(await callRpc<number>('get_catalog_version'));
    if (Number.isFinite(remoteVersion) && remoteVersion === cached.version) {
      return { data: cached.data, fromCache: true };
    }
  }

  const fresh = await callRpc<StoreBootstrap>('get_store_bootstrap');
  if (fresh && fresh.settings) {
    writeCache(fresh);
  }
  return { data: fresh, fromCache: false };
}
