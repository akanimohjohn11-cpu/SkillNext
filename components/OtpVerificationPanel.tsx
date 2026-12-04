'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';

interface OtpVerificationPanelProps {
  initialEmail?: string;
  allowEmailEdit?: boolean;
  role?: 'client' | 'provider';
  nextUrl?: string | null;
  initialCooldownSeconds?: number;
  initialNotice?: string;
  onChangeEmail?: () => void;
}

function getSafeRedirect(target: unknown, role: 'client' | 'provider'): string {
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target;
  }
  return role === 'provider' ? '/dashboard/provider' : '/dashboard/client';
}

export function OtpVerificationPanel({
  initialEmail = '',
  allowEmailEdit = false,
  role = 'client',
  nextUrl,
  initialCooldownSeconds = 0,
  initialNotice,
  onChangeEmail,
}: OtpVerificationPanelProps) {
  const router = useRouter();
  const { refreshSession } = useAuth();

  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(initialNotice || '');

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submitLockRef = useRef(false);
  const resendLockRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const otpCode = digits.join('');

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      // Handle autofill or pasted multi-digit input
      const sliced = cleaned.slice(0, 6).split('');
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          next[i] = sliced[i] || '';
        }
        return next;
      });
      const focusIdx = Math.min(sliced.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        setDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const chars = pasted.split('');
    setDigits(() => {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < chars.length; i++) {
        next[i] = chars[i];
      }
      return next;
    });
    const focusIdx = Math.min(chars.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter the email address you used during registration.');
      return;
    }
    if (!/^\d{6}$/.test(otpCode)) {
      setError('Enter all 6 digits of the verification code sent to your email.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({
          action: 'verify_otp',
          email: trimmedEmail,
          token: otpCode,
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
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setCooldown((prev) => Math.max(prev, Number(data.retryAfterSeconds)));
        }
        setError(String(data.error || 'Could not verify that 6-digit code.'));
        return;
      }

      setVerifiedSuccess(true);
      setNotice('Email verified successfully! Opening your SkillNest workspace...');
      await refreshSession();

      const target = getSafeRedirect(data.redirectTo || nextUrl, role);
      router.push(target);
      router.refresh();
    } catch {
      setError('Network error while verifying your 6-digit code. Check your connection and try again.');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (resendLockRef.current || cooldown > 0 || resending) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your registered email address first so we can send a new code.');
      return;
    }

    resendLockRef.current = true;
    setResending(true);
    setError('');
    setNotice('');

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({
          action: 'resend_confirmation',
          email: trimmedEmail,
          role,
          next: nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : undefined,
        }),
      });

      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          setError(`Unexpected server response (${res.status}) while resending code.`);
          return;
        }
      }

      if (!res.ok) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setCooldown(Number(data.retryAfterSeconds));
        }
        setError(String(data.error || 'Could not resend verification code.'));
        return;
      }

      const waitSec =
        typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0
          ? Number(data.retryAfterSeconds)
          : 60;
      setCooldown(waitSec);
      setDigits(['', '', '', '', '', '']);
      setNotice(`A fresh 6-digit verification code was sent to ${trimmedEmail}. Check your Inbox and Spam folder.`);
      inputRefs.current[0]?.focus();
    } catch {
      setError('Network error while resending your verification code. Please try again.');
    } finally {
      resendLockRef.current = false;
      setResending(false);
    }
  };

  if (verifiedSuccess) {
    return (
      <div className="py-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#0F766E]/25 border border-[#14B8A6]/45 text-[#5EEAD4] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-white">Email verified</h2>
          <p className="text-sm text-slate-200">
            {notice || 'Your SkillNest account is verified. Redirecting you now...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0F766E]/25 border border-[#14B8A6]/45 text-[#5EEAD4] flex items-center justify-center shrink-0">
          <MailCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A017]">
            Email Verification Required
          </p>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Enter your 6-digit verification code
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            We sent a 6-digit one-time verification code to{' '}
            <span className="font-semibold text-white break-all">
              {email || 'your email address'}
            </span>
            . Enter the code below to activate your{' '}
            {role === 'provider' ? 'Provider Studio' : 'Client'} account.
          </p>
        </div>
      </div>

      {notice && (
        <div className="text-xs font-medium text-[#5EEAD4] bg-teal-500/20 border border-[#14B8A6]/40 rounded-xl p-3.5 leading-relaxed">
          {notice}
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        {allowEmailEdit && (
          <div>
            <label
              htmlFor="otp-email-input"
              className="block text-xs font-medium text-slate-200 mb-1.5"
            >
              Registered Email Address
            </label>
            <input
              id="otp-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.ng"
              className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#14B8A6]"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-200 mb-2">
            6-Digit Verification Code
          </label>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="6-digit OTP code">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Verification code digit ${index + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className="w-full h-12 sm:h-14 text-center text-lg sm:text-xl font-bold tabular-nums bg-white/95 text-[#0F172A] border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-[#14B8A6] transition-all"
              />
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 text-xs font-medium text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl p-3 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || otpCode.length !== 6}
          className="w-full py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Verifying Code...
            </>
          ) : (
            <>
              <MailCheck className="w-4 h-4" aria-hidden="true" />
              Verify 6-Digit Code
            </>
          )}
        </button>
      </form>

      {/* Resend with countdown */}
      <div className="bg-slate-900/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">Didn&apos;t receive the code? Check Spam or wait:</span>
          <button
            type="button"
            onClick={handleResendCode}
            disabled={cooldown > 0 || resending}
            className="inline-flex items-center gap-1.5 font-semibold text-[#5EEAD4] hover:text-white disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
          >
            {resending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Sending...
              </>
            ) : cooldown > 0 ? (
              <>
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Resend in {cooldown}s
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Resend 6-digit code
              </>
            )}
          </button>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Verification codes expire after a short window and are limited to prevent abuse. Only the most recent 6-digit code sent to your inbox will work.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
        {onChangeEmail ? (
          <button
            type="button"
            onClick={onChangeEmail}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Use a different email
          </button>
        ) : (
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Sign Up
          </Link>
        )}
        <Link href="/login" className="font-semibold text-[#5EEAD4] hover:underline">
          Already verified? Sign In →
        </Link>
      </div>
    </div>
  );
}
