import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { controlDb } from "@/db/control/client";
import { organizations, orgMembers, type orgRoleEnum } from "@/db/control/schema";
import { getTenantDb as buildTenantDb, type TenantDb } from "@/db/tenant/client";

export const ORG_SLUG_HEADER = "x-org-slug";

/**
 * Resolves the organization for the current request based on the subdomain
 * proxy.ts wrote into ORG_SLUG_HEADER. Wrapped in React's `cache()` so it
 * only hits the control-plane DB once per request no matter how many
 * server components/actions call it.
 */
export const getCurrentOrg = cache(async () => {
  const h = await headers();
  const slug = h.get(ORG_SLUG_HEADER);
  if (!slug) return null;

  const org = await controlDb.query.organizations.findFirst({
    where: eq(organizations.slug, slug),
  });
  return org ?? null;
});

/** Throws if there's no resolvable org for this request — use in server actions/route handlers that require tenant context. */
export async function requireCurrentOrg() {
  const org = await getCurrentOrg();
  if (!org) throw new Error("No organization found for this subdomain");
  if (!org.tenantDbUrl) throw new Error(`Organization ${org.slug} has no provisioned database yet`);
  return org;
}

/** Tenant DB client for the current request's org. */
export const getTenantDb = cache(async (): Promise<TenantDb> => {
  const org = await requireCurrentOrg();
  return buildTenantDb(org.tenantDbUrl!);
});

/** Role of a given better-auth user within the current org, or null if not a member. */
export async function getMemberRole(
  userId: string
): Promise<(typeof orgRoleEnum.enumValues)[number] | null> {
  const org = await requireCurrentOrg();
  const member = await controlDb.query.orgMembers.findFirst({
    where: (m, { and, eq }) => and(eq(m.orgId, org.id), eq(m.userId, userId)),
  });
  return member?.role ?? null;
}
