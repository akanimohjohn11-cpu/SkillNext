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
  createServiceRoleSupabaseClient,
  createSignupSupabaseClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';
import { loginSchema, signupSchema } from '@/lib/validators';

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

function isEmailDeliveryError(message?: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('error sending') ||
    lower.includes('smtp') ||
    lower.includes('confirmation email') ||
    lower.includes('mailer')
  );
}

function formatEmailDeliveryError(rawMessage: string, confirmOrigin: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return `Supabase's built-in email limit was reached (2 emails/hour on default SMTP). To continue immediately, turn OFF "Confirm email" in Supabase Dashboard → Authentication → Providers → Email, or configure Custom SMTP and add ${confirmOrigin}/auth/confirm to Redirect URLs.`;
  }
  return `Supabase could not deliver the confirmation email (${rawMessage}). Check Supabase Dashboard → Authentication → URL Configuration (add ${confirmOrigin}/auth/confirm) and Email Provider settings (or turn off "Confirm email" for instant signup).`;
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
    token: z.string().trim().min(6, 'Enter the 6-digit verification code from your email').max(12),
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
      if (supabase) {
      if (data.action === 'login') {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: data.email.trim().toLowerCase(),
          password: data.password,
        });
        if (error || !authData.user) {
          const isUnconfirmed = error?.message?.toLowerCase().includes('email not confirmed');
          return NextResponse.json(
            {
              error: isUnconfirmed
                ? 'Your email has not been confirmed yet. Click the link or enter the 6-digit code from your inbox, or turn off "Confirm email" in Supabase Authentication settings.'
                : error?.message || 'Invalid credentials',
              needsEmailConfirmation: isUnconfirmed,
            },
            { status: 401 }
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
            { error: 'This account has been suspended' },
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
        const providerUpgrade: ProviderUpgradeInput | undefined =
          data.role === 'provider'
            ? {
                fullName: data.fullName,
                phone: data.phone,
                location: data.location,
                businessName: data.businessName,
                categorySlug: data.categorySlug,
                headline: data.headline,
              }
            : undefined;

        const userMeta = {
          full_name: data.fullName.trim(),
          phone: data.phone.trim(),
          role: data.role,
          location: data.location.trim(),
          business_name: data.businessName?.trim(),
          category_slug: data.categorySlug,
          headline: data.headline?.trim(),
        };

        // Optional server-side service role fast path (bypasses email limits if configured)
        const serviceRole = createServiceRoleSupabaseClient();
        if (serviceRole) {
          const { data: adminCreated, error: adminErr } =
            await serviceRole.auth.admin.createUser({
              email: emailLower,
              password: data.password,
              email_confirm: true,
              user_metadata: userMeta,
            });

          if (adminCreated?.user) {
            const { data: signedIn } = await supabase.auth.signInWithPassword({
              email: emailLower,
              password: data.password,
            });
            if (signedIn?.user) {
              const synced = await syncAuthenticatedUserProfile(
                supabase,
                signedIn.user,
                providerUpgrade
              );
              return NextResponse.json(
                { user: synced.user, needsEmailConfirmation: false, redirectTo: nextPath },
                { status: 201 }
              );
            }
          } else if (
            adminErr &&
            (adminErr.message.toLowerCase().includes('already') ||
              adminErr.message.toLowerCase().includes('registered'))
          ) {
            const { data: existingSignIn } = await supabase.auth.signInWithPassword({
              email: emailLower,
              password: data.password,
            });
            if (existingSignIn?.user) {
              const synced = await syncAuthenticatedUserProfile(
                supabase,
                existingSignIn.user,
                providerUpgrade
              );
              return NextResponse.json(
                { user: synced.user, needsEmailConfirmation: false, redirectTo: nextPath },
                { status: 200 }
              );
            }
            return NextResponse.json(
              {
                error:
                  'An account with this email already exists. Please sign in on the Login page or use a different email.',
              },
              { status: 409 }
            );
          }
        }

        const authClient = signupClient || supabase;
        const { data: authData, error } = await authClient.auth.signUp({
          email: emailLower,
          password: data.password,
          options: {
            emailRedirectTo,
            data: userMeta,
          },
        });

        // Handle existing user or silent duplicate (`identities: []` sends 0 emails!)
        const isSilentDuplicate =
          !error &&
          Boolean(authData.user) &&
          Array.isArray(authData.user?.identities) &&
          authData.user.identities.length === 0;
        const isExplicitDuplicate =
          Boolean(error) &&
          (error!.message.toLowerCase().includes('already registered') ||
            error!.message.toLowerCase().includes('already exists'));

        if (isSilentDuplicate || isExplicitDuplicate) {
          const { data: existingLogin, error: loginErr } =
            await supabase.auth.signInWithPassword({
              email: emailLower,
              password: data.password,
            });

          if (existingLogin?.user && !loginErr) {
            const synced = await syncAuthenticatedUserProfile(
              supabase,
              existingLogin.user,
              providerUpgrade
            );
            if (synced.suspended) {
              await supabase.auth.signOut();
              return NextResponse.json(
                { error: 'This account has been suspended' },
                { status: 403 }
              );
            }
            return NextResponse.json(
              { user: synced.user, needsEmailConfirmation: false, redirectTo: nextPath },
              { status: 200 }
            );
          }

          if (loginErr?.message?.toLowerCase().includes('email not confirmed')) {
            const { error: resendErr } = await authClient.auth.resend({
              type: 'signup',
              email: emailLower,
              options: { emailRedirectTo },
            });
            if (resendErr) {
              return NextResponse.json(
                {
                  error: formatEmailDeliveryError(resendErr.message, origin),
                  emailDeliveryBlocked: true,
                  confirmUrlOrigin: origin,
                },
                { status: isEmailDeliveryError(resendErr.message) ? 429 : 400 }
              );
            }
            return NextResponse.json(
              {
                user: {
                  id: authData.user?.id || 'pending-user',
                  email: emailLower,
                  fullName: data.fullName,
                  role: data.role,
                  location: data.location,
                },
                needsEmailConfirmation: true,
                resent: true,
                redirectTo: nextPath,
                confirmUrlOrigin: origin,
              },
              { status: 201 }
            );
          }

          return NextResponse.json(
            {
              error:
                'An account with this email already exists. Please sign in on the Login page with your existing password, or use a different email address.',
            },
            { status: 409 }
          );
        }

        if (error || !authData.user) {
          const rawMsg = error?.message || 'Unable to create account';
          const deliveryBlocked = isEmailDeliveryError(rawMsg);
          return NextResponse.json(
            {
              error: deliveryBlocked ? formatEmailDeliveryError(rawMsg, origin) : rawMsg,
              emailDeliveryBlocked: deliveryBlocked,
              confirmUrlOrigin: origin,
            },
            { status: rawMsg.toLowerCase().includes('rate limit') ? 429 : 400 }
          );
        }

        if (authData.session) {
          // Ensure SSR cookie session is synced when signupClient was used
          await supabase.auth.setSession({
            access_token: authData.session.access_token,
            refresh_token: authData.session.refresh_token,
          });
          const synced = await syncAuthenticatedUserProfile(
            supabase,
            authData.user,
            providerUpgrade
          );
          return NextResponse.json(
            { user: synced.user, needsEmailConfirmation: false, redirectTo: nextPath },
            { status: 201 }
          );
        }

        const user: SessionUser = {
          id: authData.user.id,
          email: emailLower,
          fullName: data.fullName.trim(),
          role: data.role,
          location: data.location.trim(),
        };
        return NextResponse.json(
          {
            user,
            needsEmailConfirmation: true,
            redirectTo: nextPath,
            confirmUrlOrigin: origin,
          },
          { status: 201 }
        );
      }

      if (data.action === 'verify_otp') {
        const { data: verifyData, error } = await supabase.auth.verifyOtp({
          email: data.email.trim().toLowerCase(),
          token: data.token.trim(),
          type: 'signup',
        });

        if (error || !verifyData.user) {
          return NextResponse.json(
            { error: error?.message || 'Verification code is invalid or has expired.' },
            { status: 400 }
          );
        }

        const synced = await syncAuthenticatedUserProfile(supabase, verifyData.user);
        if (synced.suspended) {
          await supabase.auth.signOut();
          return NextResponse.json(
            { error: 'This account has been suspended' },
            { status: 403 }
          );
        }

        return NextResponse.json({
          user: synced.user,
          redirectTo: getSafeNextPath(data.next, synced.user.role),
        });
      }

      if (data.action === 'resend_confirmation') {
        const nextPath = getSafeNextPath(data.next, data.role || 'client');
        const emailRedirectTo = `${origin}/auth/confirm?next=${encodeURIComponent(nextPath)}`;
        const authClient = signupClient || supabase;
        const { error } = await authClient.auth.resend({
          type: 'signup',
          email: data.email.trim().toLowerCase(),
          options: { emailRedirectTo },
        });
        if (error) {
          const deliveryBlocked = isEmailDeliveryError(error.message);
          return NextResponse.json(
            {
              error: deliveryBlocked
                ? formatEmailDeliveryError(error.message, origin)
                : error.message || 'Unable to resend confirmation email',
              emailDeliveryBlocked: deliveryBlocked,
              confirmUrlOrigin: origin,
            },
            { status: error.message.toLowerCase().includes('rate limit') ? 429 : 400 }
          );
        }
        return NextResponse.json({ ok: true, confirmUrlOrigin: origin });
      }
    }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Authentication service connection failed. Please try again.';
      return NextResponse.json(
        { error: `Unable to reach authentication service (${msg}). Please try again.` },
        { status: 502 }
      );
    }
  }

  // Server-backed preview & local session path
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
      { error: 'Email confirmation is only required when Supabase Auth is active.' },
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
      { error: 'An account with this email already exists' },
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
