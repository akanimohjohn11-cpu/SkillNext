'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { Suspense, useState } from 'react';
import { LAGOS_LOCATIONS, SEED_CATEGORIES, SITE_SLIDESHOW_SETS } from '@/lib/constants';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { useAuth } from '@/components/AuthProvider';

function SignupFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get('role') === 'provider' ? 'provider' : 'client';
  const nextUrl = searchParams.get('next');
  const { refreshSession } = useAuth();

  const [role, setRole] = useState<'client' | 'provider'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+234 ');
  const [location, setLocation] = useState('Victoria Island, Lagos');
  const [password, setPassword] = useState('');

  // Provider-only onboarding fields
  const [businessName, setBusinessName] = useState('');
  const [categorySlug, setCategorySlug] = useState(SEED_CATEGORIES[0].slug);
  const [headline, setHeadline] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [emailDeliveryBlocked, setEmailDeliveryBlocked] = useState(false);
  const [confirmOrigin, setConfirmOrigin] = useState('');
  const [notice, setNotice] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [checkingSignIn, setCheckingSignIn] = useState(false);

  const resolveDestination = (userRole: 'client' | 'provider') => {
    if (nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//')) {
      return nextUrl;
    }
    return userRole === 'provider' ? '/dashboard/provider' : '/dashboard/client';
  };

  async function postAuthSession(payload: Record<string, unknown>) {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SkillNestClient',
          },
          body: JSON.stringify(payload),
        });
        const rawText = await res.text();
        let data: Record<string, unknown> = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            if (res.status >= 500 && attempt === 0) {
              await new Promise((r) => setTimeout(r, 1000));
              continue;
            }
            return {
              ok: false,
              status: res.status,
              data: {
                error: `Server returned an unexpected response (${res.status}). Please try again in a moment.`,
              } as Record<string, unknown>,
            };
          }
        }
        if (res.status >= 502 && attempt === 0) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        return { ok: res.ok, status: res.status, data };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Request failed');
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
      }
    }
    throw lastError || new Error('Connection failed');
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setEmailDeliveryBlocked(false);
    setSubmitting(true);

    try {
      const { ok, data } = await postAuthSession({
        action: 'signup',
        fullName,
        email,
        phone,
        password,
        role,
        location,
        businessName: role === 'provider' ? businessName : undefined,
        categorySlug: role === 'provider' ? categorySlug : undefined,
        headline: role === 'provider' ? headline : undefined,
        next: nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : undefined,
      });
      if (data.confirmUrlOrigin) {
        setConfirmOrigin(String(data.confirmUrlOrigin));
      }
      if (!ok) {
        setError(String(data.error || 'Could not create account'));
        if (data.emailDeliveryBlocked) {
          setEmailDeliveryBlocked(true);
        }
      } else if (data.needsEmailConfirmation) {
        setAwaitingConfirmation(true);
        setNotice(
          data.resent
            ? `Your ${role} account is pending email confirmation. We resent the confirmation link and code to ${email}. Check Inbox and Spam, or click "I Confirmed — Sign In Now" once verified.`
            : `We requested a confirmation link and code for ${email}. Click the link in your email (check Inbox & Spam) or enter the 6-digit code below to open your SkillNest ${
                role === 'provider' ? 'provider' : 'client'
              } account.`
        );
      } else {
        await refreshSession();
        router.push(resolveDestination(role));
        router.refresh();
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`Could not reach the SkillNest server${detail}. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpSubmitting(true);
    try {
      const { ok, data } = await postAuthSession({
        action: 'verify_otp',
        email,
        token: otpCode,
        next: nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : undefined,
      });
      if (!ok) {
        setError(String(data.error || 'Invalid or expired verification code'));
      } else {
        await refreshSession();
        router.push(resolveDestination(role));
        router.refresh();
      }
    } catch {
      setError('Connection error while verifying your email code. Please try again.');
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleCheckAndSignIn = async () => {
    setError('');
    setCheckingSignIn(true);
    try {
      const { ok, data } = await postAuthSession({
        action: 'login',
        email,
        password,
        upgradeToProvider:
          role === 'provider'
            ? {
                fullName,
                phone,
                location,
                businessName,
                categorySlug,
                headline,
              }
            : undefined,
      });
      if (!ok) {
        setError(
          String(
            data.error ||
              'Could not sign in yet. Confirm the email link first or turn off "Confirm email" in Supabase Authentication settings.'
          )
        );
      } else {
        await refreshSession();
        router.push(resolveDestination(role));
        router.refresh();
      }
    } catch {
      setError('Connection error while checking account status. Please try again.');
    } finally {
      setCheckingSignIn(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setNotice('');
    setEmailDeliveryBlocked(false);
    try {
      const { ok, data } = await postAuthSession({
        action: 'resend_confirmation',
        email,
        role,
        next: nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : undefined,
      });
      if (data.confirmUrlOrigin) {
        setConfirmOrigin(String(data.confirmUrlOrigin));
      }
      if (!ok) {
        setError(String(data.error || 'Could not resend confirmation email.'));
        if (data.emailDeliveryBlocked) {
          setEmailDeliveryBlocked(true);
        }
      } else {
        setNotice(`Confirmation email resent to ${email}. Check both your Inbox and Spam/Promotions folder.`);
      }
    } catch {
      setError('Connection error while resending confirmation email. Please try again.');
    }
  };

  return (
    <div className="max-w-lg w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Create your SkillNest account
        </h1>
        <p className="text-sm text-slate-300">
          {role === 'client'
            ? 'Browse verified pros, post service requests, and track quotes free.'
            : 'Launch your verified Nigerian practice profile and receive direct client leads.'}
        </p>
      </div>

      {awaitingConfirmation ? (
        <div className="space-y-4">
          {notice && (
            <div className="text-xs font-medium text-[#5EEAD4] bg-teal-500/20 border border-[#14B8A6]/40 rounded-xl p-3.5 leading-relaxed">
              {notice}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-200 mb-1">
                6-Digit Confirmation Code (optional if you click the email link)
              </label>
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit code"
                className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] tabular-nums tracking-wider"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl p-2.5 leading-relaxed">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={otpSubmitting}
              className="w-full py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <MailCheck className="w-4 h-4" aria-hidden="true" />
              {otpSubmitting ? 'Confirming Account...' : 'Verify Email Code'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleCheckAndSignIn}
            disabled={checkingSignIn}
            className="w-full py-2.5 bg-slate-900/85 hover:bg-slate-800 border border-white/20 text-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            {checkingSignIn ? 'Checking Account...' : 'I Confirmed — Sign In & Open Account'}
          </button>

          <div className="bg-slate-900/75 border border-white/10 rounded-xl p-3.5 text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
            <p className="font-semibold text-white">Not seeing the confirmation email?</p>
            <p>
              1. Check your <span className="text-white font-medium">Spam / Junk</span> folder.
            </p>
            <p>
              2. Supabase&apos;s default mailer limits free projects to <span className="text-white font-medium">2 emails/hour</span>. In Supabase Dashboard → <span className="text-white font-medium">Authentication → Providers → Email</span>, you can either configure Custom SMTP or turn <span className="text-white font-medium">Confirm email OFF</span> for instant registration, then click <span className="text-white font-medium">I Confirmed — Sign In &amp; Open Account</span> above.
            </p>
            {confirmOrigin && (
              <p className="text-slate-400 break-all">
                Redirect URL to allowlist in Supabase: <span className="text-slate-200">{confirmOrigin}/auth/confirm</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
            <button
              type="button"
              onClick={handleResend}
              className="font-semibold text-[#5EEAD4] hover:underline"
            >
              Resend confirmation email
            </button>
            <button
              type="button"
              onClick={() => {
                setAwaitingConfirmation(false);
                setError('');
                setEmailDeliveryBlocked(false);
              }}
              className="text-slate-300 hover:text-white"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Separate Client vs Provider Flow Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900/80 border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setRole('client')}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                role === 'client'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              I want to Hire a Pro
            </button>
            <button
              type="button"
              onClick={() => setRole('provider')}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                role === 'provider'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              I am a Service Provider
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Adewale Johnson"
                  className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 803 000 0000"
                  className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.ng"
                  className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Primary Location
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A]"
                >
                  {LAGOS_LOCATIONS.filter((l) => l !== 'All Lagos & Nigeria').map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {role === 'provider' && (
              <div className="pt-3 border-t border-white/10 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1">
                      Studio / Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Eko Precision Works"
                      className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1">
                      Primary Category
                    </label>
                    <select
                      value={categorySlug}
                      onChange={(e) => setCategorySlug(e.target.value)}
                      className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A]"
                    >
                      {SEED_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    Professional Headline
                  </label>
                  <input
                    type="text"
                    required
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g., Certified Hybrid Solar & Inverter Engineer"
                    className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-200 mb-1">
                Password (minimum 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500"
              />
            </div>

            {error && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl p-2.5 leading-relaxed">
                  {error}
                </p>
                {emailDeliveryBlocked && (
                  <button
                    type="button"
                    onClick={() => setAwaitingConfirmation(true)}
                    className="w-full py-2 bg-slate-900/85 hover:bg-slate-800 border border-white/20 text-xs font-semibold text-[#5EEAD4] rounded-xl transition-colors"
                  >
                    Open Verification / Sign-In Check →
                  </button>
                )}
              </div>
            )}
            {notice && (
              <p className="text-xs font-medium text-[#5EEAD4] bg-teal-500/20 border border-[#14B8A6]/40 rounded-xl p-2.5">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Creating Account...'
                : role === 'provider'
                  ? 'Launch Provider Account'
                  : 'Create Free Client Account'}
            </button>
          </form>
        </>
      )}

      <p className="text-xs text-slate-300 text-center">
        By signing up you agree to our{' '}
        <Link href="/legal/terms" className="underline hover:text-white">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" className="underline hover:text-white">
          NDPR Privacy Policy
        </Link>
        .
      </p>

      <p className="text-xs text-center text-slate-300 pt-1 border-t border-white/10">
        Already registered?{' '}
        <Link href="/login" className="font-semibold text-[#5EEAD4] hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[82vh] py-14 px-4 sm:px-6 flex items-center">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.auth}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <div className="relative z-10 w-full">
        <Suspense fallback={<div className="max-w-lg mx-auto h-[520px] bg-slate-950/76 rounded-2xl border border-white/15 animate-pulse" />}>
          <SignupFormContent />
        </Suspense>
      </div>
    </div>
  );
}
