'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { OtpVerificationPanel } from '@/components/OtpVerificationPanel';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';

function VerifyOtpContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  const role = searchParams.get('role') === 'provider' ? 'provider' : 'client';
  const nextUrl = searchParams.get('next');
  const cooldownParam = Number(searchParams.get('cooldown') || '0');
  const initialCooldownSeconds =
    Number.isFinite(cooldownParam) && cooldownParam > 0 ? Math.min(cooldownParam, 180) : 0;

  return (
    <div className="max-w-md w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl">
      <OtpVerificationPanel
        key={email}
        initialEmail={email}
        allowEmailEdit={!email}
        role={role}
        nextUrl={nextUrl}
        initialCooldownSeconds={initialCooldownSeconds}
      />
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[82vh] py-16 px-4 sm:px-6 flex items-center">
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
            <div className="max-w-md w-full mx-auto h-96 bg-slate-950/76 rounded-2xl border border-white/15 animate-pulse" />
          }
        >
          <VerifyOtpContent />
        </Suspense>
      </div>
    </div>
  );
}
