import type { Metadata } from 'next';
import Link from 'next/link';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Terms of Service | SkillNest Nigeria',
  description: 'Terms governing use of the SkillNest Nigerian professional marketplace.',
};

export default function TermsPage() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-screen py-14">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.legal}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="space-y-2 pb-6 border-b border-white/15">
            <Link href="/legal" className="text-xs font-semibold text-[#5EEAD4] hover:underline">
              ← Legal Hub
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Terms of Service
            </h1>
            <p className="text-xs text-slate-300">Effective Date: November 2026 · Lagos, Nigeria</p>
          </div>

          <div className="space-y-4 text-sm text-slate-200 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. Marketplace Role</h2>
            <p>
              SkillNest Nigeria Limited operates a verified directory and communication
              platform connecting clients with independent service providers. While we
              manually screen identity documents (NIN/Passport) and corporate filings (CAC)
              before issuing Verified badges, direct contracts for services are formed
              between Client and Provider.
            </p>

            <h2 className="text-base font-bold text-white">2. Accurate Listings & Quotes</h2>
            <p>
              Providers must publish truthful experience, authentic project photographs, and
              clear starting fees in Nigerian Naira (₦). Bait-and-switch pricing or
              impersonation leads to immediate suspension.
            </p>

            <h2 className="text-base font-bold text-white">3. Reviews & Moderation</h2>
            <p>
              Clients may only submit reviews reflecting genuine inquiries or completed
              projects. SkillNest reserves the right to hide defamatory, fabricated, or
              abusive submissions.
            </p>

            <h2 className="text-base font-bold text-white">4. Governing Law</h2>
            <p>
              These terms are governed by the laws of the Federal Republic of Nigeria, with
              disputes subject to Lagos State jurisdiction.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
