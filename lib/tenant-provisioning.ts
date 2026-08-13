import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { controlDb } from "@/db/control/client";
import { organizations, orgMembers } from "@/db/control/schema";
import { getTenantDb } from "@/db/tenant/client";
import { createTenantBranch, deleteTenantBranch } from "@/lib/neon";
import { isValidSlug, slugify } from "@/lib/slug";
import { TRIAL_LENGTH_DAYS } from "@/lib/plans";
import { companySettings } from "@/db/tenant/schema";

export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`Subdomain "${slug}" is already taken`);
    this.name = "SlugTakenError";
  }
}

export interface ProvisionTenantInput {
  companyName: string;
  /** Desired subdomain; will be slugified. Pass companyName again if you don't collect this separately. */
  requestedSlug: string;
  /** better-auth user id of the person signing up — becomes the org owner. */
  ownerUserId: string;
}

/**
 * Full signup flow for a new client company:
 *   1. Reserve the slug (insert org row, status='provisioning')
 *   2. Create a Neon branch for this tenant
 *   3. Run tenant migrations against the new branch
 *   4. Seed default company_settings row
 *   5. Add the signing-up user as 'owner'
 *   6. Flip org status to 'trialing'
 *
 * If any step after (1) fails, the org row is marked
 * 'provisioning_failed' (and the branch is cleaned up if it was created)
 * rather than left in a half-built state — safe to retry signup with the
 * same slug afterwards.
 */
export async function provisionTenant(input: ProvisionTenantInput) {
  const slug = slugify(input.requestedSlug);
  if (!isValidSlug(slug)) {
    throw new Error(`"${slug}" is not a valid subdomain`);
  }

  const existing = await controlDb.query.organizations.findFirst({
    where: eq(organizations.slug, slug),
  });
  if (existing) throw new SlugTakenError(slug);

  const [org] = await controlDb
    .insert(organizations)
    .values({
      name: input.companyName,
      slug,
      neonProjectId: process.env.NEON_PROJECT_ID!,
      status: "provisioning",
      plan: "trial",
    })
    .returning();

  let branchId: string | undefined;

  try {
    const branch = await createTenantBranch(slug);
    branchId = branch.branchId;

    // Run tenant schema migrations against the fresh branch.
    const tenantDb = getTenantDb(branch.connectionUri);
    await migrate(tenantDb, { migrationsFolder: "./db/tenant/migrations" });

    // Seed a default settings row so the app never renders with none.
    await tenantDb.insert(companySettings).values({
      companyName: input.companyName,
    });

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_LENGTH_DAYS);

    const [updatedOrg] = await controlDb
      .update(organizations)
      .set({
        neonBranchId: branch.branchId,
        tenantDbUrl: branch.connectionUri,
        status: "trialing",
        trialEndsAt,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, org.id))
      .returning();

    await controlDb.insert(orgMembers).values({
      orgId: org.id,
      userId: input.ownerUserId,
      role: "owner",
    });

    return updatedOrg;
  } catch (err) {
    await controlDb
      .update(organizations)
      .set({ status: "provisioning_failed", updatedAt: new Date() })
      .where(eq(organizations.id, org.id));

    if (branchId) {
      // Best-effort cleanup; don't let a cleanup failure mask the original error.
      await deleteTenantBranch(branchId).catch(() => {});
    }

    throw err;
  }
}
