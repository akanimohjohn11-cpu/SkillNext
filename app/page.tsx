import { HomeShowcase } from '@/components/HomeShowcase';
import { dedupeProviders, fetchCategories, fetchProviders } from '@/lib/marketplace-data';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [categories, allProviders] = await Promise.all([
    fetchCategories(),
    fetchProviders(),
  ]);
  const uniqueProviders = dedupeProviders(allProviders, { uniqueByName: true });
  const featuredProviders = uniqueProviders.filter((p) => p.isFeatured);

  return (
    <HomeShowcase
      categories={categories}
      featuredProviders={
        featuredProviders.length > 0 ? featuredProviders : uniqueProviders
      }
    />
  );
}
