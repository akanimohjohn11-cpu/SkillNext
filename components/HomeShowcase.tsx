'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Category, ProviderProfile } from '@/types';
import {
  CATEGORY_IMAGES,
  formatNaira,
  GENERATED_IMAGES,
  LAGOS_LOCATIONS,
} from '@/lib/constants';
import { BackgroundSlideshow, SlideshowFrame } from '@/components/BackgroundSlideshow';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ProviderCard } from '@/components/ProviderCard';
import { SmartImage } from '@/components/SmartImage';

interface HomeShowcaseProps {
  categories: Category[];
  featuredProviders: ProviderProfile[];
}

const HERO_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.heroWaterfront,
    alt: 'Contemporary Ikoyi waterfront residence architecture in Lagos at golden hour',
  },
  {
    src: GENERATED_IMAGES.hero,
    alt: 'Nigerian architects reviewing timber samples and blueprints in Victoria Island',
  },
  {
    src: GENERATED_IMAGES.solarPortfolio,
    alt: 'Clean hybrid lithium solar inverter installation in Lekki Phase 1 Lagos',
  },
  {
    src: GENERATED_IMAGES.techEngineering,
    alt: 'Software and systems engineers collaborating in a modern Lagos tech studio',
  },
  {
    src: GENERATED_IMAGES.atelierPortfolio,
    alt: 'Bespoke luxury bridal and formal tailoring atelier in Ikeja GRA Lagos',
  },
];

const STATS_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.constructionBuild,
    alt: 'COREN structural engineering and residential build in Lagos',
  },
  {
    src: GENERATED_IMAGES.solarSetup,
    alt: 'Commercial hybrid solar array engineered for Lagos estates',
  },
  {
    src: GENERATED_IMAGES.techEngineering,
    alt: 'Modern Nigerian technology engineering workspace in Yaba and Victoria Island',
  },
  {
    src: GENERATED_IMAGES.creativeStudio,
    alt: 'Commercial photography and creative production studio in Lagos',
  },
  {
    src: GENERATED_IMAGES.residencePortfolio,
    alt: 'Completed luxury Ikoyi living room and custom joinery handover',
  },
];

const CATEGORIES_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.heroCraftsmanship,
    alt: 'Master craftsmanship and precision studio build in Nigeria',
  },
  {
    src: GENERATED_IMAGES.modernResidence,
    alt: 'Modern architectural residence refit in Lagos',
  },
  {
    src: GENERATED_IMAGES.culinaryKitchen,
    alt: 'Executive Nigerian culinary kitchen preparation in Victoria Island',
  },
  {
    src: GENERATED_IMAGES.autoWorkshop,
    alt: 'Computerized automotive diagnostics bay in Ikeja Lagos',
  },
  {
    src: GENERATED_IMAGES.boardroomPortfolio,
    alt: 'Acoustic wood-paneled corporate boardroom in Victoria Island',
  },
];

const FEATURED_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.boardroomPortfolio,
    alt: 'Executive Victoria Island office fit-out by vetted professionals',
  },
  {
    src: GENERATED_IMAGES.heroWaterfront,
    alt: 'Ikoyi waterfront home engineering and architecture',
  },
  {
    src: GENERATED_IMAGES.solarPortfolio,
    alt: 'NEMSA-vetted hybrid lithium power installation',
  },
  {
    src: GENERATED_IMAGES.atelierPortfolio,
    alt: 'Ikeja GRA couture atelier studio craftsmanship',
  },
  {
    src: GENERATED_IMAGES.creativeStudio,
    alt: 'Editorial lighting and commercial creative studio in Lagos',
  },
];

const GALLERY_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.residencePortfolio,
    alt: 'Ikoyi residence interior architecture finish',
  },
  {
    src: GENERATED_IMAGES.constructionBuild,
    alt: 'Lagos structural concrete and build site supervision',
  },
  {
    src: GENERATED_IMAGES.techEngineering,
    alt: 'High-craft software and cloud systems studio in Lagos',
  },
  {
    src: GENERATED_IMAGES.culinaryKitchen,
    alt: 'Private catering and executive kitchen service in Lagos',
  },
];

const TRUST_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.hero,
    alt: 'Studio consultation and blueprint audit in Lagos',
  },
  {
    src: GENERATED_IMAGES.boardroomPortfolio,
    alt: 'Commercial governance and legal advisory workspace in Victoria Island',
  },
  {
    src: GENERATED_IMAGES.heroWaterfront,
    alt: 'Waterfront residential architecture in Ikoyi Lagos',
  },
  {
    src: GENERATED_IMAGES.modernResidence,
    alt: 'Completed modern Nigerian interior build',
  },
];

