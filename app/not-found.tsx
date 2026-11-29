import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { SEED_CATEGORIES, SITE_SLIDESHOW_SETS } from '@/lib/constants';

export default function NotFound() {
  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[82vh] py-20">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.marketplace}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-sm font-semibold text-[#D4A017] mb-3">Page Not Found</p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
          We couldn&apos;t find that page, but your next pro is right here.
        </h1>
        <p className="text-base text-slate-200 mt-4 max-w-xl mx-auto leading-relaxed">
          The link you followed may have moved or been updated. Search our vetted Lagos
          professionals or jump directly into a category below.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/browse"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-sm font-semibold rounded-lg transition-colors shadow-lg shadow-slate-950/30"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            Browse Verified Pros
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-slate-950/74 hover:bg-slate-950/88 backdrop-blur-md text-white border border-white/25 text-sm font-semibold rounded-lg transition-colors"
          >
            Return Home
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-14 pt-10 border-t border-white/15 text-left">
          <h2 className="text-sm font-semibold text-white mb-4 text-center">
            Popular Categories in Lagos
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SEED_CATEGORIES.slice(0, 8).map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="p-3.5 bg-slate-950/74 backdrop-blur-md border border-white/15 hover:border-[#5EEAD4] rounded-lg text-sm font-medium text-slate-100 hover:text-[#5EEAD4] transition-colors flex items-center justify-between"
              >
                <span className="truncate">{cat.name}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
