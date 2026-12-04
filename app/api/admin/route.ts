import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOriginMutation, verifyAdminConsoleToken } from '@/lib/auth-session';
import { GENERATED_IMAGES } from '@/lib/constants';
import {
  ensureSupabaseProviderProfileWithError,
  fetchCategories,
  fetchProviders,
  mapServiceRequestRow,
} from '@/lib/marketplace-data';
import { generateId, getStore } from '@/lib/marketplace-store';
import { isUuid } from '@/lib/supabase/config';
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server';

type AdminSupabaseClient = NonNullable<
  Awaited<ReturnType<typeof createServerSupabaseClient>>
>;

function isPermissionDeniedError(err?: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42501' ||
    Boolean(err.message?.toLowerCase().includes('permission denied'))
  );
}

type AdminRow = Record<string, any>;

async function runWithAdminClients<T = AdminRow>(
  clients: AdminSupabaseClient[],
  op: (
    client: AdminSupabaseClient
  ) => PromiseLike<{
    data: any;
    error: { code?: string | undefined; message?: string | undefined } | null;
  }>
): Promise<{
  data: T | null;
  error: { code?: string; message?: string } | null;
  permissionBlocked: boolean;
}> {
  let lastError: { code?: string; message?: string } | null = null;
  let sawPermissionDenied = false;

  for (const client of clients) {
    const res = await op(client);
    if (!res.error && res.data !== null) {
      return { data: res.data as T, error: null, permissionBlocked: false };
    }
    if (res.error) {
      lastError = res.error;
      if (isPermissionDeniedError(res.error)) {
        sawPermissionDenied = true;
        continue;
      }
      return { data: null, error: res.error, permissionBlocked: false };
    }
    // RLS can return 0 rows (data === null, error === null) when caller lacks policy permission
    sawPermissionDenied = true;
  }

  return { data: null, error: lastError, permissionBlocked: sawPermissionDenied };
}

const REQUEST_SELECT = `
  id, client_id, title, description, location, budget_ngn, urgency, status, created_at,
  profiles:client_id ( full_name ),
  categories:category_id ( name, slug )
`;

