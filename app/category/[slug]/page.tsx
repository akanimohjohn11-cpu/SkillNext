import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { BrowseMarketplace } from '@/components/BrowseMarketplace';
import { CategoryIcon } from '@/components/CategoryIcon';
import { getCategorySlides } from '@/lib/constants';
import { fetchCategories, fetchProviders } from '@/lib/marketplace-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const categories = await fetchCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) {
    return { title: 'Category Not Found | SkillNest' };
  }
  return {
    title: `${category.name} Professionals in Lagos & Nigeria | SkillNest`,
    description: category.description,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [activeCategories, categoryProviders] = await Promise.all([
    fetchCategories(),
    fetchProviders({ category: slug }),
  ]);
  const category = activeCategories.find((c) => c.slug === slug);

  if (!category) {
    notFound();
  }

  const categorySlides = getCategorySlides(slug, category.name);

  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-screen">
      <BackgroundSlideshow
        slides={categorySlides}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />

      <section className="relative z-10 border-b border-white/10 bg-slate-950/60 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-[#5EEAD4] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All Marketplace Categories
          </Link>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#0F766E]/25 border border-[#14B8A6]/40 text-[#5EEAD4] flex items-center justify-center shrink-0">
                <CategoryIcon name={category.iconName} className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-white">
                  {category.name}
                </h1>
                <p className="text-base text-slate-200 mt-1.5 max-w-2xl leading-relaxed">
                  {category.description}
                </p>
              </div>
            </div>

            <Link
              href="/signup?role=provider"
              className="px-5 py-2.5 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
            >
              List Your {category.name} Practice
            </Link>
          </div>

          {/* Horizontal Category Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 no-scrollbar">
            {activeCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  cat.slug === slug
                    ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                    : 'bg-slate-950/72 text-slate-200 border-white/15 hover:border-[#14B8A6]/50 hover:text-white'
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <BrowseMarketplace
        initialProviders={categoryProviders}
        categories={activeCategories}
        initialCategorySlug={slug}
        lockedCategory={category}
      />
    </div>
  );
}
