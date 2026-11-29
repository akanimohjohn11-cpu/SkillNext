import { Category } from '@/types';

export const LAGOS_LOCATIONS = [
  'All Lagos & Nigeria',
  'Victoria Island, Lagos',
  'Ikoyi, Lagos',
  'Lekki Phase 1, Lagos',
  'Ajah / Sangotedo, Lagos',
  'Ikeja GRA, Lagos',
  'Yaba, Lagos',
  'Surulere, Lagos',
  'Gbagada, Lagos',
  'Maryland, Lagos',
  'Festac, Lagos',
  'Wuse II, Abuja',
  'Maitama, Abuja',
  'GRA, Port Harcourt',
] as const;

export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cat-construction',
    name: 'Construction',
    slug: 'construction',
    description: 'COREN-certified structural engineers, architects, quantity surveyors, and master builders for residential and commercial builds.',
    iconName: 'HardHat',
    providerCount: 48,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-home-services',
    name: 'Home Services',
    slug: 'home-services',
    description: 'Vetted interior architects, solar & inverter technicians, industrial plumbers, and certified electricians across Lagos.',
    iconName: 'Home',
    providerCount: 92,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-automotive',
    name: 'Automotive',
    slug: 'automotive',
    description: 'Computerized diagnostics specialists, European & Japanese vehicle mechanics, fleet maintenance, and auto detailing.',
    iconName: 'Car',
    providerCount: 34,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-fashion-beauty',
    name: 'Fashion & Beauty',
    slug: 'fashion-beauty',
    description: 'Bespoke couture tailors, bridal stylists, editorial makeup artists, and traditional Aso-Oke ateliers.',
    iconName: 'Scissors',
    providerCount: 65,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-education',
    name: 'Education',
    slug: 'education',
    description: 'IGCSE, SAT, and JAMB private tutors, executive language coaches, and corporate technical trainers.',
    iconName: 'GraduationCap',
    providerCount: 41,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-technology',
    name: 'Technology',
    slug: 'technology',
    description: 'Full-stack product engineers, cybersecurity consultants, smart-home integrators, and cloud architects.',
    iconName: 'Laptop',
    providerCount: 74,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-food',
    name: 'Food',
    slug: 'food',
    description: 'Private executive chefs, corporate event caterers, pastry ateliers, and weekly gourmet meal preppers.',
    iconName: 'Utensils',
    providerCount: 53,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-agriculture',
    name: 'Agriculture',
    slug: 'agriculture',
    description: 'Agronomists, greenhouse & hydroponic system designers, poultry farm consultants, and landscape architects.',
    iconName: 'Sprout',
    providerCount: 22,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-creative',
    name: 'Creative',
    slug: 'creative',
    description: 'Commercial photographers, brand identity studios, architectural visualizers, and documentary filmmakers.',
    iconName: 'Camera',
    providerCount: 59,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-health',
    name: 'Health',
    slug: 'health',
    description: 'Licensed physiotherapists, home-care nurses, certified nutritionists, and executive wellness coaches.',
    iconName: 'HeartPulse',
    providerCount: 29,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-professional-services',
    name: 'Professional Services',
    slug: 'professional-services',
    description: 'CAC corporate lawyers, ICAN chartered accountants, tax advisors, and HR compliance specialists.',
    iconName: 'Briefcase',
    providerCount: 61,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'cat-security',
    name: 'Security',
    slug: 'security',
    description: 'Access-control engineers, IP CCTV surveillance specialists, executive protection, and estate security consultants.',
    iconName: 'ShieldCheck',
    providerCount: 19,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'cat-other',
    name: 'Other',
    slug: 'other',
    description: 'Specialized logistics coordinators, relocation concierges, marine surveyors, and bespoke craftspeople.',
    iconName: 'Layers',
    providerCount: 17,
    isFeatured: false,
    isActive: true,
  },
];

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const GENERATED_IMAGES = {
  logo: '/images/skillnext_logo_mark_1795712530619.jpg',
  hero: '/images/hero_real_lagos_studio_1795613164088.jpg',
  heroWaterfront: '/images/hero_lagos_waterfront_architecture_1795958084874.jpg',
  heroCraftsmanship: '/images/hero_lagos_craftsmanship_1795610608240.jpg',
  architectPortrait: '/images/portrait_real_architect_1795613163623.jpg',
  techPortrait: '/images/portrait_real_engineer_1795613163682.jpg',
  fashionPortrait: '/images/portrait_real_designer_1795613162948.jpg',
  lawyerPortrait: '/images/portrait_real_lawyer_1795712531313.jpg',
  builderPortrait: '/images/portrait_real_builder_1795712531875.jpg',
  residencePortfolio: '/images/portfolio_real_ikoyi_home_1795613163408.jpg',
  modernResidence: '/images/portfolio_modern_residence_1795610609164.jpg',
  solarPortfolio: '/images/portfolio_real_solar_wall_1795613163329.jpg',
  solarSetup: '/images/portfolio_solar_installation_1795610609345.jpg',
  atelierPortfolio: '/images/portfolio_real_atelier_1795712531529.jpg',
  boardroomPortfolio: '/images/portfolio_real_boardroom_1795712531608.jpg',
  techEngineering: '/images/craft_nigeria_tech_engineering_1795958085424.jpg',
  autoWorkshop: '/images/craft_lagos_automotive_workshop_1795958086216.jpg',
  culinaryKitchen: '/images/craft_nigeria_culinary_kitchen_1795958086443.jpg',
  constructionBuild: '/images/craft_lagos_construction_build_1795958086494.jpg',
  creativeStudio: '/images/craft_nigeria_creative_studio_1795958087845.jpg',
};