export async function GET(req: NextRequest) {
  const session = verifyAdminConsoleToken(req);
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Admin password verification required' }, { status: 401 });
  }

  const store = getStore();
  if (isSupabaseServerConfigured()) {
    const serviceRole = createServiceRoleSupabaseClient() as unknown as AdminSupabaseClient | null;
    const ssrClient = await createServerSupabaseClient();
    const readClients = [serviceRole, ssrClient].filter(
      (c): c is AdminSupabaseClient => Boolean(c)
    );

    if (readClients.length > 0) {
      try {
        const [
          providers,
          categories,
          profilesResult,
          verificationsResult,
          requestsResult,
          inquiriesResult,
          contactsResult,
        ] = await Promise.all([
          fetchProviders(),
          fetchCategories(true),
          runWithAdminClients<AdminRow[]>(readClients, (c) =>
            c
              .from('profiles')
              .select(
                'id, email, full_name, phone, role, avatar_url, location, is_active, created_at'
              )
              .order('created_at', { ascending: false })
          ),
          runWithAdminClients<AdminRow[]>(readClients, (c) =>
            c
              .from('verification_submissions')
              .select(`
                id, provider_id, id_type, id_last_four, cac_number, document_url, status, reviewed_notes, submitted_at,
                provider_profiles:provider_id ( business_name, location, profiles:user_id ( full_name ), categories:category_id ( name ) )
              `)
              .order('submitted_at', { ascending: false })
          ),
          runWithAdminClients<AdminRow[]>(readClients, (c) =>
            c
              .from('service_requests')
              .select(REQUEST_SELECT)
              .order('created_at', { ascending: false })
          ),
          (async () => {
            for (const c of readClients) {
              const { count, error } = await c
                .from('inquiries')
                .select('id', { count: 'exact', head: true });
              if (!error) return count;
              if (!isPermissionDeniedError(error)) return null;
            }
            return null;
          })(),
          runWithAdminClients<AdminRow[]>(readClients, (c) =>
            c
              .from('contact_submissions')
              .select('id, name, email, phone, topic, message, created_at')
              .order('created_at', { ascending: false })
          ),
        ]);

        const profileRows = profilesResult.data;
        const verRows = verificationsResult.data;
        const reqRows = requestsResult.data;
        const contactRows = contactsResult.data;

        // Probe whether serviceRole actually has table access (or if caller is an active Supabase admin)
        let writeReady = false;
        let writeIssueReason: 'missing_key' | 'service_role_table_grant' | null = null;
        if (serviceRole) {
          const { error: probeErr } = await serviceRole
            .from('provider_profiles')
            .select('id')
            .limit(1);
          if (!probeErr) {
            writeReady = true;
          } else if (isPermissionDeniedError(probeErr)) {
            writeIssueReason = 'service_role_table_grant';
          }
        } else {
          writeIssueReason = 'missing_key';
        }

        if (!writeReady && ssrClient) {
          const {
            data: { user: authUser },
          } = await ssrClient.auth.getUser().catch(() => ({ data: { user: null } }));
          if (authUser) {
            const { data: adminProf } = await ssrClient
              .from('profiles')
              .select('role, is_active')
              .eq('id', authUser.id)
              .maybeSingle();
            if (adminProf?.role === 'admin' && adminProf?.is_active !== false) {
              writeReady = true;
              writeIssueReason = null;
            }
          }
        }

        const hasLiveProviders = providers.some((p) => isUuid(p.id));
        const hasLiveProfiles = Array.isArray(profileRows) && profileRows.length > 0;

        if (hasLiveProviders || hasLiveProfiles) {
          const emailConfirmedMap = new Map<string, boolean>();
          if (serviceRole) {
            try {
              const { data: authList } = await serviceRole.auth.admin.listUsers({
                page: 1,
                perPage: 200,
              });
              for (const authUser of authList?.users || []) {
                emailConfirmedMap.set(authUser.id, Boolean(authUser.email_confirmed_at));
              }
            } catch {
              // Non-fatal if Auth admin listing fails
            }
          }

          const users = hasLiveProfiles
            ? profileRows.map((u) => ({
                id: String(u.id),
                email: String(u.email),
                fullName: String(u.full_name),
                phone: String(u.phone || ''),
                role: u.role,
                avatarUrl: u.avatar_url ? String(u.avatar_url) : undefined,
                location: String(u.location || 'Lagos'),
                isActive: Boolean(u.is_active),
                createdAt: String(u.created_at),
                emailConfirmed: emailConfirmedMap.has(String(u.id))
                  ? emailConfirmedMap.get(String(u.id))
                  : true,
              }))
            : providers
                .filter((p) => isUuid(p.userId))
                .map((p) => ({
                  id: p.userId,
                  email: '',
                  fullName: p.fullName,
                  phone: '',
                  role: 'provider' as const,
                  avatarUrl: p.avatarUrl,
                  location: p.location,
                  isActive: true,
                  createdAt: p.createdAt,
                  emailConfirmed: emailConfirmedMap.has(p.userId)
                    ? emailConfirmedMap.get(p.userId)
                    : true,
                }));

          const verifications = Array.isArray(verRows)
            ? verRows.map((v) => {
                const rawProv = v.provider_profiles as unknown;
                const prov = (Array.isArray(rawProv) ? rawProv[0] : rawProv) as
                  | Record<string, unknown>
                  | null;
                const rawOwner = prov?.profiles as unknown;
                const owner = (Array.isArray(rawOwner) ? rawOwner[0] : rawOwner) as
                  | Record<string, unknown>
                  | null;
                const rawCat = prov?.categories as unknown;
                const cat = (Array.isArray(rawCat) ? rawCat[0] : rawCat) as
                  | Record<string, unknown>
                  | null;
                return {
                  id: String(v.id),
                  providerId: String(v.provider_id),
                  providerName: String(owner?.full_name || prov?.business_name || 'Provider'),
                  businessName: String(prov?.business_name || 'Studio'),
                  categoryName: String(cat?.name || 'General'),
                  location: String(prov?.location || 'Lagos'),
                  idType: v.id_type,
                  idLastFour: String(v.id_last_four),
                  cacNumber: v.cac_number ? String(v.cac_number) : undefined,
                  portfolioSampleUrl: v.document_url ? String(v.document_url) : undefined,
                  status: v.status,
                  submittedAt: String(v.submitted_at),
                  reviewedNotes: v.reviewed_notes ? String(v.reviewed_notes) : undefined,
                };
              })
            : [];

          const allReviews = providers.flatMap((p) =>
            p.reviews.map((r) => ({
              ...r,
              providerName: p.fullName,
              providerBusiness: p.businessName,
            }))
          );

          const requests = Array.isArray(reqRows)
            ? reqRows.map((row) => mapServiceRequestRow(row as Record<string, unknown>))
            : [];

          const contacts = Array.isArray(contactRows)
            ? contactRows.map((c) => ({
                id: String(c.id),
                name: String(c.name),
                email: String(c.email),
                phone: String(c.phone || ''),
                topic: String(c.topic || ''),
                message: String(c.message || ''),
                createdAt: String(c.created_at),
              }))
            : [];

          return NextResponse.json({
            users,
            providers,
            categories,
            verifications,
            reviews: allReviews,
            requests,
            inquiriesCount: typeof inquiriesResult === 'number' ? inquiriesResult : 0,
            contacts,
            supabaseAdminWriteReady: writeReady,
            supabaseWriteIssueReason: writeIssueReason,
          });
        }
      } catch {
        // Fall through to preview store only when Supabase query throws unexpectedly
      }
    }
  }

  const allReviews = store.providers.flatMap((p) =>
    p.reviews.map((r) => ({
      ...r,
      providerName: p.fullName,
      providerBusiness: p.businessName,
    }))
  );

  return NextResponse.json({
    users: store.users.map((u) => ({ ...u.user, emailConfirmed: true })),
    providers: store.providers,
    categories: store.categories,
    verifications: store.verifications,
    reviews: allReviews,
    requests: store.requests,
    inquiriesCount: store.inquiries.length,
    contacts: store.contacts,
    supabaseAdminWriteReady: true,
    supabaseWriteIssueReason: null,
  });
}

const adminActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('review_verification'),
    verificationId: z.string().min(1),
    decision: z.enum(['verified', 'rejected']),
    notes: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal('toggle_user_status'),
    userId: z.string().min(1),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal('approve_signup'),
    userId: z.string().min(1),
    targetRole: z.enum(['client', 'provider']).optional(),
    verifyProvider: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('update_user_role'),
    userId: z.string().min(1),
    role: z.enum(['client', 'provider']),
  }),
  z.object({
    action: z.literal('toggle_provider_featured'),
    providerId: z.string().min(1),
    isFeatured: z.boolean(),
  }),
  z.object({
    action: z.literal('update_provider_details'),
    providerId: z.string().min(1),
    fullName: z.string().trim().min(2, 'Professional name must be at least 2 characters').max(100).optional(),
    businessName: z.string().trim().min(2).max(120).optional(),
    headline: z.string().trim().min(5).max(160).optional(),
    location: z.string().trim().min(2).max(100).optional(),
    startingPriceNgn: z.coerce.number().int().min(0).max(100_000_000).optional(),
    verificationStatus: z.enum(['unverified', 'pending', 'verified', 'rejected']).optional(),
    cacRegistered: z.boolean().optional(),
    ninVerified: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('create_category'),
    name: z.string().min(2).max(60),
    description: z.string().min(10).max(300),
    iconName: z.string().min(2).max(40).default('Briefcase'),
  }),
  z.object({
    action: z.literal('toggle_category'),
    categoryId: z.string().min(1),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal('toggle_category_featured'),
    categoryId: z.string().min(1),
    isFeatured: z.boolean(),
  }),
  z.object({
    action: z.literal('moderate_review'),
    providerId: z.string().min(1),
    reviewId: z.string().min(1),
    isHidden: z.boolean(),
  }),
  z.object({
    action: z.literal('update_request_status'),
    requestId: z.string().min(1),
    status: z.enum(['open', 'in_review', 'assigned', 'completed', 'cancelled']),
  }),
  z.object({
    action: z.literal('delete_contact'),
    contactId: z.string().min(1),
  }),
]);

