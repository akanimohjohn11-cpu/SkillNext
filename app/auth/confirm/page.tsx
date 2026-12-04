'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { OtpVerificationPanel } from '@/components/OtpVerificationPanel';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';

function AuthConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();

  const [status, setStatus] = useState<'verifying' | 'success' | 'fallback'>('verifying');
  const [message, setMessage] = useState('Checking your SkillNest verification...');

  const nextUrl = searchParams.get('next');
  const initialEmail = searchParams.get('email') || '';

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
            'Enter your registered email and 6-digit verification code below.'
        );
        return;
      }

      if (!token_hash && !code && !access_token) {
        if (!active) return;
        setStatus('fallback');
        setMessage('Enter your registered email and the 6-digit verification code from your inbox.');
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
              'Automatic confirmation did not complete. Enter your registered email and 6-digit code below.'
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
        setMessage('Network error while verifying. Enter your email and 6-digit code below.');
      }
    }

    confirmAccount();
    return () => {
      active = false;
    };
  }, [searchParams, refreshSession, router]);

  return (
    <div className="max-w-md w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
      {status === 'verifying' && (
        <div className="text-center space-y-4 py-6">
          <div className="w-12 h-12 rounded-2xl bg-[#0F766E]/25 border border-[#14B8A6]/40 text-[#5EEAD4] flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-white">Confirming your email</h1>
          <p className="text-sm text-slate-300">{message}</p>
        </div>
      )}

      {status === 'success' && (
        <div className="text-center space-y-4 py-6">
          <div className="w-12 h-12 rounded-2xl bg-[#0F766E]/25 border border-[#14B8A6]/40 text-[#5EEAD4] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-white">Account confirmed</h1>
          <p className="text-sm text-slate-300">{message}</p>
        </div>
      )}

      {status === 'fallback' && (
        <OtpVerificationPanel
          key={initialEmail}
          initialEmail={initialEmail}
          allowEmailEdit={!initialEmail}
          nextUrl={nextUrl}
          initialNotice={message}
        />
      )}
    </div>
  );
}

export default function AuthConfirmPage() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[80vh] py-16 px-4 sm:px-6 flex items-center">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.auth}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <div className="relative z-10 w-full">
        <Suspense
          fallback={
            <div className="max-w-md w-full mx-auto h-64 bg-slate-950/76 rounded-2xl border border-white/15 animate-pulse" />
          }
        >
          <AuthConfirmContent />
        </Suspense>
      </div>
    </div>
  );
}
