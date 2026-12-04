import { NextRequest, NextResponse } from 'next/server';
import { type EmailOtpType } from '@supabase/supabase-js';
import { z } from 'zod';
import { isSameOriginMutation, SessionUser } from '@/lib/auth-session';
import { ensureSupabaseProviderProfile } from '@/lib/marketplace-data';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

const confirmSchema = z.object({
  token_hash: z.string().trim().max(512).optional(),
  type: z.string().trim().max(40).optional(),
  code: z.string().trim().max(512).optional(),
  access_token: z.string().trim().max(4096).optional(),
  refresh_token: z.string().trim().max(1024).optional(),
  next: z.string().trim().max(240).optional(),
});

function getSafeRedirect(next: string | undefined, role: SessionUser['role']): string {
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  if (role === 'provider') return '/dashboard/provider';
  if (role === 'admin') return '/dashboard/admin';
  return '/dashboard/client';
}

export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: 'Supabase authentication is not configured.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid confirmation parameters' },
      { status: 400 }
    );
  }

  const { token_hash, type, code, access_token, refresh_token, next } = parsed.data;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication client unavailable' }, { status: 503 });
  }

  let verifiedUser: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null = null;
  let verificationError: string | null = null;

  if (token_hash && type && ALLOWED_OTP_TYPES.has(type as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash,
      type: type as EmailOtpType,
    });
    if (error || !data.user) {
      verificationError = error?.message || 'Confirmation link is invalid or has expired.';
    } else {
      verifiedUser = data.user;
    }
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      verificationError =
        error?.message ||
        'Confirmation code could not be exchanged in this browser. You can verify using your 6-digit email code or sign in directly.';
    } else {
      verifiedUser = data.user;
    }
  } else if (access_token && refresh_token) {
    const { data, error } = await supabase.auth.setSession({
      access_token,
      refresh_token,
    });
    if (error || !data.user) {
      verificationError = error?.message || 'Session confirmation link has expired.';
    } else {
      verifiedUser = data.user;
    }
  } else {
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      verifiedUser = data.user;
    } else {
      verificationError = 'Missing verification token in confirmation link.';
    }
  }

  if (!verifiedUser) {
    return NextResponse.json(
      { error: verificationError || 'Email confirmation failed.' },
      { status: 400 }
    );
  }

  const confirmedAt =
    (verifiedUser as { email_confirmed_at?: string | null; confirmed_at?: string | null })
      .email_confirmed_at ||
    (verifiedUser as { confirmed_at?: string | null }).confirmed_at;
  if (!confirmedAt) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: 'Your email address has not been verified yet. Enter the 6-digit code sent to your email.' },
      { status: 403 }
    );
  }

  const meta = (verifiedUser.user_metadata ?? {}) as Record<string, string | undefined>;
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('full_name, role, location, is_active')
    .eq('id', verifiedUser.id)
    .maybeSingle();

  if (existingProfile && existingProfile.is_active === false) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: 'This account has been suspended' }, { status: 403 });
  }

  const rawRole = existingProfile?.role || meta.role;
  const role: SessionUser['role'] =
    rawRole === 'provider' || rawRole === 'admin' ? rawRole : 'client';
  const fullName =
    (existingProfile?.full_name as string) ||
    meta.full_name ||
    (verifiedUser.email ? verifiedUser.email.split('@')[0] : 'SkillNest Member');
  const location =
    (existingProfile?.location as string) || meta.location || 'Victoria Island, Lagos';
  const email = (verifiedUser.email ?? '').trim().toLowerCase();

  if (!existingProfile && email) {
    await supabase.from('profiles').upsert({
      id: verifiedUser.id,
      email,
      full_name: fullName,
      phone: meta.phone || '',
      role,
      location,
    });
  }

  if (role === 'provider') {
    await ensureSupabaseProviderProfile({
      userId: verifiedUser.id,
      email,
      phone: meta.phone,
      fullName,
      location,
      businessName: meta.business_name,
      categorySlug: meta.category_slug,
      headline: meta.headline,
      supabaseClient: supabase,
    });
  }

  const sessionUser: SessionUser = {
    id: verifiedUser.id,
    email,
    fullName,
    role,
    location,
  };

  return NextResponse.json({
    ok: true,
    user: sessionUser,
    redirectTo: getSafeRedirect(next, role),
  });
}