const CTA_BG_SLIDES: SlideshowFrame[] = [
  {
    src: GENERATED_IMAGES.heroWaterfront,
    alt: 'Ikoyi waterfront architecture at sunset',
  },
  {
    src: GENERATED_IMAGES.constructionBuild,
    alt: 'Verified Nigerian construction engineering team',
  },
  {
    src: GENERATED_IMAGES.solarSetup,
    alt: 'Clean renewable solar power array in Lagos',
  },
  {
    src: GENERATED_IMAGES.creativeStudio,
    alt: 'Commercial creative production studio in Lagos',
  },
];

const HERO_DISPLAY_SLIDES = [
  {
    id: 'slide-studio',
    image: GENERATED_IMAGES.hero,
    alt: 'Nigerian architects reviewing timber samples and blueprints in Victoria Island Lagos studio',
    badge: 'NIN & CAC Verified',
    rating: '4.9',
    note: 'Manual ID & live studio audit completed before listing goes live.',
    providerId: 'prov-amara-atelier',
    providerName: 'Studio Okafor Architecture',
    providerAvatar: GENERATED_IMAGES.architectPortrait,
    providerMeta: 'Victoria Island · 42 completed builds',
    metric1Label: 'Consult',
    metric1Value: formatNaira(150000),
    metric2Label: '3D Design',
    metric2Value: formatNaira(350000),
    responseTime: '< 1 hr',
  },
  {
    id: 'slide-solar',
    image: GENERATED_IMAGES.solarPortfolio,
    alt: 'Completed 10kVA hybrid lithium solar inverter installation in Lekki Phase 1 Lagos',
    badge: 'NEMSA & COREN Vetted',
    rating: '4.8',
    note: 'Commissioned hybrid power walls backed by 2-year workmanship warranty.',
    providerId: 'prov-chidi-energy',
    providerName: 'VoltaicEdge Solar & Smart Systems',
    providerAvatar: GENERATED_IMAGES.techPortrait,
    providerMeta: 'Lekki Phase 1 · 67 installations',
    metric1Label: 'Audit',
    metric1Value: formatNaira(65000),
    metric2Label: '5kVA Hybrid',
    metric2Value: formatNaira(420000),
    responseTime: '< 2 hrs',
  },
  {
    id: 'slide-atelier',
    image: GENERATED_IMAGES.atelierPortfolio,
    alt: 'Bespoke luxury bridal and formal tailoring atelier in Ikeja GRA Lagos',
    badge: 'Portfolio Verified',
    rating: '4.9',
    note: 'Hand-beaded couture and executive tailoring with guaranteed fitting dates.',
    providerId: 'prov-zainab-atelier',
    providerName: 'House of Zayna Bespoke Atelier',
    providerAvatar: GENERATED_IMAGES.fashionPortrait,
    providerMeta: 'Ikeja GRA · 118 commissions',
    metric1Label: 'Bespoke Suit',
    metric1Value: formatNaira(120000),
    metric2Label: 'Bridal Couture',
    metric2Value: formatNaira(550000),
    responseTime: '< 3 hrs',
  },
  {
    id: 'slide-build',
    image: GENERATED_IMAGES.constructionBuild,
    alt: 'COREN structural engineering and civil construction site in Lagos',
    badge: 'COREN & CAC Verified',
    rating: '4.8',
    note: 'Raft foundations, concrete audits, and turnkey site supervision across Lagos.',
    providerId: 'prov-dapo-build',
    providerName: 'Fashola Structural & Civil Works',
    providerAvatar: GENERATED_IMAGES.builderPortrait,
    providerMeta: 'Gbagada & Lekki · 31 builds',
    metric1Label: 'Site Audit',
    metric1Value: formatNaira(250000),
    metric2Label: 'Supervision',
    metric2Value: formatNaira(850000),
    responseTime: '< 4 hrs',
  },
  {
    id: 'slide-legal',
    image: GENERATED_IMAGES.boardroomPortfolio,
    alt: 'Executive legal and commercial advisory boardroom in Ikoyi Lagos',
    badge: 'Nigerian Bar Verified',
    rating: '4.9',
    note: 'Alausa land title verification, CAC structuring, and commercial contracts.',
    providerId: 'prov-kemi-legal',
    providerName: 'Adeyemi & Co Commercial Counsel',
    providerAvatar: GENERATED_IMAGES.lawyerPortrait,
    providerMeta: 'Ikoyi · 89 advisories',
    metric1Label: 'Contract Review',
    metric1Value: formatNaira(95000),
    metric2Label: 'Title Search',
    metric2Value: formatNaira(175000),
    responseTime: '< 2 hrs',
  },
];

