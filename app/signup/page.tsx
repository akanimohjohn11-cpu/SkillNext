'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { Suspense, useRef, useState } from 'react';
import { LAGOS_LOCATIONS, SEED_CATEGORIES, SITE_SLIDESHOW_SETS } from '@/lib/constants';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { useAuth } from '@/components/AuthProvider';
import { OtpVerificationPanel } from '@/components/OtpVerificationPanel';
import { PasswordInput } from '@/components/PasswordInput';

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
  const [errorCode, setErrorCode] = useState('');
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [initialCooldown, setInitialCooldown] = useState(60);
  const [otpNotice, setOtpNotice] = useState('');

  const signupLockRef = useRef(false);

  const resolveDestination = (userRole: 'client' | 'provider') => {
    if (nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//')) {
      return nextUrl;
    }
    return userRole === 'provider' ? '/dashboard/provider' : '/dashboard/client';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signupLockRef.current || submitting) return;

    signupLockRef.current = true;
    setError('');
    setErrorCode('');
    setOtpNotice('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({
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
        }),
      });

      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          setError(`Unexpected server response (${res.status}). Please try again.`);
          return;
        }
      }

      if (!res.ok) {
        setError(String(data.error || 'Could not create account'));
        setErrorCode(String(data.errorCode || ''));
        return;
      }

      if (data.needsEmailConfirmation) {
        const cooldownSec =
          typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0
            ? Number(data.retryAfterSeconds)
            : 60;
        setInitialCooldown(cooldownSec);
        setOtpNotice(
          `A 6-digit verification code has been sent to ${email.trim().toLowerCase()}. Enter it below to verify your email and unlock your ${
            role === 'provider' ? 'Provider Studio' : 'Client'
          } account.`
        );
        setAwaitingOtp(true);
        return;
      }

      // Only happens in local preview mode (when Supabase env is unset)
      await refreshSession();
      router.push(resolveDestination(role));
      router.refresh();
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`Network error while creating your account${detail}. Check your connection and try again.`);
      setErrorCode('network_error');
    } finally {
      signupLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (awaitingOtp) {
    return (
      <div className="max-w-lg w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <OtpVerificationPanel
          initialEmail={email.trim().toLowerCase()}
          role={role}
          nextUrl={nextUrl}
          initialCooldownSeconds={initialCooldown}
          initialNotice={otpNotice}
          onChangeEmail={() => {
            setAwaitingOtp(false);
            setError('');
            setErrorCode('');
            setOtpNotice('');
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-lg w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Create your SkillNest account
        </h1>
        <p className="text-sm text-slate-300">
          {role === 'client'
            ? 'Browse verified pros, post service requests, and verify your email with a 6-digit OTP.'
            : 'Launch your verified Nigerian practice profile and verify your email with a 6-digit OTP.'}
        </p>
      </div>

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
          <label
            htmlFor="signup-password-input"
            className="block text-xs font-medium text-slate-200 mb-1"
          >
            Password (minimum 6 characters)
          </label>
          <PasswordInput
            id="signup-password-input"
            required
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a secure password"
            className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#14B8A6]"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="space-y-2 text-xs font-medium text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl p-3 leading-relaxed"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
              <span>{error}</span>
            </div>
            {errorCode === 'email_already_registered' && (
              <div className="flex flex-wrap items-center gap-3 pt-1 pl-6">
                <Link href="/login" className="font-semibold text-[#5EEAD4] hover:underline">
                  Sign In instead →
                </Link>
                <Link
                  href={`/verify-otp?email=${encodeURIComponent(email.trim().toLowerCase())}&role=${role}`}
                  className="font-semibold text-amber-200 hover:underline"
                >
                  Have a 6-digit OTP code? Verify here →
                </Link>
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
        >
          {submitting
            ? 'Creating Account & Sending 6-Digit Code...'
            : role === 'provider'
              ? 'Launch Provider Account'
              : 'Create Free Client Account'}
        </button>
      </form>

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