export const CATEGORY_IMAGES: Record<string, string> = {
  construction: GENERATED_IMAGES.constructionBuild,
  'home-services': GENERATED_IMAGES.residencePortfolio,
  automotive: GENERATED_IMAGES.autoWorkshop,
  'fashion-beauty': GENERATED_IMAGES.atelierPortfolio,
  education: GENERATED_IMAGES.boardroomPortfolio,
  technology: GENERATED_IMAGES.techEngineering,
  food: GENERATED_IMAGES.culinaryKitchen,
  agriculture: GENERATED_IMAGES.heroWaterfront,
  creative: GENERATED_IMAGES.creativeStudio,
  health: GENERATED_IMAGES.modernResidence,
  'professional-services': GENERATED_IMAGES.hero,
  security: GENERATED_IMAGES.solarPortfolio,
  other: GENERATED_IMAGES.heroCraftsmanship,
};

export interface SiteSlide {
  src: string;
  alt: string;
}

export const SITE_SLIDESHOW_SETS: Record<
  'marketplace' | 'pricing' | 'howItWorks' | 'about' | 'contact' | 'auth' | 'legal' | 'dashboard',
  SiteSlide[]
> = {
  marketplace: [
    { src: GENERATED_IMAGES.heroWaterfront, alt: 'Contemporary Ikoyi waterfront residence in Lagos' },
    { src: GENERATED_IMAGES.constructionBuild, alt: 'COREN structural engineering and build team in Lagos' },
    { src: GENERATED_IMAGES.solarPortfolio, alt: 'Hybrid lithium solar installation in Lekki Phase 1' },
    { src: GENERATED_IMAGES.techEngineering, alt: 'Nigerian software and cloud engineers collaborating in Lagos' },
    { src: GENERATED_IMAGES.atelierPortfolio, alt: 'Bespoke couture and tailoring atelier in Ikeja GRA' },
    { src: GENERATED_IMAGES.creativeStudio, alt: 'Commercial photography and visual production studio in Lagos' },
  ],
  pricing: [
    { src: GENERATED_IMAGES.boardroomPortfolio, alt: 'Victoria Island executive corporate advisory boardroom' },
    { src: GENERATED_IMAGES.hero, alt: 'Nigerian architects reviewing timber samples and project plans' },
    { src: GENERATED_IMAGES.solarSetup, alt: 'Commercial solar installation across Lagos estates' },
    { src: GENERATED_IMAGES.residencePortfolio, alt: 'Luxury residential architectural interior in Ikoyi' },
  ],
  howItWorks: [
    { src: GENERATED_IMAGES.hero, alt: 'Architects and builders verifying project specifications in Lagos' },
    { src: GENERATED_IMAGES.constructionBuild, alt: 'Vetted civil engineering site inspection in Lagos' },
    { src: GENERATED_IMAGES.solarPortfolio, alt: 'Commissioned hybrid solar wall installation in Lekki' },
    { src: GENERATED_IMAGES.boardroomPortfolio, alt: 'Verified corporate governance and legal studio in Victoria Island' },
  ],
  about: [
    { src: GENERATED_IMAGES.heroWaterfront, alt: 'Ikoyi waterfront architecture in Lagos at golden hour' },
    { src: GENERATED_IMAGES.residencePortfolio, alt: 'Completed Ikoyi residence interior architecture finish' },
    { src: GENERATED_IMAGES.heroCraftsmanship, alt: 'Nigerian master craftsmanship and precision studio work' },
    { src: GENERATED_IMAGES.techEngineering, alt: 'Modern Nigerian technology engineering workspace' },
  ],
  contact: [
    { src: GENERATED_IMAGES.boardroomPortfolio, alt: 'Victoria Island corporate client desk in Lagos' },
    { src: GENERATED_IMAGES.hero, alt: 'SkillNest consultation studio in Victoria Island Lagos' },
    { src: GENERATED_IMAGES.modernResidence, alt: 'Completed architectural living space in Lagos' },
    { src: GENERATED_IMAGES.creativeStudio, alt: 'Lagos brand and production studio' },
  ],
  auth: [
    { src: GENERATED_IMAGES.heroWaterfront, alt: 'Ikoyi waterfront residence in Lagos' },
    { src: GENERATED_IMAGES.atelierPortfolio, alt: 'Ikeja GRA couture studio craftsmanship' },
    { src: GENERATED_IMAGES.solarSetup, alt: 'Solar power installation by verified engineers in Lagos' },
    { src: GENERATED_IMAGES.techEngineering, alt: 'Nigerian technology professionals at work' },
  ],
  legal: [
    { src: GENERATED_IMAGES.boardroomPortfolio, alt: 'Nigerian commercial law and corporate governance room' },
    { src: GENERATED_IMAGES.hero, alt: 'Architectural documentation and contracts review in Lagos' },
    { src: GENERATED_IMAGES.modernResidence, alt: 'Completed verified Lagos property project' },
  ],
  dashboard: [
    { src: GENERATED_IMAGES.heroWaterfront, alt: 'Ikoyi waterfront residential architecture in Lagos' },
    { src: GENERATED_IMAGES.boardroomPortfolio, alt: 'Victoria Island corporate workspace' },
    { src: GENERATED_IMAGES.solarPortfolio, alt: 'Hybrid lithium solar power installation in Lekki' },
    { src: GENERATED_IMAGES.culinaryKitchen, alt: 'Executive culinary studio in Lagos' },
    { src: GENERATED_IMAGES.autoWorkshop, alt: 'Computerized automotive diagnostics workshop in Ikeja' },
  ],
};

export function getCategorySlides(slug: string, name: string): SiteSlide[] {
  const lead = CATEGORY_IMAGES[slug] || GENERATED_IMAGES.hero;
  const fallbackSlides = SITE_SLIDESHOW_SETS.marketplace.filter((s) => s.src !== lead);
  return [{ src: lead, alt: `${name} professionals and verified builds in Nigeria` }, ...fallbackSlides];
}

