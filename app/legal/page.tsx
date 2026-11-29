import type { Metadata } from 'next';
import Link from 'next/link';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Trust, Legal & Provider Code of Conduct | SkillNest Nigeria',
  description:
    'SkillNest Nigeria legal hub, Provider Code of Conduct, NDPR Privacy Policy, and marketplace Terms of Service.',
};

export default function LegalIndexPage() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-screen py-14">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.legal}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="text-sm font-semibold text-[#D4A017]">Trust & Governance</p>
          <h1 className="text-3xl font-bold tracking-tight text-white mt-2">
            SkillNest Legal & Code of Conduct
          </h1>
          <p className="text-sm text-slate-200 mt-2">
            Governing marketplace integrity for clients and practitioners across Nigeria.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/legal/terms"
            className="bg-slate-950/74 backdrop-blur-md border border-white/15 hover:border-[#5EEAD4] rounded-xl p-6 transition-colors group"
          >
            <h2 className="text-lg font-semibold text-white group-hover:text-[#5EEAD4] transition-colors">
              Terms of Service
            </h2>
            <p className="text-sm text-slate-200 mt-1.5">
              Rules governing marketplace accounts, quotes, inquiries, and dispute
              resolution under Nigerian law.
            </p>
          </Link>
          <Link
            href="/legal/privacy"
            className="bg-slate-950/74 backdrop-blur-md border border-white/15 hover:border-[#5EEAD4] rounded-xl p-6 transition-colors group"
          >
            <h2 className="text-lg font-semibold text-white group-hover:text-[#5EEAD4] transition-colors">
              Privacy Policy (NDPR)
            </h2>
            <p className="text-sm text-slate-200 mt-1.5">
              How we protect identity verification documents, messages, and contact
              details under the Nigeria Data Protection Act.
            </p>
          </Link>
        </div>

        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-white">
            Provider Code of Conduct
          </h2>
          <p className="text-sm text-slate-200 leading-relaxed">
            Every verified practitioner on SkillNest commits to accurate portfolio
            representation, written milestone pricing prior to mobilization, punctual site
            attendance across Lagos, and respectful communication. Misrepresentation of
            NIN, CAC, or client work results in immediate permanent removal.
          </p>
        </section>
      </div>
    </div>
  );
}
