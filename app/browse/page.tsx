import type { Metadata } from 'next';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { BrowseMarketplace } from '@/components/BrowseMarketplace';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';
import { fetchCategories, fetchProviders } from '@/lib/marketplace-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Browse Verified Professionals | SkillNest Nigeria',
  description:
    'Search and filter vetted Nigerian architects, engineers, designers, lawyers, and tradespeople by Lagos location, rating, and Naira budget.',
};

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; location?: string }>;
}) {
  const params = await searchParams;
  const [providers, categories] = await Promise.all([
    fetchProviders(),
    fetchCategories(),
  ]);

  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-screen">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.marketplace}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />

      <section className="relative z-10 border-b border-white/10 bg-slate-950/58 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <p className="text-sm font-semibold text-[#D4A017]">SkillNest Directory</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mt-2">
            Find vetted professionals in Lagos & Nigeria
          </h1>
          <p className="text-base text-slate-200 mt-2 max-w-2xl">
            Every verified badge represents manual NIN/CAC identity screening and real
            portfolio inspection.
          </p>
        </div>
      </section>

      <BrowseMarketplace
        initialProviders={providers}
        categories={categories}
        initialCategorySlug={params.category || 'all'}
        initialQuery={params.q || ''}
        initialLocation={params.location || 'All Lagos & Nigeria'}
      />
    </div>
  );
}