export async function PATCH(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  const session = verifyAdminConsoleToken(req);
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Admin password verification required' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = adminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid admin action' },
      { status: 400 }
    );
  }

  const store = getStore();
  const data = parsed.data;

  // Try Supabase admin mutation when entity IDs are UUIDs
  if (isSupabaseServerConfigured()) {
    const serviceRole = createServiceRoleSupabaseClient() as unknown as AdminSupabaseClient | null;
    const ssrClient = await createServerSupabaseClient();
    const writeClients = [serviceRole, ssrClient].filter(
      (c): c is AdminSupabaseClient => Boolean(c)
    );
    const rlsBlockedMessage = serviceRole
      ? 'Supabase blocked this admin write with "permission denied". Grant table privileges to service_role in Supabase SQL Editor (`GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;`) or sign in as a Supabase user with role = "admin".'
      : 'Live Supabase writes from the Admin Console require SUPABASE_SERVICE_ROLE_KEY in .env.local (or a signed-in Supabase user with role = "admin"). Add SUPABASE_SERVICE_ROLE_KEY and restart the server.';

    if (writeClients.length > 0) {
      if (data.action === 'review_verification' && isUuid(data.verificationId)) {
        const notes =
          data.notes?.trim() ||
          (data.decision === 'verified'
            ? 'Identity & credentials verified by SkillNest Trust Team.'
            : 'Submission requires clearer documentation.');

        const verRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('verification_submissions')
            .update({
              status: data.decision,
              reviewed_notes: notes,
              reviewed_at: new Date().toISOString(),
            })
            .eq('id', data.verificationId)
            .select('id, provider_id')
            .maybeSingle()
        );

        if (verRes.error && !verRes.permissionBlocked) {
          return NextResponse.json({ error: verRes.error.message }, { status: 400 });
        }
        if (!verRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        const verifiedRow = verRes.data as { id: string; provider_id: string };

        await runWithAdminClients(writeClients, (c) =>
          c
            .from('provider_profiles')
            .update({
              verification_status: data.decision,
              verification_notes: notes,
              nin_verified: data.decision === 'verified',
            })
            .eq('id', verifiedRow.provider_id)
            .select('id')
            .maybeSingle()
        );
        return NextResponse.json({ ok: true, verification: verifiedRow });
      }

      if (data.action === 'toggle_user_status' && isUuid(data.userId)) {
        const userRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('profiles')
            .update({ is_active: data.isActive })
            .eq('id', data.userId)
            .select('id, is_active')
            .maybeSingle()
        );

        if (userRes.error && !userRes.permissionBlocked) {
          return NextResponse.json({ error: userRes.error.message }, { status: 400 });
        }
        if (!userRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, user: userRes.data });
      }

      if (data.action === 'approve_signup' && isUuid(data.userId)) {
        const profRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('profiles')
            .select('id, email, full_name, phone, role, location')
            .eq('id', data.userId)
            .maybeSingle()
        );

        if (profRes.error && !profRes.permissionBlocked) {
          return NextResponse.json({ error: profRes.error.message }, { status: 400 });
        }
        const existingProf = profRes.data;

        const nextRole =
          data.targetRole ||
          (existingProf?.role === 'provider' ? 'provider' : 'client');

        if (serviceRole) {
          await (
            serviceRole as unknown as NonNullable<ReturnType<typeof createServiceRoleSupabaseClient>>
          ).auth.admin
            .updateUserById(data.userId, {
              email_confirm: true,
              ...(data.targetRole ? { user_metadata: { role: nextRole } } : {}),
            })
            .catch(() => null);
        }

        const updRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('profiles')
            .update({ is_active: true, role: nextRole })
            .eq('id', data.userId)
            .select('id, is_active, role')
            .maybeSingle()
        );

        if (updRes.error && !updRes.permissionBlocked) {
          return NextResponse.json({ error: updRes.error.message }, { status: 400 });
        }
        if (!updRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }

        if (nextRole === 'provider' && existingProf) {
          let insuredProviderId: string | null = null;
          for (const client of writeClients) {
            const ensured = await ensureSupabaseProviderProfileWithError({
              userId: data.userId,
              email: String(existingProf.email || ''),
              phone: String(existingProf.phone || ''),
              fullName: String(existingProf.full_name || 'SkillNest Pro'),
              location: String(existingProf.location || 'Victoria Island, Lagos'),
              supabaseClient: client,
            });
            if (ensured.provider) {
              insuredProviderId = ensured.provider.id;
              break;
            }
          }
          if (insuredProviderId && data.verifyProvider) {
            await runWithAdminClients(writeClients, (c) =>
              c
                .from('provider_profiles')
                .update({
                  verification_status: 'verified',
                  nin_verified: true,
                  verification_notes: 'Approved via Admin Console.',
                })
                .eq('id', insuredProviderId)
                .select('id')
                .maybeSingle()
            );
          }
        }

        return NextResponse.json({ ok: true, user: updRes.data });
      }

      if (data.action === 'update_user_role' && isUuid(data.userId)) {
        const profRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('profiles')
            .select('id, email, full_name, phone, location')
            .eq('id', data.userId)
            .maybeSingle()
        );

        if (profRes.error && !profRes.permissionBlocked) {
          return NextResponse.json({ error: profRes.error.message }, { status: 400 });
        }

        const updRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('profiles')
            .update({ role: data.role })
            .eq('id', data.userId)
            .select('id, role')
            .maybeSingle()
        );

        if (updRes.error && !updRes.permissionBlocked) {
          return NextResponse.json({ error: updRes.error.message }, { status: 400 });
        }
        if (!updRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }

        if (data.role === 'provider' && profRes.data) {
          for (const client of writeClients) {
            const ensured = await ensureSupabaseProviderProfileWithError({
              userId: data.userId,
              email: String(profRes.data.email || ''),
              phone: String(profRes.data.phone || ''),
              fullName: String(profRes.data.full_name || 'SkillNest Pro'),
              location: String(profRes.data.location || 'Victoria Island, Lagos'),
              supabaseClient: client,
            });
            if (ensured.provider) break;
          }
        }

        return NextResponse.json({ ok: true, user: updRes.data });
      }

      if (data.action === 'toggle_provider_featured' && isUuid(data.providerId)) {
        const featRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('provider_profiles')
            .update({ is_featured: data.isFeatured })
            .eq('id', data.providerId)
            .select('id, is_featured')
            .maybeSingle()
        );

        if (featRes.error && !featRes.permissionBlocked) {
          return NextResponse.json({ error: featRes.error.message }, { status: 400 });
        }
        if (!featRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, provider: featRes.data });
      }

      if (data.action === 'update_provider_details' && isUuid(data.providerId)) {
        const provLookup = await runWithAdminClients(writeClients, (c) =>
          c
            .from('provider_profiles')
            .select('id, user_id')
            .eq('id', data.providerId)
            .maybeSingle()
        );

        if (provLookup.error && !provLookup.permissionBlocked) {
          return NextResponse.json({ error: provLookup.error.message }, { status: 400 });
        }
        if (!provLookup.data) {
          return NextResponse.json({ error: 'Provider profile not found in Supabase.' }, { status: 404 });
        }
        const providerRow = provLookup.data as { id: string; user_id?: string };

        let updatedProfileName: string | undefined;
        if (data.fullName !== undefined && providerRow.user_id) {
          const cleanName = data.fullName.trim();
          const targetUserId = String(providerRow.user_id);
          const nameRes = await runWithAdminClients(writeClients, (c) =>
            c
              .from('profiles')
              .update({ full_name: cleanName })
              .eq('id', targetUserId)
              .select('id, full_name')
              .maybeSingle()
          );

          if (nameRes.error && !nameRes.permissionBlocked) {
            return NextResponse.json({ error: nameRes.error.message }, { status: 400 });
          }
          if (!nameRes.data) {
            return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
          }
          const updatedNameRow = nameRes.data as { id: string; full_name?: string };
          updatedProfileName = String(updatedNameRow.full_name || cleanName);

          if (serviceRole) {
            await (
              serviceRole as unknown as NonNullable<ReturnType<typeof createServiceRoleSupabaseClient>>
            ).auth.admin
              .updateUserById(targetUserId, {
                user_metadata: { full_name: cleanName },
              })
              .catch(() => null);
          }
        }

        const patch: Record<string, unknown> = {};
        if (data.businessName !== undefined) patch.business_name = data.businessName;
        if (data.headline !== undefined) patch.headline = data.headline;
        if (data.location !== undefined) patch.location = data.location;
        if (data.startingPriceNgn !== undefined) patch.starting_price_ngn = data.startingPriceNgn;
        if (data.verificationStatus !== undefined) {
          patch.verification_status = data.verificationStatus;
        }
        if (data.cacRegistered !== undefined) patch.cac_registered = data.cacRegistered;
        if (data.ninVerified !== undefined) patch.nin_verified = data.ninVerified;
        if (data.isFeatured !== undefined) patch.is_featured = data.isFeatured;

        if (Object.keys(patch).length > 0) {
          const provRes = await runWithAdminClients(writeClients, (c) =>
            c
              .from('provider_profiles')
              .update(patch)
              .eq('id', data.providerId)
              .select('id, business_name, is_featured, verification_status')
              .maybeSingle()
          );

          if (provRes.error && !provRes.permissionBlocked) {
            return NextResponse.json({ error: provRes.error.message }, { status: 400 });
          }
          if (!provRes.data) {
            return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
          }

          return NextResponse.json({
            ok: true,
            provider: {
              ...provRes.data,
              ...(updatedProfileName ? { full_name: updatedProfileName } : {}),
            },
          });
        }

        return NextResponse.json({
          ok: true,
          provider: {
            id: providerRow.id,
            ...(updatedProfileName ? { full_name: updatedProfileName } : {}),
          },
        });
      }

      if (data.action === 'create_category') {
        const slug = data.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const catRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('categories')
            .insert({
              name: data.name.trim(),
              slug,
              description: data.description.trim(),
              icon_name: data.iconName,
              is_featured: false,
              is_active: true,
            })
            .select('id, name, slug, description, icon_name, is_active, is_featured')
            .maybeSingle()
        );

        if (!catRes.error && catRes.data) {
          return NextResponse.json({ ok: true, category: catRes.data });
        }
        if (catRes.error && !catRes.permissionBlocked) {
          return NextResponse.json({ error: catRes.error.message }, { status: 400 });
        }
        return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
      }

      if (data.action === 'toggle_category' && isUuid(data.categoryId)) {
        const catRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('categories')
            .update({ is_active: data.isActive })
            .eq('id', data.categoryId)
            .select('id, is_active')
            .maybeSingle()
        );

        if (catRes.error && !catRes.permissionBlocked) {
          return NextResponse.json({ error: catRes.error.message }, { status: 400 });
        }
        if (!catRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, category: catRes.data });
      }

      if (data.action === 'toggle_category_featured' && isUuid(data.categoryId)) {
        const catRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('categories')
            .update({ is_featured: data.isFeatured })
            .eq('id', data.categoryId)
            .select('id, is_featured')
            .maybeSingle()
        );

        if (catRes.error && !catRes.permissionBlocked) {
          return NextResponse.json({ error: catRes.error.message }, { status: 400 });
        }
        if (!catRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, category: catRes.data });
      }

      if (data.action === 'moderate_review' && isUuid(data.reviewId)) {
        const revRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('reviews')
            .update({ is_hidden: data.isHidden })
            .eq('id', data.reviewId)
            .select('id, is_hidden')
            .maybeSingle()
        );

        if (revRes.error && !revRes.permissionBlocked) {
          return NextResponse.json({ error: revRes.error.message }, { status: 400 });
        }
        if (!revRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, review: revRes.data });
      }

      if (data.action === 'update_request_status' && isUuid(data.requestId)) {
        const reqRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('service_requests')
            .update({ status: data.status })
            .eq('id', data.requestId)
            .select('id, status')
            .maybeSingle()
        );

        if (reqRes.error && !reqRes.permissionBlocked) {
          return NextResponse.json({ error: reqRes.error.message }, { status: 400 });
        }
        if (!reqRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true, request: reqRes.data });
      }

      if (data.action === 'delete_contact' && isUuid(data.contactId)) {
        const delRes = await runWithAdminClients(writeClients, (c) =>
          c
            .from('contact_submissions')
            .delete()
            .eq('id', data.contactId)
            .select('id')
            .maybeSingle()
        );

        if (delRes.error && !delRes.permissionBlocked) {
          return NextResponse.json({ error: delRes.error.message }, { status: 400 });
        }
        if (!delRes.data) {
          return NextResponse.json({ error: rlsBlockedMessage }, { status: 403 });
        }
        return NextResponse.json({ ok: true });
      }
    }
  }

  // Fallback preview store path
  if (data.action === 'review_verification') {
    const item = store.verifications.find((v) => v.id === data.verificationId);
    if (!item) {
      return NextResponse.json({ error: 'Verification record not found' }, { status: 404 });
    }
    item.status = data.decision;
    item.reviewedNotes =
      data.notes?.trim() ||
      (data.decision === 'verified'
        ? 'Identity & credentials verified by SkillNest Trust Team.'
        : 'Submission requires clearer documentation.');

    const provider = store.providers.find((p) => p.id === item.providerId);
    if (provider) {
      provider.verificationStatus = data.decision;
      provider.verificationNotes = item.reviewedNotes;
      if (data.decision === 'verified') {
        provider.ninVerified = true;
      }
    }
    return NextResponse.json({ ok: true, verification: item });
  }

  if (data.action === 'toggle_user_status') {
    const userRec = store.users.find((u) => u.user.id === data.userId);
    if (!userRec) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    userRec.user.isActive = data.isActive;
    return NextResponse.json({ ok: true, user: userRec.user });
  }

  if (data.action === 'approve_signup') {
    const userRec = store.users.find((u) => u.user.id === data.userId);
    if (!userRec) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    userRec.user.isActive = true;
    userRec.user.emailConfirmed = true;
    if (data.targetRole) {
      userRec.user.role = data.targetRole;
    }

    if (userRec.user.role === 'provider') {
      let existingProvider = store.providers.find((p) => p.userId === userRec.user.id);
      if (!existingProvider) {
        const defaultCat = store.categories[1] || store.categories[0];
        const providerId = generateId('prov');
        existingProvider = {
          id: providerId,
          userId: userRec.user.id,
          fullName: userRec.user.fullName,
          businessName: `${userRec.user.fullName} Studio`,
          headline: `Vetted ${defaultCat.name} Specialist in ${userRec.user.location}`,
          bio: `Independent ${defaultCat.name.toLowerCase()} professional serving clients across ${userRec.user.location}.`,
          categorySlug: defaultCat.slug,
          categoryName: defaultCat.name,
          skills: [defaultCat.name, 'Consultation', 'Project Delivery'],
          location: userRec.user.location,
          serviceAreas: [userRec.user.location],
          avatarUrl: userRec.user.avatarUrl || GENERATED_IMAGES.techPortrait,
          startingPriceNgn: 50000,
          yearsExperience: 3,
          responseTime: 'Within 2 hours',
          completedJobs: 0,
          ratingAvg: 5.0,
          reviewCount: 0,
          verificationStatus: data.verifyProvider ? 'verified' : 'pending',
          cacRegistered: false,
          ninVerified: Boolean(data.verifyProvider),
          isFeatured: false,
          services: [
            {
              id: generateId('srv'),
              providerId,
              title: `${defaultCat.name} Discovery Consultation`,
              description: 'Initial site or project assessment and written Naira quotation.',
              priceNgn: 50000,
              priceUnit: 'fixed',
              deliveryEstimate: '48 hours',
            },
          ],
          portfolio: [],
          reviews: [],
          createdAt: new Date().toISOString(),
        };
        store.providers.unshift(existingProvider);
      } else if (data.verifyProvider) {
        existingProvider.verificationStatus = 'verified';
        existingProvider.ninVerified = true;
      }
    }

    return NextResponse.json({ ok: true, user: userRec.user });
  }

  if (data.action === 'update_user_role') {
    const userRec = store.users.find((u) => u.user.id === data.userId);
    if (!userRec) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (userRec.user.role === 'admin') {
      return NextResponse.json({ error: 'Cannot reassign administrator role' }, { status: 400 });
    }
    userRec.user.role = data.role;

    if (data.role === 'provider') {
      const hasProvider = store.providers.some((p) => p.userId === userRec.user.id);
      if (!hasProvider) {
        const defaultCat = store.categories[1] || store.categories[0];
        const providerId = generateId('prov');
        store.providers.unshift({
          id: providerId,
          userId: userRec.user.id,
          fullName: userRec.user.fullName,
          businessName: `${userRec.user.fullName} Studio`,
          headline: `Vetted ${defaultCat.name} Specialist in ${userRec.user.location}`,
          bio: `Independent ${defaultCat.name.toLowerCase()} professional serving clients across ${userRec.user.location}.`,
          categorySlug: defaultCat.slug,
          categoryName: defaultCat.name,
          skills: [defaultCat.name, 'Consultation', 'Project Delivery'],
          location: userRec.user.location,
          serviceAreas: [userRec.user.location],
          avatarUrl: userRec.user.avatarUrl || GENERATED_IMAGES.techPortrait,
          startingPriceNgn: 50000,
          yearsExperience: 3,
          responseTime: 'Within 2 hours',
          completedJobs: 0,
          ratingAvg: 5.0,
          reviewCount: 0,
          verificationStatus: 'pending',
          cacRegistered: false,
          ninVerified: false,
          isFeatured: false,
          services: [
            {
              id: generateId('srv'),
              providerId,
              title: `${defaultCat.name} Discovery Consultation`,
              description: 'Initial site or project assessment and written Naira quotation.',
              priceNgn: 50000,
              priceUnit: 'fixed',
              deliveryEstimate: '48 hours',
            },
          ],
          portfolio: [],
          reviews: [],
          createdAt: new Date().toISOString(),
        });
      }
    }

    return NextResponse.json({ ok: true, user: userRec.user });
  }

  if (data.action === 'toggle_provider_featured') {
    const provider = store.providers.find((p) => p.id === data.providerId);
    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }
    provider.isFeatured = data.isFeatured;
    return NextResponse.json({ ok: true, provider });
  }

  if (data.action === 'update_provider_details') {
    const provider = store.providers.find((p) => p.id === data.providerId);
    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
    }
    if (data.fullName !== undefined) {
      const cleanName = data.fullName.trim();
      provider.fullName = cleanName;
      const ownerRec = store.users.find((u) => u.user.id === provider.userId);
      if (ownerRec) {
        ownerRec.user.fullName = cleanName;
      }
      for (const ver of store.verifications) {
        if (ver.providerId === provider.id) {
          ver.providerName = cleanName;
        }
      }
      for (const inq of store.inquiries) {
        if (inq.providerId === provider.id) {
          inq.providerName = cleanName;
        }
      }
    }
    if (data.businessName !== undefined) provider.businessName = data.businessName;
    if (data.headline !== undefined) provider.headline = data.headline;
    if (data.location !== undefined) provider.location = data.location;
    if (data.startingPriceNgn !== undefined) provider.startingPriceNgn = data.startingPriceNgn;
    if (data.verificationStatus !== undefined) {
      provider.verificationStatus = data.verificationStatus;
    }
    if (data.cacRegistered !== undefined) provider.cacRegistered = data.cacRegistered;
    if (data.ninVerified !== undefined) provider.ninVerified = data.ninVerified;
    if (data.isFeatured !== undefined) provider.isFeatured = data.isFeatured;

    return NextResponse.json({ ok: true, provider });
  }

  if (data.action === 'create_category') {
    const slug = data.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (store.categories.some((c) => c.slug === slug)) {
      return NextResponse.json({ error: 'Category already exists' }, { status: 409 });
    }
    const category = {
      id: generateId('cat'),
      name: data.name.trim(),
      slug,
      description: data.description.trim(),
      iconName: data.iconName,
      providerCount: 0,
      isFeatured: false,
      isActive: true,
    };
    store.categories.push(category);
    return NextResponse.json({ ok: true, category });
  }

  if (data.action === 'toggle_category') {
    const cat = store.categories.find((c) => c.id === data.categoryId);
    if (!cat) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }
    cat.isActive = data.isActive;
    return NextResponse.json({ ok: true, category: cat });
  }

  if (data.action === 'toggle_category_featured') {
    const cat = store.categories.find((c) => c.id === data.categoryId);
    if (!cat) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }
    cat.isFeatured = data.isFeatured;
    return NextResponse.json({ ok: true, category: cat });
  }

  if (data.action === 'moderate_review') {
    const provider = store.providers.find((p) => p.id === data.providerId);
    const review = provider?.reviews.find((r) => r.id === data.reviewId);
    if (!provider || !review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }
    review.isHidden = data.isHidden;
    const visible = provider.reviews.filter((r) => !r.isHidden);
    provider.reviewCount = visible.length;
    provider.ratingAvg =
      visible.length > 0
        ? Number((visible.reduce((s, r) => s + r.rating, 0) / visible.length).toFixed(1))
        : 5.0;
    return NextResponse.json({ ok: true, review });
  }

  if (data.action === 'update_request_status') {
    const requestItem = store.requests.find((r) => r.id === data.requestId);
    if (!requestItem) {
      return NextResponse.json({ error: 'Service request not found' }, { status: 404 });
    }
    requestItem.status = data.status;
    return NextResponse.json({ ok: true, request: requestItem });
  }

  if (data.action === 'delete_contact') {
    const index = store.contacts.findIndex((c) => c.id === data.contactId);
    if (index === -1) {
      return NextResponse.json({ error: 'Contact submission not found' }, { status: 404 });
    }
    store.contacts.splice(index, 1);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
