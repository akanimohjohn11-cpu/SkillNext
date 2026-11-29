'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, LucideIcon } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';

export interface DashboardTabItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  tabs: DashboardTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  workspaceLabel?: string;
  displayName?: string;
  displaySubtitle?: string;
  signOutLabel?: string;
  onSignOutOverride?: () => void;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  workspaceLabel,
  displayName,
  displaySubtitle,
  signOutLabel,
  onSignOutOverride,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleSignOut = async () => {
    if (onSignOutOverride) {
      onSignOutOverride();
      return;
    }
    await logout();
    router.push('/');
    router.refresh();
  };

  return (
    <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[85vh]">
      <BackgroundSlideshow
        slides={SITE_SLIDESHOW_SETS.dashboard}
        intervalMs={5000}
        priorityFirst
        stickyViewport
        scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
      />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Navigation (240px–260px equivalent on 12-col grid) */}
          <aside className="lg:col-span-3 bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-xl p-4 space-y-5">
            <div className="pb-4 border-b border-white/15">
              <p className="text-xs font-medium text-[#5EEAD4]">
                {workspaceLabel ||
                  (user?.role === 'provider'
                    ? 'Provider Studio'
                    : user?.role === 'admin'
                      ? 'Platform Administration'
                      : 'Client Workspace')}
              </p>
              <p className="text-base font-bold text-white mt-0.5 truncate">
                {displayName || user?.fullName || 'SkillNest Member'}
              </p>
              <p className="text-xs text-slate-300 truncate">
                {displaySubtitle ?? user?.email}
              </p>
            </div>

            <nav className="space-y-1" aria-label="Dashboard sections">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#0F766E] text-white'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className={`text-xs tabular-nums font-semibold ${
                          active ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-white/15 space-y-2">
              <Link
                href="/browse"
                className="block w-full px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                Browse Public Directory →
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/15 rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                {signOutLabel || 'Sign Out'}
              </button>
            </div>
          </aside>

          {/* Main Workspace Viewport */}
          <div className="lg:col-span-9 space-y-6">
            <div className="bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-xl p-6">
              <p className="text-xs text-[#D4A017] font-medium mb-1">
                Dashboard / {title}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {title}
              </h1>
              <p className="text-sm text-slate-200 mt-1">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
