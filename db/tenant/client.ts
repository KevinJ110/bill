import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Builds a Drizzle client bound to ONE tenant's database branch.
 * Cheap to call per-request: neon-http has no persistent connection to
 * exhaust, so there's no benefit to caching this across invocations.
 *
 * Callers should get `tenantDbUrl` from the `organizations` row for the
 * current subdomain (see lib/tenant-context.ts) — never hardcode it.
 */
export function getTenantDb(tenantDbUrl: string) {
  const sql = neon(tenantDbUrl);
  return drizzle(sql, { schema });
}

export type TenantDb = ReturnType<typeof getTenantDb>;
