'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, MailCheck, ShieldAlert } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';

function AuthConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();

  const [status, setStatus] = useState<'verifying' | 'success' | 'fallback'>('verifying');
  const [message, setMessage] = useState('Confirming your SkillNest account...');

  // Fallback 6-digit OTP verification if PKCE verifier is unavailable across devices
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [resendMessage, setResendMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function confirmAccount() {
      const token_hash = searchParams.get('token_hash') || undefined;
      const type = searchParams.get('type') || undefined;
      const code = searchParams.get('code') || undefined;
      const next = searchParams.get('next') || undefined;
      const queryError =
        searchParams.get('error_description') || searchParams.get('error');

      let access_token: string | undefined;
      let refresh_token: string | undefined;
      let hashError: string | undefined;

      if (typeof window !== 'undefined' && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        access_token = hashParams.get('access_token') || undefined;
        refresh_token = hashParams.get('refresh_token') || undefined;
        hashError =
          hashParams.get('error_description') || hashParams.get('error') || undefined;
      }

      if (queryError || hashError) {
        if (!active) return;
        setStatus('fallback');
        setMessage(
          queryError ||
            hashError ||
            'Your confirmation link may have expired. Enter your email and 6-digit code below or sign in directly.'
        );
        return;
      }

      try {
        const res = await fetch('/api/auth/confirm', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'SkillNestClient',
          },
          body: JSON.stringify({
            token_hash,
            type,
            code,
            access_token,
            refresh_token,
            next,
          }),
        });

        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setStatus('fallback');
          setMessage(
            data.error ||
              'We could not complete automatic link verification in this browser. Confirm with your email & 6-digit code below or sign in.'
          );
          return;
        }

        await refreshSession();
        if (!active) return;

        setStatus('success');
        setMessage('Email confirmed! Taking you to your SkillNest dashboard...');

        const redirectTarget =
          typeof data.redirectTo === 'string' &&
          data.redirectTo.startsWith('/') &&
          !data.redirectTo.startsWith('//')
            ? data.redirectTo
            : '/dashboard';

        setTimeout(() => {
          router.push(redirectTarget);
          router.refresh();
        }, 700);
      } catch {
        if (!active) return;
        setStatus('fallback');
        setMessage('Network error while verifying your confirmation link.');
      }
    }

    confirmAccount();
    return () => {
      active = false;
    };
  }, [searchParams, refreshSession, router]);

  const handleOtpConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');
    setResendMessage('');
    setOtpSubmitting(true);
    try {
      const next = searchParams.get('next') || undefined;
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({
          action: 'verify_otp',
          email: otpEmail,
          token: otpCode,
          next,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || 'Could not verify that code.');
      } else {
        await refreshSession();
        setStatus('success');
        setMessage('Email confirmed! Redirecting to your SkillNest dashboard...');
        const target =
          typeof data.redirectTo === 'string' &&
          data.redirectTo.startsWith('/') &&
          !data.redirectTo.startsWith('//')
            ? data.redirectTo
            : '/dashboard';
        router.push(target);
        router.refresh();
      }
    } catch {
      setOtpError('Network error while verifying your code.');
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!otpEmail.trim()) {
      setOtpError('Enter your registered email address first to resend confirmation.');
      return;
    }
    setOtpError('');
    setResendMessage('');
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({
          action: 'resend_confirmation',
          email: otpEmail,
          next: searchParams.get('next') || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || 'Could not resend confirmation email.');
      } else {
        setResendMessage('A fresh SkillNest confirmation email has been sent to your inbox.');
      }
    } catch {
      setOtpError('Network error while resending confirmation email.');
    }
  };

  return (
    <div className="max-w-md w-full mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
      {status === 'verifying' && (
        <div className="text-center space-y-4 py-6">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Confirming your email</h1>
          <p className="text-sm text-slate-600">{message}</p>
        </div>
      )}

      {status === 'success' && (
        <div className="text-center space-y-4 py-6">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Account confirmed</h1>
          <p className="text-sm text-slate-600">{message}</p>
        </div>
      )}

      {status === 'fallback' && (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#D4A017] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A]">
                Complete SkillNest Email Verification
              </h1>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{message}</p>
            </div>
          </div>

          <form onSubmit={handleOtpConfirm} className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Registered Email
              </label>
              <input
                type="email"
                required
                value={otpEmail}
                onChange={(e) => setOtpEmail(e.target.value)}
                placeholder="you@domain.ng"
                className="w-full h-11 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                6-Digit Verification Code (from email)
              </label>
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="e.g., 482910"
                className="w-full h-11 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums tracking-wider"
              />
            </div>

            {otpError && (
              <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {otpError}
              </p>
            )}
            {resendMessage && (
              <p className="text-xs font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded-lg p-2.5">
                {resendMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={otpSubmitting}
              className="w-full py-2.5 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <MailCheck className="w-4 h-4" aria-hidden="true" />
              {otpSubmitting ? 'Verifying Code...' : 'Confirm & Continue'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={handleResend}
              className="font-semibold text-[#0F766E] hover:underline"
            >
              Resend confirmation email
            </button>
            <Link href="/login" className="font-semibold text-[#0F172A] hover:text-[#0F766E]">
              Already confirmed? Sign in →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuthConfirmPage() {
  return (
    <div className="bg-[#F8FAFC] min-h-[80vh] py-16 px-4 sm:px-6 flex items-center">
      <Suspense
        fallback={
          <div className="max-w-md w-full mx-auto h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
        }
      >
        <AuthConfirmContent />
      </Suspense>
    </div>
  );
}
