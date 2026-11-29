'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';
import { UserRole } from '@/types';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next');
  const { refreshSession, switchPreviewRole, supabaseConfigured } = useAuth();

  const [roleTab, setRoleTab] = useState<'client' | 'provider'>('client');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const navigateAfterAuth = (role: UserRole) => {
    if (nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//')) {
      router.push(nextUrl);
    } else if (role === 'provider') {
      router.push('/dashboard/provider');
    } else if (role === 'admin') {
      router.push('/dashboard/admin');
    } else {
      router.push('/dashboard/client');
    }
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const rawText = await res.text();
      let data: { error?: string; user?: { role: UserRole } } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as { error?: string; user?: { role: UserRole } };
        } catch {
          setError(`Unexpected server response (${res.status}). Please try again.`);
          return;
        }
      }
      if (!res.ok) {
        setError(data.error || 'Unable to sign in');
      } else if (data.user) {
        await refreshSession();
        navigateAfterAuth(data.user.role);
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`Could not reach the SkillNest server${detail}. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewSignIn = async (role: UserRole) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await switchPreviewRole(role);
      if (user) {
        navigateAfterAuth(user.role);
      } else {
        setError('Preview sign-in is disabled when Supabase production auth is active.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Sign in to SkillNest
        </h1>
        <p className="text-sm text-slate-300">
          Access your messages, service requests, and verified provider workspace.
        </p>
      </div>

      {/* Role flow segmented control */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900/80 border border-white/10 rounded-xl">
        <button
          type="button"
          onClick={() => setRoleTab('client')}
          className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
            roleTab === 'client'
              ? 'bg-[#0F766E] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Client Account
        </button>
        <button
          type="button"
          onClick={() => setRoleTab('provider')}
          className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
            roleTab === 'provider'
              ? 'bg-[#0F766E] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Provider Studio
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-200 mb-1">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              roleTab === 'provider'
                ? 'amara.okafor@skillnest.ng'
                : 'tunde.balogun@skillnest.ng'
            }
            className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#14B8A6]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-200 mb-1">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full h-11 px-3 bg-white/95 border border-white/25 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#14B8A6]"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-red-200 bg-red-500/20 border border-red-400/40 rounded-xl p-2.5">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
        >
          {submitting ? 'Signing in...' : `Sign In as ${roleTab === 'provider' ? 'Provider' : 'Client'}`}
        </button>
      </form>

      {!supabaseConfigured && (
        <div className="pt-4 border-t border-white/10 space-y-2.5">
          <p className="text-xs font-medium text-slate-300">
            Instant workspace preview (local mode before Supabase env setup):
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handlePreviewSignIn('client')}
              className="py-2 px-3 text-xs font-medium bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-white transition-colors"
            >
              Client Demo
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handlePreviewSignIn('provider')}
              className="py-2 px-3 text-xs font-medium bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-white transition-colors"
            >
              Provider Demo
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2 text-xs text-center text-slate-300">
        <p>
          New to SkillNest?{' '}
          <Link
            href={`/signup?role=${roleTab}${nextUrl ? `&next=${encodeURIComponent(nextUrl)}` : ''}`}
            className="font-semibold text-[#5EEAD4] hover:underline"
          >
            Create a {roleTab === 'provider' ? 'Provider' : 'Client'} account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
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
        <Suspense fallback={<div className="max-w-md mx-auto h-96 bg-slate-950/76 rounded-2xl border border-white/15 animate-pulse" />}>
          <LoginFormContent />
        </Suspense>
      </div>
    </div>
  );
}
