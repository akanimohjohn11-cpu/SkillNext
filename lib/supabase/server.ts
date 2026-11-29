import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

export function isSupabaseServerConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}

export async function createServerSupabaseClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    return null;
  }

  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const forwardedProto = headerList.get('x-forwarded-proto') || '';
  const isHttps = forwardedProto.includes('https') || process.env.NODE_ENV === 'production';

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              secure: isHttps || Boolean(options?.secure),
              sameSite: isHttps ? 'none' : (options?.sameSite ?? 'lax'),
              ...(isHttps ? { partitioned: true } : {}),
            })
          );
        } catch {
          // Server Component read-only cookie context
        }
      },
    },
  });
}

/**
 * Implicit-flow client for signup and confirmation resends so email links
 * verify cleanly even when opened in a different tab/browser outside the iframe.
 */
export function createSignupSupabaseClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    return null;
  }
  return createSupabaseClient(config.url, config.anonKey, {
    auth: {
      flowType: 'implicit',
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createServiceRoleSupabaseClient() {
  const config = getSupabasePublicConfig();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!config || !serviceRoleKey) {
    return null;
  }
  return createSupabaseClient(config.url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