const PROJECT_GALLERY = [
  {
    id: 'proj-ikoyi',
    title: 'Ikoyi Waterfront Residence Refit',
    location: 'Ikoyi, Lagos',
    category: 'Interior Architecture',
    image: GENERATED_IMAGES.residencePortfolio,
    providerName: 'Studio Okafor Architecture',
    providerId: 'prov-amara-atelier',
    value: formatNaira(4850000),
    timeline: '6 weeks handover',
  },
  {
    id: 'proj-solar',
    title: '15kVA Lithium Hybrid Power Wall',
    location: 'Lekki Phase 1, Lagos',
    category: 'Solar & Smart Systems',
    image: GENERATED_IMAGES.solarPortfolio,
    providerName: 'VoltaicEdge Solar & Systems',
    providerId: 'prov-chidi-energy',
    value: formatNaira(3200000),
    timeline: '4 days commissioning',
  },
  {
    id: 'proj-boardroom',
    title: 'Victoria Island Executive Boardroom',
    location: 'Victoria Island, Lagos',
    category: 'Commercial Counsel & Fit-Out',
    image: GENERATED_IMAGES.boardroomPortfolio,
    providerName: 'Adeyemi & Co Commercial Counsel',
    providerId: 'prov-kemi-legal',
    value: formatNaira(6400000),
    timeline: '8 weeks build',
  },
  {
    id: 'proj-atelier',
    title: 'Emerald Silk & Bridal Atelier Capsule',
    location: 'Ikeja GRA, Lagos',
    category: 'Fashion & Couture',
    image: GENERATED_IMAGES.atelierPortfolio,
    providerName: 'House of Zayna Atelier',
    providerId: 'prov-zainab-atelier',
    value: formatNaira(550000),
    timeline: '3 weeks tailoring',
  },
  {
    id: 'proj-construction',
    title: 'Lekki Raft Foundation & Steel Frame',
    location: 'Gbagada & Lekki, Lagos',
    category: 'Construction & Civil',
    image: GENERATED_IMAGES.constructionBuild,
    providerName: 'Fashola Structural & Civil',
    providerId: 'prov-dapo-build',
    value: formatNaira(8900000),
    timeline: '10 weeks frame',
  },
  {
    id: 'proj-tech',
    title: 'Fintech Cloud & Smart Office Integration',
    location: 'Yaba, Lagos',
    category: 'Technology',
    image: GENERATED_IMAGES.techEngineering,
    providerName: 'VoltaicEdge Smart Systems',
    providerId: 'prov-chidi-energy',
    value: formatNaira(1950000),
    timeline: '3 weeks deployment',
  },
  {
    id: 'proj-creative',
    title: 'Ikoyi Hospitality Visual Campaign',
    location: 'Ikoyi, Lagos',
    category: 'Creative Studio',
    image: GENERATED_IMAGES.creativeStudio,
    providerName: 'Ikoyi Lens & Brand Studio',
    providerId: 'prov-sade-creative',
    value: formatNaira(680000),
    timeline: '5 days production',
  },
  {
    id: 'proj-studio',
    title: 'Bespoke Timber & Concept Studio',
    location: 'Victoria Island, Lagos',
    category: 'Architectural Design',
    image: GENERATED_IMAGES.heroWaterfront,
    providerName: 'Studio Okafor Architecture',
    providerId: 'prov-amara-atelier',
    value: formatNaira(2850000),
    timeline: '4 weeks blueprints',
  },
];

const TESTIMONIALS = [
  {
    name: 'Oluwaseun Adeyinka',
    role: 'Managing Partner, Eko Haven Properties',
    location: 'Victoria Island, Lagos',
    project: 'Two-townhouse architectural & solar handover',
    quote:
      'We needed an ARCON-registered architect and a NEMSA solar team for two Ikoyi townhouses under tight handover deadlines. Through SkillNest, both contractors delivered on schedule with transparent Naira milestones.',
  },
  {
    name: 'Chidinma Nwankwo',
    role: 'Operations Director, Cresta Health Clinic',
    location: 'Lekki Phase 1, Lagos',
    project: '45sqm outpatient reception refit',
    quote:
      'Previously, sourcing reliable tradespeople in Lagos meant weeks of phone tag and unverified referrals. SkillNest let us compare verified portfolios and lock in our clinic refit within 48 hours.',
  },
  {
    name: 'Ibrahim Danjuma',
    role: 'Homeowner & Diaspora Investor',
    location: 'Ikeja GRA, Lagos',
    project: 'Remote residential renovation & legal charting',
    quote:
      'Hiring from London used to feel risky. Reviewing CAC credentials, verified Lagos client ratings, and clear project scopes inside one thread gave our family complete confidence.',
  },
];

const QUICK_SEARCH_TERMS = [
  { label: 'Solar Installers', href: '/browse?q=solar' },
  { label: 'Interior Architects', href: '/category/home-services' },
  { label: 'Lagos Land Lawyers', href: '/category/professional-services' },
  { label: 'Bespoke Couture', href: '/category/fashion-beauty' },
];

