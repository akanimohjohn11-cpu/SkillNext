import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getClearSessionCookieConfig,
  getCurrentSessionUser,
  getSessionCookieConfig,
  hashPassword,
  isSameOriginMutation,
  SessionUser,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth-session';
import { GENERATED_IMAGES } from '@/lib/constants';
import { generateId, getStore } from '@/lib/marketplace-store';
import { ensureSupabaseProviderProfileWithError } from '@/lib/marketplace-data';
import {
  createServerSupabaseClient,
  createSignupSupabaseClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { loginSchema, signupSchema } from '@/lib/validators';

const RESEND_COOLDOWN_SECONDS = 60;
const SIGNUP_DEDUPE_WINDOW_MS = 5000;

const globalAuthGuards = globalThis as unknown as {
  __skillnestRecentSignups?: Map<string, number>;
  __skillnestResendCooldowns?: Map<string, number>;
};

function getRecentSignupsMap(): Map<string, number> {
  if (!globalAuthGuards.__skillnestRecentSignups) {
    globalAuthGuards.__skillnestRecentSignups = new Map();
  }
  return globalAuthGuards.__skillnestRecentSignups;
}

function getResendCooldownsMap(): Map<string, number> {
  if (!globalAuthGuards.__skillnestResendCooldowns) {
    globalAuthGuards.__skillnestResendCooldowns = new Map();
  }
  return globalAuthGuards.__skillnestResendCooldowns;
}

function getSafeNextPath(next: unknown, role: SessionUser['role']): string {
  if (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  if (role === 'provider') return '/dashboard/provider';
  if (role === 'admin') return '/dashboard/admin';
  return '/dashboard/client';
}

function getRequestOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.headers.get('host')?.split(',')[0]?.trim();
  if (host) {
    const isLocal =
      host.startsWith('localhost') ||
      host.startsWith('127.0.0.1') ||
      host.startsWith('0.0.0.0');
    const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto = forwardedProto || (isLocal ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

function extractRetryAfterSeconds(message?: string | null): number | null {
  if (!message) return null;
  const match = message.match(/after\s+(\d+)\s*seconds?/i);
  if (match && match[1]) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function isRateLimitError(message?: string | null, code?: string | null): boolean {
  const lower = (message || '').toLowerCase();
  const codeLower = (code || '').toLowerCase();
  return (
    codeLower.includes('rate_limit') ||
    lower.includes('rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('only request this after') ||
    lower.includes('too many requests')
  );
}

function isEmailDeliveryError(message?: string | null, code?: string | null): boolean {
  if (isRateLimitError(message, code)) return true;
  const lower = (message || '').toLowerCase();
  return (
    lower.includes('error sending') ||
    lower.includes('smtp') ||
    lower.includes('confirmation email') ||
    lower.includes('mailer')
  );
}

function formatEmailDeliveryError(
  rawMessage: string,
  code?: string | null
): { message: string; retryAfterSeconds?: number; errorCode: string } {
  const lower = rawMessage.toLowerCase();
  const retrySec = extractRetryAfterSeconds(rawMessage);

  if (retrySec) {
    return {
      message: `Please wait ${retrySec} seconds before requesting another 6-digit verification code.`,
      retryAfterSeconds: retrySec,
      errorCode: 'rate_limited',
    };
  }

  if (isRateLimitError(rawMessage, code) || lower.includes('over_email_send_rate_limit')) {
    return {
      message:
        'Email sending rate limit reached. If you are using Supabase default SMTP (2 emails/hour), configure Custom SMTP in Supabase Dashboard → Project Settings → Authentication → SMTP Settings, or wait before retrying.',
      retryAfterSeconds: 120,
      errorCode: 'rate_limited',
    };
  }

  return {
    message: `Could not deliver the 6-digit verification email (${rawMessage}). Verify your Custom SMTP settings in Supabase Dashboard → Authentication → SMTP Settings.`,
    errorCode: 'email_delivery_failed',
  };
}

function isUserVerified(user: {
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
}): boolean {
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

interface ProviderUpgradeInput {
  fullName?: string;
  phone?: string;
  location?: string;
  businessName?: string;
  categorySlug?: string;
  headline?: string;
}

async function syncAuthenticatedUserProfile(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  authUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
  providerUpgrade?: ProviderUpgradeInput
): Promise<{
  user: SessionUser;
  suspended: boolean;
  permissionDenied?: boolean;
  providerError?: string;
}> {
  const meta = (authUser.user_metadata ?? {}) as Record<string, string | undefined>;
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, location, is_active')
    .eq('id', authUser.id)
    .maybeSingle();

  if (profile && profile.is_active === false) {
    return {
      suspended: true,
      user: {
        id: authUser.id,
        email: authUser.email ?? '',
        fullName: String(profile.full_name || meta.full_name || 'SkillNest Member'),
        role: (profile.role as SessionUser['role']) || 'client',
        location: String(profile.location || meta.location || 'Lagos'),
      },
    };
  }

  const rawRole = profile?.role || meta.role;
  let role: SessionUser['role'] =
    rawRole === 'provider' || rawRole === 'admin' ? rawRole : 'client';
  if (providerUpgrade && role === 'client') {
    role = 'provider';
  }

  const fullName =
    providerUpgrade?.fullName?.trim() ||
    (profile?.full_name as string) ||
    meta.full_name ||
    (authUser.email ? authUser.email.split('@')[0] : 'SkillNest Member');
  const location =
    providerUpgrade?.location?.trim() ||
    (profile?.location as string) ||
    meta.location ||
    'Victoria Island, Lagos';
  const email = (authUser.email ?? '').trim().toLowerCase();

  if (providerUpgrade) {
    try {
      await supabase.auth.updateUser({
        data: {
          role: 'provider',
          full_name: fullName,
          location,
          ...(providerUpgrade.phone?.trim() ? { phone: providerUpgrade.phone.trim() } : {}),
          ...(providerUpgrade.businessName ? { business_name: providerUpgrade.businessName } : {}),
          ...(providerUpgrade.categorySlug ? { category_slug: providerUpgrade.categorySlug } : {}),
          ...(providerUpgrade.headline ? { headline: providerUpgrade.headline } : {}),
        },
      });
    } catch {
      // Non-fatal if metadata update fails while profile table update succeeds
    }
  }

  try {
    if (!profile && email) {
      await supabase.from('profiles').upsert({
        id: authUser.id,
        email,
        full_name: fullName,
        phone: providerUpgrade?.phone?.trim() || meta.phone || '',
        role,
        location,
      });
    } else if (providerUpgrade && profile && profile.role === 'client') {
      await supabase
        .from('profiles')
        .update({
          role: 'provider',
          full_name: fullName,
          location,
          ...(providerUpgrade.phone?.trim() ? { phone: providerUpgrade.phone.trim() } : {}),
        })
        .eq('id', authUser.id);
    }
  } catch {
    // Profile table sync errors are handled gracefully below
  }

  let permissionDenied = false;
  let providerError: string | undefined;

  if (role === 'provider') {
    const result = await ensureSupabaseProviderProfileWithError({
      userId: authUser.id,
      email,
      phone: providerUpgrade?.phone?.trim() || meta.phone,
      fullName,
      location,
      businessName: providerUpgrade?.businessName || meta.business_name,
      categorySlug: providerUpgrade?.categorySlug || meta.category_slug,
      headline: providerUpgrade?.headline || meta.headline,
      supabaseClient: supabase,
    });
    if (!result.provider) {
      permissionDenied = Boolean(result.permissionDenied);
      providerError = result.error;
    }
  }

  return {
    suspended: false,
    permissionDenied,
    providerError,
    user: {
      id: authUser.id,
      email,
      fullName,
      role,
      location,
    },
  };
}

const providerUpgradeSchema = z
  .object({
    fullName: z.string().max(100).optional(),
    phone: z.string().max(20).optional(),
    location: z.string().max(100).optional(),
    businessName: z.string().max(120).optional(),
    categorySlug: z.string().max(60).optional(),
    headline: z.string().max(140).optional(),
  })
  .optional();

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('login'),
    email: loginSchema.shape.email,
    password: loginSchema.shape.password,
    upgradeToProvider: providerUpgradeSchema,
  }),
  z.object({
    action: z.literal('signup'),
    fullName: signupSchema.shape.fullName,
    email: signupSchema.shape.email,
    phone: signupSchema.shape.phone,
    password: signupSchema.shape.password,
    role: signupSchema.shape.role,
    location: signupSchema.shape.location,
    businessName: signupSchema.shape.businessName,
    categorySlug: signupSchema.shape.categorySlug,
    headline: signupSchema.shape.headline,
    next: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal('verify_otp'),
    email: loginSchema.shape.email,
    token: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter the exact 6-digit numeric verification code from your email'),
    next: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal('resend_confirmation'),
    email: loginSchema.shape.email,
    role: z.enum(['client', 'provider']).optional(),
    next: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal('preview_role'),
    role: z.enum(['client', 'provider']),
  }),
]);

export async function GET() {
  const user = await getCurrentSessionUser();
  return NextResponse.json({
    user,
    supabaseConfigured: isSupabaseServerConfigured(),
  });
}

export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const store = getStore();
  const origin = getRequestOrigin(req);

  // Supabase Auth path when configured
  if (isSupabaseServerConfigured() && data.action !== 'preview_role') {
    try {
      const supabase = await createServerSupabaseClient();
      const signupClient = createSignupSupabaseClient();
      if (!supabase) {
        return NextResponse.json(
          { error: 'Authentication service client is unavailable. Please try again.' },
          { status: 503 }
        );
      }

      if (data.action === 'login') {
        const emailLower = data.email.trim().toLowerCase();
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: emailLower,
          password: data.password,
        });

        if (error || !authData.user) {
          const rawMsg = error?.message || '';
          const isUnconfirmed =
            rawMsg.toLowerCase().includes('email not confirmed') ||
            error?.code === 'email_not_confirmed';
          if (isUnconfirmed) {
            return NextResponse.json(
              {
                error:
                  'Your email address has not been verified yet. Enter the 6-digit verification code sent to your inbox.',
                errorCode: 'email_not_confirmed',
                needsEmailConfirmation: true,
                email: emailLower,
              },
              { status: 403 }
            );
          }

          return NextResponse.json(
            {
              error:
                rawMsg.toLowerCase().includes('invalid login credentials')
                  ? 'Incorrect email or password.'
                  : rawMsg || 'Invalid credentials',
              errorCode: 'invalid_credentials',
            },
            { status: 401 }
          );
        }

        if (!isUserVerified(authData.user)) {
          await supabase.auth.signOut();
          return NextResponse.json(
            {
              error:
                'Your email address must be verified with the 6-digit OTP code before signing in.',
              errorCode: 'email_not_confirmed',
              needsEmailConfirmation: true,
              email: emailLower,
            },
            { status: 403 }
          );
        }

        const synced = await syncAuthenticatedUserProfile(
          supabase,
          authData.user,
          data.upgradeToProvider
        );
        if (synced.suspended) {
          await supabase.auth.signOut();
          return NextResponse.json(
            { error: 'This account has been suspended', errorCode: 'account_suspended' },
            { status: 403 }
          );
        }

        return NextResponse.json({
          user: synced.user,
          redirectTo: getSafeNextPath(undefined, synced.user.role),
        });
      }

      if (data.action === 'signup') {
        const emailLower = data.email.trim().toLowerCase();
        const nextPath = getSafeNextPath(data.next, data.role);
        const emailRedirectTo = `${origin}/auth/confirm?next=${encodeURIComponent(nextPath)}`;

        // Deduplicate rapid double-clicks / duplicate signup requests within 5 seconds
        const recentSignups = getRecentSignupsMap();
        const now = Date.now();
        const lastSignupAt = recentSignups.get(emailLower);
        if (lastSignupAt && now - lastSignupAt < SIGNUP_DEDUPE_WINDOW_MS) {
          return NextResponse.json(
            {
              error:
                'A signup request for this email is already being processed. Please check your inbox for the 6-digit code.',
              errorCode: 'duplicate_request',
            },
            { status: 429 }
          );
        }
        recentSignups.set(emailLower, now);

        const userMeta = {
          full_name: data.fullName.trim(),
          phone: data.phone.trim(),
          role: data.role,
          location: data.location.trim(),
          business_name: data.businessName?.trim(),
          category_slug: data.categorySlug,
          headline: data.headline?.trim(),
        };

        // Always register through Supabase Auth signUp() so 6-digit OTP email verification is enforced
        const authClient = signupClient || supabase;
        const { data: authData, error } = await authClient.auth.signUp({
          email: emailLower,
          password: data.password,
          options: {
            emailRedirectTo,
            data: userMeta,
          },
        });

        // When email confirmation is ON, Supabase returns identities: [] for already-verified emails
        const isSilentDuplicate =
          !error &&
          Boolean(authData.user) &&
          Array.isArray(authData.user?.identities) &&
          authData.user.identities.length === 0;
        const isExplicitDuplicate =
          Boolean(error) &&
          (error!.code === 'user_already_exists' ||
            error!.message.toLowerCase().includes('already registered') ||
            error!.message.toLowerCase().includes('already exists'));

        if (isSilentDuplicate || isExplicitDuplicate) {
          recentSignups.delete(emailLower);
          return NextResponse.json(
            {
              error:
                'This email address is already registered. Please sign in on the Login page, or verify your email if you have not entered your 6-digit code yet.',
              errorCode: 'email_already_registered',
            },
            { status: 409 }
          );
        }

        if (error || !authData.user) {
          recentSignups.delete(emailLower);
          const rawMsg = error?.message || 'Unable to create account';
          if (isEmailDeliveryError(rawMsg, error?.code)) {
            const formatted = formatEmailDeliveryError(rawMsg, error?.code);
            return NextResponse.json(
              {
                error: formatted.message,
                errorCode: formatted.errorCode,
                emailDeliveryBlocked: true,
                retryAfterSeconds: formatted.retryAfterSeconds,
              },
              { status: isRateLimitError(rawMsg, error?.code) ? 429 : 400 }
            );
          }

          return NextResponse.json(
            { error: rawMsg, errorCode: 'signup_failed' },
            { status: 400 }
          );
        }

        // Only allow immediate session if Supabase actually returned a confirmed session
        // (If "Confirm email" is enabled in Supabase, authData.session is null until verifyOtp runs)
        if (authData.session && isUserVerified(authData.user)) {
          await supabase.auth.setSession({
            access_token: authData.session.access_token,
            refresh_token: authData.session.refresh_token,
          });
          const synced = await syncAuthenticatedUserProfile(
            supabase,
            authData.user,
            data.role === 'provider'
              ? {
                  fullName: data.fullName,
                  phone: data.phone,
                  location: data.location,
                  businessName: data.businessName,
                  categorySlug: data.categorySlug,
                  headline: data.headline,
                }
              : undefined
          );
          return NextResponse.json(
            { user: synced.user, needsEmailConfirmation: false, redirectTo: nextPath },
            { status: 201 }
          );
        }

        // Record initial resend cooldown since signUp just triggered the 6-digit OTP email
        getResendCooldownsMap().set(emailLower, Date.now());

        const pendingUser: SessionUser = {
          id: authData.user.id,
          email: emailLower,
          fullName: data.fullName.trim(),
          role: data.role,
          location: data.location.trim(),
        };

        return NextResponse.json(
          {
            user: pendingUser,
            needsEmailConfirmation: true,
            retryAfterSeconds: RESEND_COOLDOWN_SECONDS,
            redirectTo: nextPath,
            confirmUrlOrigin: origin,
          },
          { status: 201 }
        );
      }

      if (data.action === 'verify_otp') {
        const emailLower = data.email.trim().toLowerCase();
        const { data: verifyData, error } = await supabase.auth.verifyOtp({
          email: emailLower,
          token: data.token.trim(),
          type: 'signup',
        });

        if (error || !verifyData.user) {
          const rawMsg = error?.message || '';
          const lower = rawMsg.toLowerCase();
          const code = error?.code || '';

          if (code === 'otp_expired' || lower.includes('expired')) {
            return NextResponse.json(
              {
                error:
                  'This 6-digit verification code is invalid or has expired. Request a fresh code below.',
                errorCode: 'otp_expired',
              },
              { status: 400 }
            );
          }

          if (isRateLimitError(rawMsg, code)) {
            return NextResponse.json(
              {
                error: 'Too many verification attempts. Please wait a minute before trying again.',
                errorCode: 'rate_limited',
                retryAfterSeconds: extractRetryAfterSeconds(rawMsg) || 60,
              },
              { status: 429 }
            );
          }

          return NextResponse.json(
            {
              error:
                'That 6-digit code is incorrect or has expired. Check the latest email from SkillNest or request a new code.',
              errorCode: 'otp_invalid',
            },
            { status: 400 }
          );
        }

        if (!isUserVerified(verifyData.user)) {
          await supabase.auth.signOut();
          return NextResponse.json(
            {
              error: 'Verification did not confirm your email address. Please request a new 6-digit code.',
              errorCode: 'otp_invalid',
            },
            { status: 400 }
          );
        }

        if (verifyData.session) {
          await supabase.auth.setSession({
            access_token: verifyData.session.access_token,
            refresh_token: verifyData.session.refresh_token,
          });
        }

        const synced = await syncAuthenticatedUserProfile(supabase, verifyData.user);
        if (synced.suspended) {
          await supabase.auth.signOut();
          return NextResponse.json(
            { error: 'This account has been suspended', errorCode: 'account_suspended' },
            { status: 403 }
          );
        }

        getRecentSignupsMap().delete(emailLower);
        getResendCooldownsMap().delete(emailLower);

        return NextResponse.json({
          verified: true,
          user: synced.user,
          redirectTo: getSafeNextPath(data.next, synced.user.role),
        });
      }

      if (data.action === 'resend_confirmation') {
        const emailLower = data.email.trim().toLowerCase();
        const cooldowns = getResendCooldownsMap();
        const lastSentAt = cooldowns.get(emailLower);
        const now = Date.now();
        if (lastSentAt) {
          const elapsedSec = Math.floor((now - lastSentAt) / 1000);
          if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
            const waitSec = RESEND_COOLDOWN_SECONDS - elapsedSec;
            return NextResponse.json(
              {
                error: `Please wait ${waitSec} seconds before requesting another 6-digit code.`,
                errorCode: 'rate_limited',
                retryAfterSeconds: waitSec,
              },
              { status: 429 }
            );
          }
        }

        const nextPath = getSafeNextPath(data.next, data.role || 'client');
        const emailRedirectTo = `${origin}/auth/confirm?next=${encodeURIComponent(nextPath)}`;
        const authClient = signupClient || supabase;
        const { error } = await authClient.auth.resend({
          type: 'signup',
          email: emailLower,
          options: { emailRedirectTo },
        });

        if (error) {
          if (isEmailDeliveryError(error.message, error.code)) {
            const formatted = formatEmailDeliveryError(error.message, error.code);
            return NextResponse.json(
              {
                error: formatted.message,
                errorCode: formatted.errorCode,
                emailDeliveryBlocked: true,
                retryAfterSeconds: formatted.retryAfterSeconds,
              },
              { status: isRateLimitError(error.message, error.code) ? 429 : 400 }
            );
          }

          return NextResponse.json(
            { error: error.message || 'Unable to resend verification code', errorCode: 'resend_failed' },
            { status: 400 }
          );
        }

        cooldowns.set(emailLower, now);
        return NextResponse.json({
          ok: true,
          retryAfterSeconds: RESEND_COOLDOWN_SECONDS,
          confirmUrlOrigin: origin,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Authentication service connection failed. Please try again.';
      return NextResponse.json(
        {
          error: `Network error reaching authentication service (${msg}). Please check your connection and try again.`,
          errorCode: 'network_error',
        },
        { status: 502 }
      );
    }
  }

  // Server-backed preview & local session path (only when Supabase env vars are not configured)
  if (data.action === 'preview_role') {
    if (isSupabaseServerConfigured()) {
      return NextResponse.json(
        { error: 'Quick preview sign-in is disabled when production Supabase is active' },
        { status: 403 }
      );
    }
    const targetEmail =
      data.role === 'client'
        ? 'tunde.balogun@skillnest.ng'
        : 'amara.okafor@skillnest.ng';
    const record = store.users.find((u) => u.user.email === targetEmail);
    if (!record) {
      return NextResponse.json({ error: 'Account unavailable' }, { status: 404 });
    }
    const sessionUser: SessionUser = {
      id: record.user.id,
      email: record.user.email,
      fullName: record.user.fullName,
      role: record.user.role,
      location: record.user.location,
    };
    const token = signSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(getSessionCookieConfig(token, req));
    return res;
  }

  if (data.action === 'verify_otp' || data.action === 'resend_confirmation') {
    return NextResponse.json(
      { error: 'Email OTP verification requires Supabase Auth to be configured.' },
      { status: 400 }
    );
  }

  if (data.action === 'login') {
    const emailLower = data.email.trim().toLowerCase();
    const record = store.users.find((u) => u.user.email.toLowerCase() === emailLower);
    if (!record || record.user.role === 'admin' || !verifyPassword(data.password, record.passwordHash)) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }
    if (!record.user.isActive) {
      return NextResponse.json({ error: 'This account has been suspended' }, { status: 403 });
    }
    const sessionUser: SessionUser = {
      id: record.user.id,
      email: record.user.email,
      fullName: record.user.fullName,
      role: record.user.role,
      location: record.user.location,
    };
    const token = signSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(getSessionCookieConfig(token, req));
    return res;
  }

  // Signup (local fallback mode)
  const emailLower = data.email.trim().toLowerCase();
  if (store.users.some((u) => u.user.email.toLowerCase() === emailLower)) {
    return NextResponse.json(
      { error: 'An account with this email already exists', errorCode: 'email_already_registered' },
      { status: 409 }
    );
  }

  const userId = generateId(`user-${data.role}`);
  const newUser = {
    id: userId,
    email: emailLower,
    fullName: data.fullName.trim(),
    phone: data.phone.trim(),
    role: data.role,
    location: data.location.trim(),
    createdAt: new Date().toISOString(),
    isActive: true,
    avatarUrl: data.role === 'provider' ? GENERATED_IMAGES.techPortrait : undefined,
  };

  store.users.push({
    user: newUser,
    passwordHash: hashPassword(data.password),
  });

  if (data.role === 'provider') {
    const category =
      store.categories.find((c) => c.slug === data.categorySlug) || store.categories[1];
    store.providers.unshift({
      id: generateId('prov'),
      userId,
      fullName: newUser.fullName,
      businessName: data.businessName?.trim() || `${newUser.fullName} Studio`,
      headline: data.headline?.trim() || `Verified ${category.name} Specialist in ${newUser.location}`,
      bio: `Independent ${category.name.toLowerCase()} professional serving clients across ${newUser.location}. Reach out with your project brief for a clear scope and Naira estimate.`,
      categorySlug: category.slug,
      categoryName: category.name,
      skills: [category.name, 'Consultation', 'Project Delivery'],
      location: newUser.location,
      serviceAreas: [newUser.location],
      avatarUrl: GENERATED_IMAGES.techPortrait,
      startingPriceNgn: 50000,
      yearsExperience: 3,
      responseTime: 'Within 3 hours',
      completedJobs: 0,
      ratingAvg: 5.0,
      reviewCount: 0,
      verificationStatus: 'unverified',
      cacRegistered: false,
      ninVerified: false,
      isFeatured: false,
      services: [
        {
          id: generateId('srv'),
          providerId: '',
          title: `${category.name} Discovery Consultation`,
          description: 'Initial site or project assessment and written Naira quotation.',
          priceNgn: 50000,
          priceUnit: 'fixed',
          deliveryEstimate: '48 hours',
        },
      ],
      portfolio: [],
      reviews: [],
      createdAt: new Date().toISOString(),
    });
    store.providers[0].services[0].providerId = store.providers[0].id;
  }

  const sessionUser: SessionUser = {
    id: newUser.id,
    email: newUser.email,
    fullName: newUser.fullName,
    role: newUser.role,
    location: newUser.location,
  };
  const token = signSessionToken(sessionUser);
  const res = NextResponse.json({ user: sessionUser }, { status: 201 });
  res.cookies.set(getSessionCookieConfig(token, req));
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase?.auth.signOut();
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(getClearSessionCookieConfig(req));
  return res;
}
