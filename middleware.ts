import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  // If Supabase Site URL falls back to '/', forward verification parameters straight to /auth/confirm
  if (request.nextUrl.pathname === '/') {
    const hasTokenHash =
      request.nextUrl.searchParams.has('token_hash') &&
      request.nextUrl.searchParams.has('type');
    const hasCode = request.nextUrl.searchParams.has('code');

    if (hasTokenHash || hasCode) {
      const confirmUrl = request.nextUrl.clone();
      confirmUrl.pathname = '/auth/confirm';
      return NextResponse.redirect(confirmUrl);
    }
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
