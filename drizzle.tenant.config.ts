import { defineConfig } from "drizzle-kit";

// This config is only used to GENERATE migrations from db/tenant/schema.ts
// (`drizzle-kit generate`). The resulting SQL in db/tenant/migrations is
// applied to every new tenant branch at provisioning time via
// drizzle-orm/neon-http/migrator inside lib/tenant-provisioning.ts — this
// config itself never runs against a "real" tenant in production.
//
// TENANT_TEMPLATE_DATABASE_URL only needs to point at *some* throwaway Neon
// branch if you want to `drizzle-kit push` for local iteration; it's not
// required for `drizzle-kit generate`.
export default defineConfig({
  schema: "./db/tenant/schema.ts",
  out: "./db/tenant/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.TENANT_TEMPLATE_DATABASE_URL ?? "postgresql://placeholder",
  },
});
