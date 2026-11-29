'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { GENERATED_IMAGES, SEED_CATEGORIES } from '@/lib/constants';
import { CategoryIcon } from '@/components/CategoryIcon';

const NAV_LINKS = [
  { href: '/browse', label: 'Browse Pros' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'About' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const dashboardHref =
    user?.role === 'provider'
      ? '/dashboard/provider'
      : user?.role === 'admin'
        ? '/dashboard/admin'
        : '/dashboard/client';

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSignOut = async () => {
    await logout();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0F172A]/88 backdrop-blur-xl border-b border-white/10 shadow-[0_8px_30px_-14px_rgba(2,6,23,0.75)]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        {/* Zone 1: Custom Image Logo Mark + Styled SkillNest Wordmark */}
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14B8A6]"
        >
          <span className="relative w-9 h-9 rounded-xl overflow-hidden ring-1 ring-[#D4A017]/55 shadow-sm transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_0_20px_-3px_rgba(20,184,166,0.5)]">
            <Image
              src={GENERATED_IMAGES.logo}
              alt="SkillNest emblem"
              width={36}
              height={36}
              priority
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="font-display text-[22px] leading-none tracking-[-0.03em] select-none flex items-baseline">
            <span className="font-bold text-white">Skill</span>
            <span className="font-semibold text-[#14B8A6] ml-[1px] relative">
              Nest
              <span
                aria-hidden="true"
                className="block h-[2.5px] w-full bg-gradient-to-r from-[#14B8A6] via-[#D4A017] to-[#D4A017] rounded-full mt-[1px] origin-left scale-x-75 group-hover:scale-x-100 transition-transform duration-200"
              />
            </span>
          </span>
        </Link>

        {/* Zone 2: Clean single-line nav links + modern Categories Drawdown */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          <Link
            href="/browse"
            className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors duration-150 ${
              pathname === '/browse'
                ? 'text-white border-[#14B8A6]'
                : 'border-transparent hover:text-white hover:border-white/30'
            }`}
          >
            Browse Pros
          </Link>

          {/* Desktop Categories Drawdown Trigger & Panel */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCatMenuOpen((o) => !o)}
              aria-expanded={catMenuOpen}
              className={`group inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl border transition-all duration-200 ${
                pathname.startsWith('/category') || catMenuOpen
                  ? 'bg-[#0F766E]/30 text-white border-[#14B8A6]/50 shadow-[0_0_20px_-6px_rgba(20,184,166,0.4)]'
                  : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10 hover:text-white hover:border-[#14B8A6]/45'
              }`}
            >
              <span>Categories</span>
              <span className="w-5 h-5 rounded-md bg-slate-900/80 border border-white/15 flex items-center justify-center group-hover:border-[#14B8A6]/45 transition-colors">
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#5EEAD4] transition-transform duration-200 ${
                    catMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            <AnimatePresence>
              {catMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 top-full mt-3 w-[560px] bg-slate-950/92 backdrop-blur-xl border border-white/15 rounded-2xl shadow-[0_24px_60px_-15px_rgba(2,6,23,0.8)] p-4 z-50"
                >
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#14B8A6]" />
                      <span className="text-xs font-semibold text-slate-300">
                        Verified Nigerian Service Sectors
                      </span>
                    </div>
                    <Link
                      href="/browse"
                      onClick={() => setCatMenuOpen(false)}
                      className="text-xs font-semibold text-[#5EEAD4] hover:text-white inline-flex items-center gap-1"
                    >
                      All 13 categories
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SEED_CATEGORIES.slice(0, 8).map((cat, idx) => (
                      <motion.div
                        key={cat.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, delay: idx * 0.02 }}
                      >
                        <Link
                          href={`/category/${cat.slug}`}
                          onClick={() => setCatMenuOpen(false)}
                          className="group flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-[#0F766E]/25 border border-white/10 hover:border-[#14B8A6]/45 transition-all duration-150"
                        >
                          <span className="w-9 h-9 rounded-lg bg-[#0F766E]/25 text-[#5EEAD4] group-hover:bg-[#0F766E] group-hover:text-white flex items-center justify-center shrink-0 transition-all duration-150 group-hover:scale-105">
                            <CategoryIcon name={cat.iconName} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-white group-hover:text-[#5EEAD4] truncate">
                              {cat.name}
                            </p>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              {cat.providerCount} verified pros
                            </p>
                          </div>
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
                    <span>Looking for vetted engineers, solar or legal specialists?</span>
                    <Link
                      href="/signup?role=provider"
                      onClick={() => setCatMenuOpen(false)}
                      className="font-semibold text-[#D4A017] hover:underline whitespace-nowrap"
                    >
                      Join SkillNest →
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {NAV_LINKS.slice(1).map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors duration-150 ${
                  active
                    ? 'text-white border-[#14B8A6]'
                    : 'border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <Link
              href={dashboardHref}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#14B8A6] rounded-xl shadow-xs hover:shadow-[0_10px_24px_-8px_rgba(20,184,166,0.55)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#14B8A6] rounded-xl shadow-xs hover:shadow-[0_10px_24px_-8px_rgba(20,184,166,0.55)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Modern Sleek Mobile Drawdown Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className={`md:hidden group relative inline-flex items-center gap-2.5 h-10 pl-3 pr-2.5 rounded-xl border text-xs font-semibold transition-all duration-200 ${
            mobileOpen
              ? 'bg-[#0F766E] text-white border-[#14B8A6] shadow-[0_12px_28px_-10px_rgba(20,184,166,0.5)]'
              : 'bg-white/10 text-white border-white/20 hover:border-[#14B8A6]/60'
          }`}
        >
          <span>{mobileOpen ? 'Close' : 'Menu'}</span>
          <span
            className={`w-6 h-6 rounded-lg flex flex-col items-center justify-center gap-[4px] transition-colors ${
              mobileOpen
                ? 'bg-slate-950/30'
                : 'bg-white/10 group-hover:bg-[#14B8A6]/20'
            }`}
            aria-hidden="true"
          >
            <span
              className={`block h-[1.75px] rounded-full transition-all duration-200 ${
                mobileOpen
                  ? 'w-3.5 bg-amber-300 rotate-45 translate-y-[2.8px]'
                  : 'w-3.5 bg-[#5EEAD4]'
              }`}
            />
            <span
              className={`block h-[1.75px] rounded-full transition-all duration-200 ${
                mobileOpen
                  ? 'w-3.5 bg-amber-300 -rotate-45 -translate-y-[2.8px]'
                  : 'w-2.5 bg-white self-end mr-[5px] group-hover:w-3.5 group-hover:mr-0'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Modern Glassmorphic Mobile Drawdown Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden bg-[#0F172A]/95 backdrop-blur-xl border-b border-white/15 px-4 py-5 space-y-4 shadow-2xl"
          >
            <nav className="grid grid-cols-1 gap-1.5" aria-label="Mobile navigation">
              {[
                { href: '/browse', label: 'Browse Professionals' },
                { href: '/category/construction', label: 'Explore Categories' },
                { href: '/how-it-works', label: 'How SkillNest Works' },
                { href: '/pricing', label: 'Pricing & Plans' },
                { href: '/about', label: 'About SkillNest' },
                { href: '/contact', label: 'Contact Lagos Desk' },
              ].map((item, idx) => (
                <motion.div
                  key={item.href}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.15, delay: idx * 0.025 }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-[#5EEAD4] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
              {user ? (
                <>
                  <Link
                    href={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 px-4 text-center text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#14B8A6] rounded-xl"
                  >
                    Open Dashboard ({user.fullName})
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full py-2.5 px-4 text-center text-sm font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-xl"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 px-4 text-center text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#14B8A6] rounded-xl"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 px-4 text-center text-sm font-semibold text-white border border-white/25 hover:bg-white/10 rounded-xl"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
