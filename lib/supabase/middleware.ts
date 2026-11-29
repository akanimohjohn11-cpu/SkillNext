import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const config = getSupabasePublicConfig();
  if (!config) {
    return supabaseResponse;
  }

  const isHttps =
    request.headers.get('x-forwarded-proto')?.includes('https') ||
    request.nextUrl.protocol === 'https:' ||
    process.env.NODE_ENV === 'production';

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            secure: isHttps || Boolean(options?.secure),
            sameSite: isHttps ? 'none' : (options?.sameSite ?? 'lax'),
            ...(isHttps ? { partitioned: true } : {}),
          })
        );
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch {
    // Allow request to proceed even if upstream Supabase auth check transiently fails
  }
  return supabaseResponse;
}