export function HomeShowcase({
  categories,
  featuredProviders,
}: HomeShowcaseProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('All Lagos & Nigeria');
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [categoriesPaused, setCategoriesPaused] = useState(false);
  const [featuredPaused, setFeaturedPaused] = useState(false);
  const [featuredHovered, setFeaturedHovered] = useState(false);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const featuredRailRef = useRef<HTMLDivElement>(null);

  const uniqueFeaturedProviders = useMemo(() => {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const list: ProviderProfile[] = [];
    for (const p of featuredProviders) {
      const idKey = p.id.trim();
      const nameKey = p.fullName.trim().toLowerCase().replace(/\s+/g, ' ');
      if (idKey && seenIds.has(idKey)) continue;
      if (nameKey && seenNames.has(nameKey)) continue;
      if (idKey) seenIds.add(idKey);
      if (nameKey) seenNames.add(nameKey);
      list.push(p);
    }
    return list;
  }, [featuredProviders]);

  const scrollFeaturedBy = useCallback((direction: 'prev' | 'next') => {
    const rail = featuredRailRef.current;
    if (!rail) return;
    const step = 384;
    if (direction === 'next') {
      const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 16;
      if (atEnd) {
        rail.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        rail.scrollBy({ left: step, behavior: 'smooth' });
      }
    } else {
      const atStart = rail.scrollLeft <= 16;
      if (atStart) {
        rail.scrollTo({ left: rail.scrollWidth, behavior: 'smooth' });
      } else {
        rail.scrollBy({ left: -step, behavior: 'smooth' });
      }
    }
  }, []);

  useEffect(() => {
    if (featuredPaused || featuredHovered || uniqueFeaturedProviders.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      scrollFeaturedBy('next');
    }, 4200);

    return () => clearInterval(timer);
  }, [featuredPaused, featuredHovered, uniqueFeaturedProviders.length, scrollFeaturedBy]);

  useEffect(() => {
    if (heroPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setHeroSlideIndex((i) => (i + 1) % HERO_DISPLAY_SLIDES.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [heroPaused]);

  const activeHero = HERO_DISPLAY_SLIDES[heroSlideIndex];
  const activeTestimonial = TESTIMONIALS[testimonialIndex];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedLocation !== 'All Lagos & Nigeria') {
      params.set('location', selectedLocation);
    }
    router.push(`/browse${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div className="bg-[#0F172A] text-white overflow-x-clip">
      {/* 1. HERO SECTION WITH 5-SECOND BACKGROUND SLIDESHOW & AUTO-ROTATING SHOWCASE */}
      <section className="relative border-b border-white/10 bg-[#0F172A] overflow-hidden">
        <BackgroundSlideshow
          slides={HERO_BG_SLIDES}
          intervalMs={5000}
          priorityFirst
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Copy, Search & Dual CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-between gap-7"
            >
              <div className="space-y-4">
                <p className="text-sm font-semibold text-[#D4A017]">
                  Identity-verified craftsmanship across Lagos & Nigeria
                </p>
                <h1 className="text-[clamp(2.25rem,4vw,3.65rem)] font-bold tracking-tight text-white leading-[1.07] text-balance drop-shadow-xs">
                  Hire trusted Nigerian professionals with proven work.
                </h1>
                <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
                  Connect directly with NIN-vetted architects, solar engineers, bespoke
                  designers, legal counsel, and master tradespeople. Compare transparent
                  Naira rates and real local portfolios before you book.
                </p>
              </div>

              {/* Search Bar */}
              <div className="space-y-3">
                <form
                  onSubmit={handleHeroSearch}
                  className="bg-slate-950/72 backdrop-blur-md border border-white/20 hover:border-[#14B8A6]/60 focus-within:border-[#14B8A6] focus-within:shadow-[0_12px_30px_-14px_rgba(20,184,166,0.35)] rounded-2xl p-2 flex flex-col sm:flex-row gap-2 transition-all duration-200 shadow-lg"
                >
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Try solar installer, architect, lawyer..."
                      aria-label="Search skills or services"
                      className="w-full h-11 pl-10 pr-3 bg-white/95 border border-white/30 rounded-xl text-sm text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#14B8A6]"
                    />
                  </div>
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    aria-label="Filter by Lagos neighborhood or city"
                    className="h-11 px-3 bg-white/95 border border-white/30 rounded-xl text-sm text-slate-800 focus:outline-none focus:border-[#14B8A6]"
                  >
                    {LAGOS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-11 px-5 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-all duration-200 hover:shadow-[0_10px_24px_-8px_rgba(20,184,166,0.5)] whitespace-nowrap shrink-0"
                  >
                    Search Pros
                  </button>
                </form>

                {/* Quick text links */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                  <span>Popular in Lagos:</span>
                  {QUICK_SEARCH_TERMS.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="font-semibold text-white hover:text-[#5EEAD4] underline underline-offset-4 decoration-white/35 hover:decoration-[#5EEAD4] transition-colors"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Dual CTAs */}
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/browse"
                  className="group inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-10px_rgba(20,184,166,0.55)] whitespace-nowrap shrink-0"
                >
                  Find a Pro
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/signup?role=provider"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-slate-100 text-[#0F172A] text-sm font-semibold rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                >
                  Become a Provider
                </Link>
              </div>
            </motion.div>

            {/* Right Interactive Showcase Frame with 5s Auto-Rotation */}
            <div
              className="lg:col-span-6 relative"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-[#0F766E]/20 via-[#D4A017]/14 to-transparent blur-2xl opacity-80"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="relative min-h-[410px] lg:min-h-[500px] h-full rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-900 shadow-[0_24px_55px_-18px_rgba(15,23,42,0.35)] group"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeHero.id}
                    initial={{ opacity: 0.3, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.3 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0"
                  >
                    <SmartImage
                      src={activeHero.image}
                      alt={activeHero.alt}
                      fill
                      priority={heroSlideIndex === 0}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </motion.div>
                </AnimatePresence>

                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/20" />

                {/* Top Left: Hero Showcase Carousel Controls */}
                <div className="absolute top-5 left-5 flex items-center gap-2 z-10">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroSlideIndex(
                        (i) => (i - 1 + HERO_DISPLAY_SLIDES.length) % HERO_DISPLAY_SLIDES.length
                      )
                    }
                    aria-label="Previous showcase project"
                    className="w-9 h-9 rounded-xl bg-white/90 backdrop-blur-md border border-white/60 text-[#0F172A] hover:bg-white hover:text-[#0F766E] flex items-center justify-center shadow-md transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHeroSlideIndex((i) => (i + 1) % HERO_DISPLAY_SLIDES.length)
                    }
                    aria-label="Next showcase project"
                    className="w-9 h-9 rounded-xl bg-white/90 backdrop-blur-md border border-white/60 text-[#0F172A] hover:bg-white hover:text-[#0F766E] flex items-center justify-center shadow-md transition-all"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <div className="hidden sm:flex items-center gap-1.5 ml-1 px-2.5 py-1.5 rounded-xl bg-slate-950/50 backdrop-blur-md">
                    {HERO_DISPLAY_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setHeroSlideIndex(idx)}
                        aria-label={`Show hero project ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === heroSlideIndex
                            ? 'w-5 bg-[#D4A017]'
                            : 'w-1.5 bg-white/60 hover:bg-white'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Top Right Display Output Card: Verified Studio Output */}
                <motion.div
                  key={`top-${activeHero.id}`}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -3 }}
                  className="hidden sm:block absolute top-5 right-5 max-w-[255px] bg-white/95 backdrop-blur-md border border-white/70 rounded-xl p-3.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.35)] hover:shadow-[0_18px_38px_-10px_rgba(15,118,110,0.45)] transition-shadow z-10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-[#D4A017]" aria-hidden="true" />
                      {activeHero.badge}
                    </span>
                    <span className="text-xs font-semibold text-[#0F172A] tabular-nums inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-[#D4A017] fill-[#D4A017]" aria-hidden="true" />
                      {activeHero.rating}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-snug">
                    {activeHero.note}
                  </p>
                </motion.div>

                {/* Bottom Display Output Card: Live Provider Profile & Naira Quote Preview */}
                <motion.div
                  key={`bottom-${activeHero.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -3 }}
                  className="absolute bottom-5 left-5 right-5 sm:right-auto sm:w-[390px] bg-white/95 backdrop-blur-md border border-white/70 rounded-xl p-4 shadow-[0_20px_44px_-12px_rgba(15,23,42,0.45)] hover:shadow-[0_24px_48px_-12px_rgba(15,118,110,0.45)] transition-shadow z-10"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-10 h-10 rounded-full overflow-hidden border border-slate-200 shrink-0">
                        <SmartImage
                          src={activeHero.providerAvatar}
                          alt={activeHero.providerName}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {activeHero.providerName}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {activeHero.providerMeta}
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/providers/${activeHero.providerId}`}
                      className="p-2 rounded-lg bg-[#F1F5F9] hover:bg-[#0F766E] text-[#0F172A] hover:text-white transition-colors shrink-0"
                      aria-label={`Inspect ${activeHero.providerName} profile`}
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        {activeHero.metric1Label}
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {activeHero.metric1Value}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        {activeHero.metric2Label}
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {activeHero.metric2Value}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">Response</span>
                      <span className="font-semibold text-[#0F766E]">
                        {activeHero.responseTime}
                      </span>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DEDICATED TRUST METRICS STRIP WITH 5-SECOND BACKGROUND SLIDESHOW */}
      <section className="relative overflow-hidden bg-[#0F172A] border-b border-white/10 py-10 sm:py-12">
        <BackgroundSlideshow
          slides={STATS_BG_SLIDES}
          intervalMs={5000}
          scrimClassName="bg-gradient-to-r from-slate-950/72 via-[#0F172A]/60 to-slate-950/66"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[
            {
              stat: '600+',
              desc: 'Vetted specialists across 13 Nigerian sectors',
            },
            {
              stat: '100%',
              desc: 'Manual NIN, portfolio & credential screening',
            },
            {
              stat: 'Under 2 hrs',
              desc: 'Median first response from Lagos providers',
            },
            {
              stat: '₦0 Fees',
              desc: 'Free for clients to browse, post briefs & inquire',
            },
          ].map((item) => (
            <div
              key={item.stat}
              className="rounded-2xl bg-slate-950/72 backdrop-blur-md border border-white/15 hover:border-[#14B8A6]/60 p-4 sm:p-5 transition-all duration-200"
            >
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight">
                {item.stat}
              </p>
              <p className="text-xs sm:text-sm text-slate-200 mt-1.5 leading-snug">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. MOVING SKILL CATEGORIES (RIGHT TO LEFT) + 5-SECOND BACKGROUND SLIDESHOW */}
      <section className="relative overflow-hidden bg-[#0F172A] border-b border-white/10 py-16">
        <BackgroundSlideshow
          slides={CATEGORIES_BG_SLIDES}
          intervalMs={5000}
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A017]">
              13 Vetted Sectors
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              Explore Nigerian Skill Categories
            </h2>
            <p className="text-base text-slate-200 mt-2 max-w-2xl">
              From Ikoyi residential renovations to Lekki solar installations and CAC
              corporate filings, explore moving showcases across all 13 vetted sectors.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCategoriesPaused((p) => !p)}
              aria-label={categoriesPaused ? 'Resume category stream' : 'Pause category stream'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 bg-slate-950/72 backdrop-blur-md text-xs font-semibold text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] transition-colors"
            >
              {categoriesPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Play
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause
                </>
              )}
            </button>
            <Link
              href="/browse"
              className="group text-sm font-semibold text-[#5EEAD4] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              View all
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        <div
          className="relative z-10 marquee-group overflow-hidden py-2"
          data-paused={categoriesPaused ? 'true' : 'false'}
        >
          <div className="marquee-track">
            {[0, 1].map((dupIndex) => (
              <div
                key={`cat-set-${dupIndex}`}
                aria-hidden={dupIndex === 1}
                className="flex shrink-0 gap-4 pr-4"
              >
                {categories.map((category) => {
                  const photoSrc =
                    CATEGORY_IMAGES[category.slug] || GENERATED_IMAGES.hero;
                  return (
                    <Link
                      key={`${dupIndex}-${category.id}`}
                      href={`/category/${category.slug}`}
                      tabIndex={dupIndex === 1 ? -1 : undefined}
                      className="group glow-card shrink-0 w-[272px] sm:w-[296px] bg-slate-950/76 backdrop-blur-md border border-white/15 hover:border-[#14B8A6]/65 rounded-2xl overflow-hidden hover:-translate-y-1 flex flex-col justify-between"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                        <SmartImage
                          src={photoSrc}
                          alt={`${category.name} professionals in Nigeria`}
                          fill
                          sizes="(max-width: 640px) 272px, 296px"
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white">
                          <span className="w-9 h-9 rounded-xl bg-white/95 text-[#0F766E] group-hover:bg-[#0F766E] group-hover:text-white flex items-center justify-center shadow-sm transition-colors shrink-0">
                            <CategoryIcon name={category.iconName} className="w-4 h-4" />
                          </span>
                          <span className="text-xs font-semibold text-amber-200 tabular-nums drop-shadow-xs">
                            {category.providerCount} verified pros
                          </span>
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-white group-hover:text-[#5EEAD4] transition-colors truncate">
                            {category.name}
                          </h3>
                          <ArrowUpRight
                            className="w-4 h-4 text-[#5EEAD4] opacity-75 group-hover:opacity-100 transition-opacity shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed">
                          {category.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED LAGOS & NIGERIAN PROFESSIONALS (MOVING CARDS + 5s BACKGROUND SLIDESHOW) */}
      <section className="relative overflow-hidden bg-[#0F172A] border-b border-white/10 py-16">
        <BackgroundSlideshow
          slides={FEATURED_BG_SLIDES}
          intervalMs={5000}
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A017]">
              Audited Portfolios
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              Featured Lagos & Nigerian Professionals
            </h2>
            <p className="text-base text-slate-200 mt-2">
              Identity-verified specialists with high-resolution portfolios and audited client reviews.
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollFeaturedBy('prev')}
              aria-label="Previous featured professionals"
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-white/20 bg-slate-950/72 backdrop-blur-md text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollFeaturedBy('next')}
              aria-label="Next featured professionals"
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-white/20 bg-slate-950/72 backdrop-blur-md text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setFeaturedPaused((p) => !p)}
              aria-label={featuredPaused ? 'Resume featured professionals' : 'Pause featured professionals'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 bg-slate-950/72 backdrop-blur-md text-xs font-semibold text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] transition-colors"
            >
              {featuredPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Play
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause
                </>
              )}
            </button>
            <Link
              href="/browse"
              className="group text-sm font-semibold text-[#5EEAD4] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ml-1"
            >
              Browse all pros
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        <div
          className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
          onMouseEnter={() => setFeaturedHovered(true)}
          onMouseLeave={() => setFeaturedHovered(false)}
          onFocusCapture={() => setFeaturedHovered(true)}
          onBlurCapture={() => setFeaturedHovered(false)}
        >
          {uniqueFeaturedProviders.length === 0 ? (
            <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-200">
                No featured professionals selected yet. Browse the full vetted SkillNest directory.
              </p>
            </div>
          ) : (
            <div
              ref={featuredRailRef}
              className="flex gap-6 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-2"
            >
              {uniqueFeaturedProviders.map((provider) => (
                <div
                  key={provider.id}
                  className="w-[315px] sm:w-[360px] shrink-0 snap-start"
                >
                  <ProviderCard provider={provider} variant="dark" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. VERIFIED LAGOS PROJECT GALLERY (RIGHT TO LEFT MOVING GALLERY + 5s BACKGROUND SLIDESHOW) */}
      <section className="relative overflow-hidden bg-[#0F172A] border-b border-white/10 py-16">
        <BackgroundSlideshow
          slides={GALLERY_BG_SLIDES}
          intervalMs={5000}
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A017]">
              Live Work Showcase
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
              Verified Lagos Project Gallery
            </h2>
            <p className="text-base text-slate-200 mt-1.5 max-w-2xl">
              Real photographed handovers across Ikoyi, Victoria Island, Lekki, Yaba, and
              Ikeja GRA—inspect scopes before requesting a quote.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setGalleryPaused((p) => !p)}
              aria-label={galleryPaused ? 'Resume project gallery' : 'Pause project gallery'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 bg-slate-950/72 backdrop-blur-md text-xs font-semibold text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] transition-colors"
            >
              {galleryPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Play
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause
                </>
              )}
            </button>
          </div>
        </div>

        <div
          className="relative z-10 marquee-group overflow-hidden py-2"
          data-paused={galleryPaused ? 'true' : 'false'}
        >
          <div className="marquee-track">
            {[0, 1].map((dupIndex) => (
              <div
                key={`proj-set-${dupIndex}`}
                aria-hidden={dupIndex === 1}
                className="flex shrink-0 gap-5 pr-5"
              >
                {PROJECT_GALLERY.map((item) => (
                  <Link
                    key={`${dupIndex}-${item.id}`}
                    href={`/providers/${item.providerId}`}
                    tabIndex={dupIndex === 1 ? -1 : undefined}
                    className="group glow-card shrink-0 w-[305px] sm:w-[365px] rounded-2xl overflow-hidden border border-white/15 bg-slate-950/76 backdrop-blur-md hover:-translate-y-1.5 hover:border-[#14B8A6]/65"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                      <SmartImage
                        src={item.image}
                        alt={`${item.title} in ${item.location}`}
                        fill
                        sizes="(max-width: 640px) 305px, 365px"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />
                      <div className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl bg-white/90 backdrop-blur-md text-[#0F172A] group-hover:bg-[#0F766E] group-hover:text-white flex items-center justify-center shadow-md transition-colors">
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="absolute bottom-3.5 left-4 right-4 text-white">
                        <p className="text-[11px] font-semibold text-amber-300">
                          {item.category} · {item.location}
                        </p>
                        <h3 className="text-base font-bold leading-snug mt-0.5 line-clamp-1">
                          {item.title}
                        </h3>
                      </div>
                    </div>
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {item.providerName}
                        </p>
                        <p className="text-slate-300 mt-0.5">{item.timeline}</p>
                      </div>
                      <span className="font-bold text-[#5EEAD4] tabular-nums shrink-0">
                        {item.value}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. HOW SKILLNEST PROTECTS EVERY BOOKING + CLIENT OUTCOMES (5s BACKGROUND SLIDESHOW) */}
      <section className="relative overflow-hidden bg-[#0F172A] py-16 border-b border-white/10">
        <BackgroundSlideshow
          slides={TRUST_BG_SLIDES}
          intervalMs={5000}
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              How SkillNest protects every booking
            </h2>
            <p className="text-base text-slate-200 leading-relaxed">
              Every step is built around accountability—verifying real identities, real
              past projects, and clear written scope before work begins.
            </p>
            <div className="space-y-4 pt-2">
              {[
                {
                  title: '01. Search verified talent or post a brief',
                  body: 'Filter by Lagos neighborhood, starting Naira rate, rating, and NIN/CAC verification status—or publish a service request in under two minutes.',
                },
                {
                  title: '02. Inspect portfolios and message directly',
                  body: 'Review completed local builds, ask technical questions, and agree on milestone deliverables inside a documented inquiry thread.',
                },
                {
                  title: '03. Hire with confidence and leave an audited review',
                  body: "After project completion, your rating updates the provider's public trust record to guide future clients across Nigeria.",
                },
              ].map((step) => (
                <div
                  key={step.title}
                  className="glow-card p-4 rounded-2xl border border-white/15 bg-slate-950/74 backdrop-blur-md hover:border-[#14B8A6]/60"
                >
                  <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
            <Link
              href="/how-it-works"
              className="group inline-flex items-center gap-2 text-sm font-semibold text-[#5EEAD4] hover:text-white"
            >
              Read our vetting & safety standards
              <ArrowRight
                className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Verified client outcomes in Lagos
                </h3>
                <p className="text-xs text-slate-200 mt-0.5 tabular-nums">
                  Case {testimonialIndex + 1} of {TESTIMONIALS.length}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTestimonialIndex(
                      (i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length
                    )
                  }
                  aria-label="Previous testimonial"
                  className="w-9 h-9 rounded-xl border border-white/20 bg-slate-950/74 backdrop-blur-md text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length)
                  }
                  aria-label="Next testimonial"
                  className="w-9 h-9 rounded-xl border border-white/20 bg-slate-950/74 backdrop-blur-md text-white hover:border-[#14B8A6] hover:text-[#5EEAD4] flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.blockquote
                key={activeTestimonial.name}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="glow-card bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-7 sm:p-8 space-y-5 shadow-lg"
              >
                <p className="text-xs font-semibold text-[#D4A017]">
                  {activeTestimonial.project}
                </p>
                <p className="text-base sm:text-lg text-white leading-relaxed font-medium">
                  &ldquo;{activeTestimonial.quote}&rdquo;
                </p>
                <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <div>
                    <span className="font-semibold text-white">
                      {activeTestimonial.name}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{activeTestimonial.role}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[#5EEAD4] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeTestimonial.location}
                  </span>
                </footer>
              </motion.blockquote>
            </AnimatePresence>

            {/* Quick selector strip for other outcomes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TESTIMONIALS.map((item, idx) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setTestimonialIndex(idx)}
                  className={`p-3.5 rounded-xl border text-left transition-all duration-150 backdrop-blur-md ${
                    idx === testimonialIndex
                      ? 'bg-slate-950/88 border-[#14B8A6] shadow-[0_10px_24px_-12px_rgba(20,184,166,0.35)]'
                      : 'bg-slate-950/70 border-white/15 hover:bg-slate-950/82 hover:border-white/30'
                  }`}
                >
                  <p className="text-xs font-semibold text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate mt-0.5">
                    {item.location}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. CONVERSION BANNER WITH 5-SECOND BACKGROUND SLIDESHOW */}
      <section className="bg-[#0F172A] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="relative overflow-hidden bg-[#0F172A] border border-white/15 rounded-2xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-[0_24px_60px_-20px_rgba(2,6,23,0.75)]">
          <BackgroundSlideshow
            slides={CTA_BG_SLIDES}
            intervalMs={5000}
            scrimClassName="bg-gradient-to-r from-slate-950/72 via-[#0F172A]/60 to-slate-950/66"
          />
          <div className="relative z-10 max-w-2xl space-y-3">
            <p className="text-sm font-medium text-[#D4A017]">
              Ready to get started on SkillNest?
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Book a vetted Lagos professional today, or list your craft for free.
            </h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Clients browse and message at zero cost. Providers keep 100% of direct
              service agreements with optional verification and featured placement.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/browse"
              className="px-6 py-3 bg-[#0F766E] hover:bg-[#14B8A6] text-white text-sm font-semibold rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(20,184,166,0.45)] whitespace-nowrap"
            >
              Find a Pro
            </Link>
            <Link
              href="/signup?role=provider"
              className="px-6 py-3 bg-white hover:bg-slate-100 text-[#0F172A] text-sm font-semibold rounded-xl transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
            >
              Become a Provider
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
