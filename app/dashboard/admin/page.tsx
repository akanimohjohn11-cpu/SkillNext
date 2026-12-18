'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  MailCheck,
  MessageSquareWarning,
  Pencil,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { DashboardShell } from '@/components/DashboardShell';
import { PasswordInput } from '@/components/PasswordInput';
import { SmartImage } from '@/components/SmartImage';
import { formatNaira, LAGOS_LOCATIONS, SITE_SLIDESHOW_SETS } from '@/lib/constants';
import {
  Category,
  ContactSubmission,
  ProviderProfile,
  RequestStatus,
  Review,
  ServiceRequest,
  UserProfile,
  VerificationStatus,
  VerificationSubmission,
} from '@/types';

interface AdminReviewRow extends Review {
  providerName: string;
  providerBusiness: string;
}

interface ProviderEditDraft {
  providerId: string;
  fullName: string;
  businessName: string;
  headline: string;
  location: string;
  startingPriceNgn: string;
  verificationStatus: VerificationStatus;
  cacRegistered: boolean;
  ninVerified: boolean;
  isFeatured: boolean;
}

const REQUEST_STATUS_OPTIONS: { value: RequestStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_review', label: 'In Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('featured');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [verifications, setVerifications] = useState<VerificationSubmission[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [contacts, setContacts] = useState<ContactSubmission[]>([]);
  const [inquiriesCount, setInquiriesCount] = useState(0);
  const [supabaseAdminWriteReady, setSupabaseAdminWriteReady] = useState(true);
  const [supabaseWriteIssueReason, setSupabaseWriteIssueReason] = useState<string | null>(null);

  // Filters & drafts
  const [providerQuery, setProviderQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<
    'all' | 'featured' | 'non_featured' | 'pending'
  >('all');
  const [editingProvider, setEditingProvider] = useState<ProviderEditDraft | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [verificationNotes, setVerificationNotes] = useState<Record<string, string>>({});

  // Add category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [adminError, setAdminError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Ephemeral in-memory admin token (never persisted in cookies, localStorage, or sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [gateChecked, setGateChecked] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [isClaimed, setIsClaimed] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeSubmitting, setPasscodeSubmitting] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');

  const [loaded, setLoaded] = useState(false);

  const hydrateAdminPayload = useCallback((d: Record<string, unknown>) => {
    setUsers(Array.isArray(d.users) ? (d.users as UserProfile[]) : []);
    setProviders(Array.isArray(d.providers) ? (d.providers as ProviderProfile[]) : []);
    setCategories(Array.isArray(d.categories) ? (d.categories as Category[]) : []);
    setVerifications(
      Array.isArray(d.verifications) ? (d.verifications as VerificationSubmission[]) : []
    );
    setReviews(Array.isArray(d.reviews) ? (d.reviews as AdminReviewRow[]) : []);
    setRequests(Array.isArray(d.requests) ? (d.requests as ServiceRequest[]) : []);
    setContacts(Array.isArray(d.contacts) ? (d.contacts as ContactSubmission[]) : []);
    setInquiriesCount(typeof d.inquiriesCount === 'number' ? d.inquiriesCount : 0);
    setSupabaseAdminWriteReady(
      d.supabaseAdminWriteReady === undefined ? true : Boolean(d.supabaseAdminWriteReady)
    );
    setSupabaseWriteIssueReason(
      typeof d.supabaseWriteIssueReason === 'string' ? d.supabaseWriteIssueReason : null
    );
  }, []);

  const loadAdminData = useCallback(
    async (token: string) => {
      try {
        const res = await fetch('/api/admin', {
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.status === 401 || res.status === 403) {
          setAdminToken(null);
          setLoaded(false);
          return;
        }
        if (res.ok) {
          const d = await res.json();
          hydrateAdminPayload(d);
        }
      } finally {
        setLoaded(true);
      }
    },
    [hydrateAdminPayload]
  );

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setEnvConfigured(Boolean(d.envConfigured));
        setIsClaimed(Boolean(d.isClaimed));
      })
      .finally(() => {
        if (active) setGateChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin', {
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${adminToken}`,
          },
        });
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          setAdminToken(null);
          setLoaded(false);
          return;
        }
        if (res.ok) {
          const d = await res.json();
          hydrateAdminPayload(d);
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [adminToken, hydrateAdminPayload]);

  const loading = !gateChecked || (Boolean(adminToken) && !loaded);

  const handleAdminPasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError('');
    setPasscodeSubmitting(true);

    const action = !envConfigured && !isClaimed ? 'claim' : 'login';
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
        },
        body: JSON.stringify({ action, passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.adminToken) {
        setPasscodeError(data.error || 'Incorrect password');
      } else {
        setPasscodeInput('');
        setIsClaimed(true);
        setLoaded(false);
        setAdminToken(data.adminToken);
      }
    } catch {
      setPasscodeError('Network error while verifying admin password.');
    } finally {
      setPasscodeSubmitting(false);
    }
  };

  const runAdminAction = async (
    payload: Record<string, unknown>,
    successText = 'Platform update applied.',
    key?: string
  ): Promise<boolean> => {
    if (!adminToken) return false;
    setAdminMessage('');
    setAdminError('');
    setBusyKey(key || String(payload.action || 'busy'));
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SkillNestClient',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setLoaded(false);
        return false;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminError(data.error || 'Unable to apply admin change.');
        return false;
      }
      await loadAdminData(adminToken);
      setAdminMessage(successText);
      return true;
    } catch {
      setAdminError('Network error while saving admin change.');
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catDesc.trim()) return;
    const ok = await runAdminAction(
      {
        action: 'create_category',
        name: catName,
        description: catDesc,
        iconName: 'Briefcase',
      },
      `Category "${catName.trim()}" created.`
    );
    if (ok) {
      setCatName('');
      setCatDesc('');
    }
  };

  const startEditProvider = (provider: ProviderProfile) => {
    setProviderFilter('all');
    setProviderQuery('');
    setEditingProvider({
      providerId: provider.id,
      fullName: provider.fullName,
      businessName: provider.businessName,
      headline: provider.headline,
      location: provider.location,
      startingPriceNgn: String(provider.startingPriceNgn),
      verificationStatus: provider.verificationStatus,
      cacRegistered: provider.cacRegistered,
      ninVerified: provider.ninVerified,
      isFeatured: provider.isFeatured,
    });
    setTimeout(() => {
      document
        .getElementById(`provider-row-${provider.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveProviderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProvider) return;
    const price = Number(editingProvider.startingPriceNgn);
    const ok = await runAdminAction(
      {
        action: 'update_provider_details',
        providerId: editingProvider.providerId,
        fullName: editingProvider.fullName.trim(),
        businessName: editingProvider.businessName.trim(),
        headline: editingProvider.headline.trim(),
        location: editingProvider.location,
        startingPriceNgn: Number.isFinite(price) && price >= 0 ? Math.round(price) : 50000,
        verificationStatus: editingProvider.verificationStatus,
        cacRegistered: editingProvider.cacRegistered,
        ninVerified: editingProvider.ninVerified,
        isFeatured: editingProvider.isFeatured,
      },
      `Updated "${editingProvider.fullName.trim()}" (${editingProvider.businessName.trim()}).`,
      `edit-${editingProvider.providerId}`
    );
    if (ok) {
      setEditingProvider(null);
    }
  };

  const providerByUserId = useMemo(() => {
    const map = new Map<string, ProviderProfile>();
    for (const p of providers) {
      if (p.userId) map.set(p.userId, p);
    }
    return map;
  }, [providers]);

  const featuredProviders = useMemo(
    () => providers.filter((p) => p.isFeatured),
    [providers]
  );

  const filteredProviders = useMemo(() => {
    const q = providerQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (providerFilter === 'featured' && !p.isFeatured) return false;
      if (providerFilter === 'non_featured' && p.isFeatured) return false;
      if (
        providerFilter === 'pending' &&
        p.verificationStatus !== 'pending' &&
        p.verificationStatus !== 'unverified'
      ) {
        return false;
      }
      if (!q) return true;
      return [p.fullName, p.businessName, p.categoryName, p.location, p.headline]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [providers, providerQuery, providerFilter]);

  const pendingSignups = useMemo(() => {
    return users.filter((u) => {
      if (u.role === 'admin') return false;
      if (!u.isActive || u.emailConfirmed === false) return true;
      if (u.role === 'provider') {
        const prov = providerByUserId.get(u.id);
        return !prov || prov.verificationStatus !== 'verified';
      }
      return false;
    });
  }, [users, providerByUserId]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.fullName, u.email, u.location, u.role].join(' ').toLowerCase().includes(q)
    );
  }, [users, userQuery]);

  if (loading) {
    return (
      <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[82vh] py-12">
        <BackgroundSlideshow
          slides={SITE_SLIDESHOW_SETS.dashboard}
          intervalMs={5000}
          priorityFirst
          stickyViewport
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-64 bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!adminToken) {
    const needsSetup = !envConfigured && !isClaimed;
    return (
      <div className="relative overflow-x-clip bg-[#0F172A] text-white min-h-[82vh] py-16 px-4 sm:px-6 flex items-center justify-center">
        <BackgroundSlideshow
          slides={SITE_SLIDESHOW_SETS.dashboard}
          intervalMs={5000}
          priorityFirst
          stickyViewport
          scrimClassName="bg-gradient-to-r from-slate-950/74 via-[#0F172A]/62 to-slate-950/68"
        />
        <div className="relative z-10 max-w-md w-full mx-auto bg-slate-950/76 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#D4A017]">
              SkillNest Administration
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {needsSetup ? 'Set Admin Password' : 'Admin Console'}
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              {needsSetup
                ? 'First-run setup: enter your admin password to activate the SkillNest Admin Console.'
                : 'Enter your admin password to access the dashboard.'}
            </p>
          </div>

          <form onSubmit={handleAdminPasscodeSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password-input"
                className="block text-xs font-medium text-slate-200 mb-1"
              >
                Password
              </label>
              <PasswordInput
                id="admin-password-input"
                required
                autoComplete="off"
                minLength={needsSetup ? 6 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter admin password"
                className="w-full h-11 px-3 bg-white/95 text-[#0F172A] placeholder:text-slate-500 border border-white/25 rounded-lg text-sm focus:outline-none focus:border-[#5EEAD4]"
              />
            </div>

            {passcodeError && (
              <p className="text-xs font-medium text-red-200 bg-red-950/60 border border-red-400/40 rounded-lg p-2.5">
                {passcodeError}
              </p>
            )}

            <button
              type="submit"
              disabled={passcodeSubmitting}
              className="w-full py-3 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {passcodeSubmitting
                ? 'Verifying...'
                : needsSetup
                  ? 'Save Password & Unlock'
                  : 'Unlock Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const pendingVerifications = verifications.filter((v) => v.status === 'pending');

  return (
    <DashboardShell
      title="Admin Operations Console"
      subtitle="Curate featured Lagos & Nigerian professionals, approve signups, verify credentials, and manage platform operations."
      workspaceLabel="Platform Administration"
      displayName="SkillNest Admin"
      displaySubtitle="Password-verified session"
      signOutLabel="Lock Admin Console"
      onSignOutOverride={() => {
        setAdminToken(null);
        setLoaded(false);
        setPasscodeInput('');
        setPasscodeError('');
      }}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabs={[
        {
          id: 'featured',
          label: 'Featured & Providers',
          icon: Star,
          badge: featuredProviders.length,
        },
        {
          id: 'users',
          label: 'Signups & Users',
          icon: Users,
          badge: pendingSignups.length > 0 ? pendingSignups.length : users.length,
        },
        {
          id: 'verifications',
          label: 'Verification Queue',
          icon: ShieldAlert,
          badge: pendingVerifications.length,
        },
        {
          id: 'categories',
          label: 'Categories',
          icon: FolderKanban,
          badge: categories.length,
        },
        {
          id: 'moderation',
          label: 'Review Moderation',
          icon: MessageSquareWarning,
          badge: reviews.length,
        },
        {
          id: 'operations',
          label: 'Requests & Inbox',
          icon: ClipboardList,
          badge: requests.length + contacts.length,
        },
      ]}
    >
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Featured Pros</p>
          <p className="text-2xl font-bold text-[#D4A017] tabular-nums mt-1">
            {featuredProviders.length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Pending Signups / Vetting</p>
          <p className="text-2xl font-bold text-[#5EEAD4] tabular-nums mt-1">
            {pendingSignups.length + pendingVerifications.length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Registered Users</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">
            {users.length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Requests & Inquiries</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">
            {requests.length + inquiriesCount}
          </p>
        </div>
      </div>

      {!supabaseAdminWriteReady && (
        <div className="p-3.5 bg-amber-950/65 border border-amber-400/40 text-xs text-amber-100 rounded-lg leading-relaxed">
          <strong className="font-semibold text-amber-200">Supabase Admin Write Access:</strong>{' '}
          {supabaseWriteIssueReason === 'service_role_table_grant' ? (
            <>
              <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> is loaded, but PostgreSQL returned{' '}
              <code className="font-mono">permission denied</code> for <code className="font-mono">service_role</code>. Run{' '}
              <code className="font-mono">GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;</code> in your Supabase SQL Editor (or sign in as a Supabase user with <code className="font-mono">role = &apos;admin&apos;</code>) so admin edits save to Supabase.
            </>
          ) : (
            <>
              You are viewing live Supabase records without <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{' '}
              <code className="font-mono">.env.local</code>. Add <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> (or sign in as a Supabase user with <code className="font-mono">role = &apos;admin&apos;</code>) so edits to professionals and user approvals persist to Supabase.
            </>
          )}
        </div>
      )}

      {adminMessage && (
        <div className="p-3 bg-[#0F766E]/25 border border-[#5EEAD4]/35 text-xs font-medium text-[#5EEAD4] rounded-lg flex items-center justify-between gap-3">
          <span>{adminMessage}</span>
          <button
            type="button"
            onClick={() => setAdminMessage('')}
            aria-label="Dismiss notice"
            className="text-[#5EEAD4] hover:text-white"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {adminError && (
        <div className="p-3 bg-red-950/70 border border-red-400/40 text-xs font-medium text-red-200 rounded-lg flex items-center justify-between gap-3">
          <span>{adminError}</span>
          <button
            type="button"
            onClick={() => setAdminError('')}
            aria-label="Dismiss error"
            className="text-red-200 hover:text-white"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* TAB 1: FEATURED & PROVIDERS */}
      {activeTab === 'featured' && (
        <div className="space-y-6">
          {/* Active Featured List */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Homepage Featured Professionals ({featuredProviders.length})
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Selected professionals appear in the Homepage Featured showcase. Click Edit on any professional below to rename or update their listing.
                </p>
              </div>
            </div>

            {featuredProviders.length === 0 ? (
              <p className="text-sm text-slate-300 py-2">
                No providers are pinned as featured yet — the homepage automatically displays your directory professionals ({providers.length}) below until you toggle &ldquo;Feature on Home&rdquo; on specific listings.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {featuredProviders.map((prov) => (
                  <div
                    key={prov.id}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-[#D4A017]/35 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-11 h-11 rounded-full overflow-hidden border border-white/25 shrink-0 bg-slate-800">
                        <SmartImage
                          src={prov.avatarUrl}
                          alt={prov.fullName}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {prov.fullName}
                        </p>
                        <p className="text-xs text-slate-300 truncate">
                          {prov.businessName} · {prov.location}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditProvider(prov)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-medium text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `feat-${prov.id}`}
                        onClick={() =>
                          runAdminAction(
                            {
                              action: 'toggle_provider_featured',
                              providerId: prov.id,
                              isFeatured: false,
                            },
                            `Removed ${prov.fullName} from featured showcase.`,
                            `feat-${prov.id}`
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-xs font-semibold text-red-200 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* All Providers Directory & Editor */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  All Professionals Directory ({filteredProviders.length})
                </h2>
                <p className="text-xs text-slate-300">
                  Add or remove featured listings, approve provider credentials, and edit studio pricing or headlines.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={providerQuery}
                    onChange={(e) => setProviderQuery(e.target.value)}
                    placeholder="Search providers..."
                    className="h-9 pl-8 pr-3 bg-white/95 text-[#0F172A] placeholder:text-slate-500 border border-white/25 rounded-lg text-xs focus:outline-none focus:border-[#5EEAD4]"
                  />
                </div>
                <select
                  value={providerFilter}
                  onChange={(e) =>
                    setProviderFilter(
                      e.target.value as 'all' | 'featured' | 'non_featured' | 'pending'
                    )
                  }
                  aria-label="Filter professionals"
                  className="h-9 px-3 bg-white/95 text-[#0F172A] border border-white/25 rounded-lg text-xs font-medium"
                >
                  <option value="all">All Providers</option>
                  <option value="featured">Featured Only</option>
                  <option value="non_featured">Non-Featured</option>
                  <option value="pending">Pending Verification</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-white/10">
              {filteredProviders.map((prov) => {
                const isEditing = editingProvider?.providerId === prov.id;
                return (
                  <div
                    key={prov.id}
                    id={`provider-row-${prov.id}`}
                    className="py-4 first:pt-0 last:pb-0 space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/20 shrink-0 bg-slate-800">
                          <SmartImage
                            src={prov.avatarUrl}
                            alt={prov.fullName}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-white">{prov.fullName}</p>
                            <span className="text-xs text-slate-300">· {prov.businessName}</span>
                            {prov.isFeatured && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4A017]">
                                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                                Featured
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-semibold capitalize ${
                                prov.verificationStatus === 'verified'
                                  ? 'text-[#5EEAD4]'
                                  : prov.verificationStatus === 'rejected'
                                    ? 'text-red-300'
                                    : 'text-amber-300'
                              }`}
                            >
                              {prov.verificationStatus}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 line-clamp-1">{prov.headline}</p>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {prov.categoryName} · {prov.location} · From{' '}
                            {formatNaira(prov.startingPriceNgn)}
                            {prov.ninVerified ? ' · NIN Verified' : ''}
                            {prov.cacRegistered ? ' · CAC Registered' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyKey === `feat-${prov.id}`}
                          onClick={() =>
                            runAdminAction(
                              {
                                action: 'toggle_provider_featured',
                                providerId: prov.id,
                                isFeatured: !prov.isFeatured,
                              },
                              prov.isFeatured
                                ? `Unfeatured ${prov.fullName}.`
                                : `Added ${prov.fullName} to Featured Professionals.`,
                              `feat-${prov.id}`
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            prov.isFeatured
                              ? 'bg-[#D4A017]/20 text-amber-200 border-[#D4A017]/50 hover:bg-[#D4A017]/30'
                              : 'bg-slate-900/80 text-white border-white/20 hover:border-[#D4A017]/60'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${prov.isFeatured ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                          {prov.isFeatured ? 'Featured' : 'Feature on Home'}
                        </button>

                        {prov.verificationStatus !== 'verified' && (
                          <button
                            type="button"
                            disabled={busyKey === `verify-${prov.id}`}
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: 'update_provider_details',
                                  providerId: prov.id,
                                  verificationStatus: 'verified',
                                  ninVerified: true,
                                },
                                `Verified provider studio for ${prov.fullName}.`,
                                `verify-${prov.id}`
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5E58] text-white text-xs font-semibold"
                          >
                            <Award className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve & Verify
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingProvider(null) : startEditProvider(prov)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-white/20 hover:bg-slate-800 text-xs font-semibold text-white"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          {isEditing ? 'Close' : 'Edit'}
                        </button>
                      </div>
                    </div>

                    {isEditing && editingProvider && (
                      <form
                        onSubmit={handleSaveProviderEdit}
                        className="p-4 rounded-xl bg-slate-900/90 border border-[#5EEAD4]/35 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Professional Full Name (shown on cards)
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              value={editingProvider.fullName}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  fullName: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Studio / Business Name
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              value={editingProvider.businessName}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  businessName: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Location
                            </label>
                            <select
                              value={editingProvider.location}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  location: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            >
                              {LAGOS_LOCATIONS.filter((l) => l !== 'All Lagos & Nigeria').map(
                                (loc) => (
                                  <option key={loc} value={loc}>
                                    {loc}
                                  </option>
                                )
                              )}
                              {!LAGOS_LOCATIONS.includes(
                                editingProvider.location as (typeof LAGOS_LOCATIONS)[number]
                              ) && (
                                <option value={editingProvider.location}>
                                  {editingProvider.location}
                                </option>
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Starting Price (NGN)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={editingProvider.startingPriceNgn}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  startingPriceNgn: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Verification Status
                            </label>
                            <select
                              value={editingProvider.verificationStatus}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  verificationStatus: e.target.value as VerificationStatus,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            >
                              <option value="verified">Verified</option>
                              <option value="pending">Pending</option>
                              <option value="unverified">Unverified</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              Professional Headline
                            </label>
                            <input
                              type="text"
                              required
                              minLength={5}
                              value={editingProvider.headline}
                              onChange={(e) =>
                                setEditingProvider({
                                  ...editingProvider,
                                  headline: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2.5 bg-white/95 text-[#0F172A] rounded-lg text-xs border border-white/25"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-200">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingProvider.isFeatured}
                                onChange={(e) =>
                                  setEditingProvider({
                                    ...editingProvider,
                                    isFeatured: e.target.checked,
                                  })
                                }
                                className="rounded accent-[#D4A017]"
                              />
                              Featured on Homepage
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingProvider.ninVerified}
                                onChange={(e) =>
                                  setEditingProvider({
                                    ...editingProvider,
                                    ninVerified: e.target.checked,
                                  })
                                }
                                className="rounded accent-[#0F766E]"
                              />
                              NIN Verified
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingProvider.cacRegistered}
                                onChange={(e) =>
                                  setEditingProvider({
                                    ...editingProvider,
                                    cacRegistered: e.target.checked,
                                  })
                                }
                                className="rounded accent-[#0F766E]"
                              />
                              CAC Registered
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingProvider(null)}
                              className="px-3 py-1.5 rounded-lg border border-white/20 text-xs font-medium text-slate-200 hover:bg-white/10"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={busyKey === `edit-${prov.id}`}
                              className="px-4 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5E58] text-xs font-semibold text-white disabled:opacity-50"
                            >
                              Save Changes
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: SIGNUPS & USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Pending Signup Approvals */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Signup & Provider Onboarding Approvals ({pendingSignups.length})
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Approve newly registered accounts, confirm pending signups, or verify new provider studios in one click.
                </p>
              </div>
            </div>

            {pendingSignups.length === 0 ? (
              <p className="text-sm text-slate-300 py-2">
                All registered client and provider accounts are currently active and approved.
              </p>
            ) : (
              <div className="divide-y divide-white/10">
                {pendingSignups.map((u) => {
                  const prov = providerByUserId.get(u.id);
                  return (
                    <div
                      key={u.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {u.fullName}
                          </span>
                          <span className="text-xs text-slate-300">{u.email}</span>
                          <span className="text-xs capitalize text-[#D4A017] font-semibold">
                            {u.role}
                          </span>
                          {u.emailConfirmed === false && (
                            <span className="text-xs text-amber-300 font-medium">
                              Email Unconfirmed
                            </span>
                          )}
                          {!u.isActive && (
                            <span className="text-xs text-red-300 font-medium">
                              Suspended / Pending
                            </span>
                          )}
                          {u.role === 'provider' && (
                            <span className="text-xs text-slate-300">
                              Studio:{' '}
                              <strong className="text-amber-200 capitalize">
                                {prov ? prov.verificationStatus : 'Not Created'}
                              </strong>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {u.location} · Joined{' '}
                          {new Date(u.createdAt).toLocaleDateString('en-NG')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyKey === `approve-${u.id}`}
                          onClick={() =>
                            runAdminAction(
                              {
                                action: 'approve_signup',
                                userId: u.id,
                                targetRole: u.role === 'provider' ? 'provider' : 'client',
                                verifyProvider: u.role === 'provider',
                              },
                              `Approved signup for ${u.fullName}.`,
                              `approve-${u.id}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {u.role === 'provider'
                            ? 'Approve & Verify Provider'
                            : 'Approve Signup'}
                        </button>
                        {u.role === 'client' && (
                          <button
                            type="button"
                            disabled={busyKey === `upgrade-${u.id}`}
                            onClick={() =>
                              runAdminAction(
                                {
                                  action: 'approve_signup',
                                  userId: u.id,
                                  targetRole: 'provider',
                                  verifyProvider: true,
                                },
                                `Approved ${u.fullName} as a verified Provider.`,
                                `upgrade-${u.id}`
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900/80 border border-white/20 hover:border-[#5EEAD4]/60 text-[#5EEAD4] text-xs font-semibold rounded-lg disabled:opacity-50"
                          >
                            <MailCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve as Provider
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Platform Accounts Table */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-white">
                Platform Accounts ({filteredUsers.length})
              </h2>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search member or email..."
                  className="h-9 pl-8 pr-3 bg-white/95 text-[#0F172A] placeholder:text-slate-500 border border-white/25 rounded-lg text-xs focus:outline-none focus:border-[#5EEAD4]"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900/70 border-b border-white/15 text-xs font-semibold text-slate-300">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-white/5">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{u.fullName}</p>
                        <p className="text-xs text-slate-300">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        {u.role === 'admin' ? (
                          <span className="text-xs font-semibold text-[#D4A017] uppercase">
                            Admin
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            aria-label={`Change role for ${u.fullName}`}
                            onChange={(e) =>
                              runAdminAction(
                                {
                                  action: 'update_user_role',
                                  userId: u.id,
                                  role: e.target.value,
                                },
                                `Updated ${u.fullName}'s role to ${e.target.value}.`
                              )
                            }
                            className="h-8 px-2 bg-slate-900 border border-white/20 rounded-lg text-xs text-white capitalize"
                          >
                            <option value="client">Client</option>
                            <option value="provider">Provider</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300 text-xs">{u.location}</td>
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <span
                            className={`block text-xs font-semibold ${
                              u.isActive ? 'text-[#5EEAD4]' : 'text-red-300'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                          {u.emailConfirmed === false && (
                            <span className="block text-[11px] text-amber-300">
                              Unconfirmed email
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.role !== 'admin' && (
                          <div className="inline-flex items-center gap-3">
                            {(!u.isActive || u.emailConfirmed === false) && (
                              <button
                                type="button"
                                onClick={() =>
                                  runAdminAction(
                                    {
                                      action: 'approve_signup',
                                      userId: u.id,
                                      targetRole:
                                        u.role === 'provider' ? 'provider' : 'client',
                                      verifyProvider: u.role === 'provider',
                                    },
                                    `Approved ${u.fullName}.`
                                  )
                                }
                                className="text-xs font-semibold text-[#5EEAD4] hover:text-white underline"
                              >
                                Approve
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                runAdminAction(
                                  {
                                    action: 'toggle_user_status',
                                    userId: u.id,
                                    isActive: !u.isActive,
                                  },
                                  u.isActive
                                    ? `Suspended ${u.fullName}.`
                                    : `Restored ${u.fullName}.`
                                )
                              }
                              className="text-xs font-semibold text-slate-300 hover:text-white underline"
                            >
                              {u.isActive ? 'Suspend' : 'Restore'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: VERIFICATION QUEUE */}
      {activeTab === 'verifications' && (
        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Provider Verification Submissions
          </h2>
          {verifications.length === 0 ? (
            <p className="text-sm text-slate-300">No verification submissions yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {verifications.map((ver) => (
                <div
                  key={ver.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span className="font-semibold text-white">
                        {ver.businessName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ver.providerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ver.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ver.location}</span>
                    </div>
                    <p className="text-sm text-slate-200 font-mono tabular-nums">
                      {ver.idType} ending ••••{ver.idLastFour}
                      {ver.cacNumber ? ` · CAC ${ver.cacNumber}` : ''}
                    </p>
                    <p className="text-xs capitalize text-slate-300">
                      Status: <strong className="text-[#5EEAD4]">{ver.status}</strong>
                      {ver.reviewedNotes ? ` — ${ver.reviewedNotes}` : ''}
                    </p>
                    <input
                      type="text"
                      value={verificationNotes[ver.id] || ''}
                      onChange={(e) =>
                        setVerificationNotes((prev) => ({
                          ...prev,
                          [ver.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional trust review note..."
                      className="w-full max-w-md h-8 px-2.5 bg-white/95 text-[#0F172A] placeholder:text-slate-500 rounded-lg text-xs border border-white/25"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ver.status !== 'verified' && (
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(
                            {
                              action: 'review_verification',
                              verificationId: ver.id,
                              decision: 'verified',
                              notes: verificationNotes[ver.id] || undefined,
                            },
                            `Approved verification for ${ver.businessName}.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-xs font-semibold rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve
                      </button>
                    )}
                    {ver.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(
                            {
                              action: 'review_verification',
                              verificationId: ver.id,
                              decision: 'rejected',
                              notes: verificationNotes[ver.id] || undefined,
                            },
                            `Rejected verification for ${ver.businessName}.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900/80 border border-white/20 hover:bg-red-500/15 text-red-300 text-xs font-semibold rounded-lg"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: CATEGORY MANAGEMENT */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCategory}
            className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">Add Sector Category</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name"
                className="h-10 px-3 bg-white/95 text-[#0F172A] placeholder:text-slate-500 border border-white/25 rounded-lg text-sm"
              />
              <input
                type="text"
                required
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Concise sector description"
                className="sm:col-span-2 h-10 px-3 bg-white/95 text-[#0F172A] placeholder:text-slate-500 border border-white/25 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0F766E] hover:bg-[#0D5E58] text-white text-xs font-semibold rounded-lg"
            >
              Add Category
            </button>
          </form>

          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 divide-y divide-white/10">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {cat.name}{' '}
                    <span className="text-xs font-normal text-slate-300">
                      /{cat.slug}
                    </span>
                  </p>
                  <p className="text-xs text-slate-300">{cat.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      runAdminAction(
                        {
                          action: 'toggle_category_featured',
                          categoryId: cat.id,
                          isFeatured: !cat.isFeatured,
                        },
                        `${cat.name} ${cat.isFeatured ? 'unfeatured' : 'featured'}.`
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      cat.isFeatured
                        ? 'bg-[#D4A017]/20 text-amber-200 border-[#D4A017]/50'
                        : 'bg-slate-900/80 text-slate-300 border-white/15'
                    }`}
                  >
                    {cat.isFeatured ? 'Featured' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAdminAction(
                        {
                          action: 'toggle_category',
                          categoryId: cat.id,
                          isActive: !cat.isActive,
                        },
                        `${cat.name} ${cat.isActive ? 'hidden' : 'activated'}.`
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      cat.isActive
                        ? 'bg-[#0F766E]/25 text-[#5EEAD4] border-[#5EEAD4]/35'
                        : 'bg-slate-900/80 text-slate-300 border-white/15'
                    }`}
                  >
                    {cat.isActive ? 'Active' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 5: CONTENT & REVIEW MODERATION */}
      {activeTab === 'moderation' && (
        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Client Review Moderation
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-slate-300">No client reviews submitted yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-300">
                      For <strong className="text-white">{rev.providerBusiness}</strong>{' '}
                      · By {rev.clientName} · {rev.rating}.0 stars
                    </p>
                    <p className="text-sm font-semibold text-white">
                      {rev.projectTitle}
                    </p>
                    <p className="text-sm text-slate-200">{rev.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAdminAction(
                        {
                          action: 'moderate_review',
                          providerId: rev.providerId,
                          reviewId: rev.id,
                          isHidden: !rev.isHidden,
                        },
                        rev.isHidden ? 'Review restored.' : 'Review hidden.'
                      )
                    }
                    className="px-3.5 py-2 bg-slate-900/80 border border-white/20 rounded-lg text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
                  >
                    {rev.isHidden ? 'Restore Review' : 'Hide Review'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 6: REQUESTS & CONTACT INBOX */}
      {activeTab === 'operations' && (
        <div className="space-y-6">
          {/* Client Service Requests */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                Client Service Requests ({requests.length})
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Triage client briefs across Lagos and update workflow status as professionals are assigned.
              </p>
            </div>
            {requests.length === 0 ? (
              <p className="text-sm text-slate-300">No posted service requests yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {requests.map((reqItem) => (
                  <div
                    key={reqItem.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                        <span className="font-semibold text-[#D4A017]">
                          {reqItem.categoryName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{reqItem.location}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-white font-semibold">
                          {formatNaira(reqItem.budgetNgn)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>By {reqItem.clientName}</span>
                      </div>
                      <p className="text-sm font-semibold text-white">{reqItem.title}</p>
                      <p className="text-xs text-slate-200 line-clamp-2">
                        {reqItem.description}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <select
                        value={reqItem.status}
                        aria-label={`Status for ${reqItem.title}`}
                        onChange={(e) =>
                          runAdminAction(
                            {
                              action: 'update_request_status',
                              requestId: reqItem.id,
                              status: e.target.value,
                            },
                            `Updated request status to ${e.target.value.replace('_', ' ')}.`
                          )
                        }
                        className="h-9 px-3 bg-slate-900 border border-white/25 rounded-lg text-xs font-semibold text-white"
                      >
                        {REQUEST_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Contact Desk Submissions */}
          <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                Contact Desk Inbox ({contacts.length})
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Messages submitted via the SkillNest Contact Desk.
              </p>
            </div>
            {contacts.length === 0 ? (
              <p className="text-sm text-slate-300">No contact submissions in inbox.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {contacts.map((contact) => (
                  <div
                    key={contact.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                        <span className="font-semibold text-white">{contact.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{contact.email}</span>
                        {contact.phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{contact.phone}</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#5EEAD4]">{contact.topic}</p>
                      <p className="text-sm text-slate-200">{contact.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          {
                            action: 'delete_contact',
                            contactId: contact.id,
                          },
                          `Dismissed message from ${contact.name}.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/80 border border-white/20 hover:bg-red-500/15 text-red-300 text-xs font-semibold rounded-lg shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
