/**
 * Thin wrapper around the Neon REST API for branch-per-tenant provisioning.
 * Docs: https://api-docs.neon.tech/reference/getting-started-with-neon-api
 *
 * Pattern: one Neon PROJECT for the whole app, one BRANCH per tenant.
 * Branches are copy-on-write and provision in seconds — this is the
 * standard way to get "a separate database per customer" without the
 * operational cost of separate servers/projects per tenant.
 */

const NEON_API_BASE = "https://console.neon.tech/api/v2";

function assertEnv() {
  if (!process.env.NEON_API_KEY) throw new Error("NEON_API_KEY is not set");
  if (!process.env.NEON_PROJECT_ID) throw new Error("NEON_PROJECT_ID is not set");
}

async function neonFetch(path: string, init?: RequestInit) {
  assertEnv();
  const res = await fetch(`${NEON_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.NEON_API_KEY}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Neon API error ${res.status} on ${path}: ${body}`);
  }
  return res.json();
}

export interface CreatedTenantBranch {
  branchId: string;
  /** Pooled connection URI, includes db name + role + password. Store as-is (encrypted at rest in production). */
  connectionUri: string;
}

/**
 * Creates a new branch off the project's default (main) branch, named after
 * the tenant slug, and returns a ready-to-use pooled connection string.
 */
export async function createTenantBranch(orgSlug: string): Promise<CreatedTenantBranch> {
  const projectId = process.env.NEON_PROJECT_ID!;

  const result = await neonFetch(`/projects/${projectId}/branches`, {
    method: "POST",
    body: JSON.stringify({
      branch: { name: `tenant-${orgSlug}` },
      endpoints: [{ type: "read_write" }],
    }),
  });

  const branchId: string = result.branch.id;

  // The connection_uris array is returned directly on branch creation when
  // endpoints are requested in the same call.
  const connectionUri: string | undefined = result.connection_uris?.[0]?.connection_uri;

  if (!connectionUri) {
    throw new Error(
      `Neon branch ${branchId} created but no connection URI was returned`
    );
  }

  return { branchId, connectionUri };
}

/** Used when signup fails partway through, or when offboarding a canceled tenant. */
export async function deleteTenantBranch(branchId: string): Promise<void> {
  const projectId = process.env.NEON_PROJECT_ID!;
  await neonFetch(`/projects/${projectId}/branches/${branchId}`, {
    method: "DELETE",
  });
}
