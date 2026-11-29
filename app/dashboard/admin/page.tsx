'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FolderKanban,
  MessageSquareWarning,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { BackgroundSlideshow } from '@/components/BackgroundSlideshow';
import { DashboardShell } from '@/components/DashboardShell';
import { SITE_SLIDESHOW_SETS } from '@/lib/constants';
import {
  Category,
  ProviderProfile,
  Review,
  UserProfile,
  VerificationSubmission,
} from '@/types';

interface AdminReviewRow extends Review {
  providerName: string;
  providerBusiness: string;
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('verifications');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [verifications, setVerifications] = useState<VerificationSubmission[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [inquiriesCount, setInquiriesCount] = useState(0);

  // Add category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [adminMessage, setAdminMessage] = useState('');

  // Ephemeral in-memory admin token (never persisted in cookies, localStorage, or sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [gateChecked, setGateChecked] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [isClaimed, setIsClaimed] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeSubmitting, setPasscodeSubmitting] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');

  const [loaded, setLoaded] = useState(false);

  const loadAdminData = useCallback(async (token: string) => {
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
        setUsers(d.users || []);
        setProviders(d.providers || []);
        setCategories(d.categories || []);
        setVerifications(d.verifications || []);
        setReviews(d.reviews || []);
        setInquiriesCount(d.inquiriesCount || 0);
      }
    } finally {
      setLoaded(true);
    }
  }, []);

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
          setUsers(d.users || []);
          setProviders(d.providers || []);
          setCategories(d.categories || []);
          setVerifications(d.verifications || []);
          setReviews(d.reviews || []);
          setInquiriesCount(d.inquiriesCount || 0);
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [adminToken]);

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

  const runAdminAction = async (payload: Record<string, unknown>) => {
    if (!adminToken) return;
    setAdminMessage('');
    const res = await fetch('/api/admin', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SkillNestClient',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) {
      setAdminToken(null);
      setLoaded(false);
      return;
    }
    if (res.ok) {
      await loadAdminData(adminToken);
      setAdminMessage('Platform update applied.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || !catDesc.trim()) return;
    await runAdminAction({
      action: 'create_category',
      name: catName,
      description: catDesc,
      iconName: 'Briefcase',
    });
    setCatName('');
    setCatDesc('');
  };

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
              <input
                id="admin-password-input"
                type="password"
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
      subtitle="Manage provider verification approvals, marketplace users, Nigerian categories, and review moderation."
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
          id: 'verifications',
          label: 'Verification Queue',
          icon: ShieldAlert,
          badge: pendingVerifications.length,
        },
        {
          id: 'users',
          label: 'User Management',
          icon: Users,
          badge: users.length,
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
      ]}
    >
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Registered Users</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">
            {users.length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Verified Providers</p>
          <p className="text-2xl font-bold text-[#5EEAD4] tabular-nums mt-1">
            {providers.filter((p) => p.verificationStatus === 'verified').length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Pending Vetting</p>
          <p className="text-2xl font-bold text-[#D4A017] tabular-nums mt-1">
            {pendingVerifications.length}
          </p>
        </div>
        <div className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-4">
          <p className="text-xs text-slate-300">Active Inquiries</p>
          <p className="text-2xl font-bold text-white tabular-nums mt-1">
            {inquiriesCount}
          </p>
        </div>
      </div>

      {adminMessage && (
        <div className="p-3 bg-[#0F766E]/25 border border-[#5EEAD4]/35 text-xs font-medium text-[#5EEAD4] rounded-lg">
          {adminMessage}
        </div>
      )}

      {/* TAB 1: VERIFICATION QUEUE */}
      {activeTab === 'verifications' && (
        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Provider Verification Submissions
          </h2>
          <div className="divide-y divide-white/10">
            {verifications.map((ver) => (
              <div
                key={ver.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="font-semibold text-white">
                      {ver.businessName}
                    </span>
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
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ver.status !== 'verified' && (
                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction({
                          action: 'review_verification',
                          verificationId: ver.id,
                          decision: 'verified',
                        })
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
                        runAdminAction({
                          action: 'review_verification',
                          verificationId: ver.id,
                          decision: 'rejected',
                        })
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
        </section>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-white/15">
            <h2 className="text-lg font-bold text-white">Platform Accounts</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900/70 border-b border-white/15 text-xs font-semibold text-slate-300">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/5">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-white">{u.fullName}</p>
                      <p className="text-xs text-slate-300">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-200">{u.role}</td>
                    <td className="py-3 px-4 text-slate-300">{u.location}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          u.isActive ? 'text-[#5EEAD4]' : 'text-red-300'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() =>
                            runAdminAction({
                              action: 'toggle_user_status',
                              userId: u.id,
                              isActive: !u.isActive,
                            })
                          }
                          className="text-xs font-semibold text-slate-300 hover:text-white underline"
                        >
                          {u.isActive ? 'Suspend' : 'Restore'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CATEGORY MANAGEMENT */}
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
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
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
                <button
                  type="button"
                  onClick={() =>
                    runAdminAction({
                      action: 'toggle_category',
                      categoryId: cat.id,
                      isActive: !cat.isActive,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border shrink-0 ${
                    cat.isActive
                      ? 'bg-[#0F766E]/25 text-[#5EEAD4] border-[#5EEAD4]/35'
                      : 'bg-slate-900/80 text-slate-300 border-white/15'
                  }`}
                >
                  {cat.isActive ? 'Active' : 'Hidden'}
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 4: CONTENT & REVIEW MODERATION */}
      {activeTab === 'moderation' && (
        <section className="bg-slate-950/74 backdrop-blur-md border border-white/15 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Client Review Moderation
          </h2>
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
                    runAdminAction({
                      action: 'moderate_review',
                      providerId: rev.providerId,
                      reviewId: rev.id,
                      isHidden: !rev.isHidden,
                    })
                  }
                  className="px-3.5 py-2 bg-slate-900/80 border border-white/20 rounded-lg text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
                >
                  {rev.isHidden ? 'Restore Review' : 'Hide Review'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </DashboardShell>
  );
}
