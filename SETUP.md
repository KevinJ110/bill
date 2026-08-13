# Multi-tenant foundation — setup guide

This scaffold gives you: organization signup, subdomain routing, and
branch-per-tenant Postgres provisioning on Neon. It's built against the
**real Next.js 16.3.0 API** (confirmed against the installed package's own
docs) — notably `proxy.ts`, not `middleware.ts`, which was renamed in v16.

## 1. Install the new dependencies

Your current `package.json` uses plain `pg`. This scaffold uses Neon's
serverless driver instead, since it's HTTP-based and has no connection pool
to exhaust when you're juggling one connection per tenant on serverless
infra:

```bash
pnpm add @neondatabase/serverless
pnpm add -D drizzle-kit
```

You can keep `pg` if you still need it elsewhere, but nothing in this
scaffold uses it.

## 2. Drop these files into your project root

```
proxy.ts                          (project root — replaces any middleware.ts)
drizzle.control.config.ts         (project root)
drizzle.tenant.config.ts          (project root)
.env.example                      (merge into your existing .env.example)
db/control/schema.ts
db/control/client.ts
db/tenant/schema.ts
db/tenant/client.ts
lib/plans.ts
lib/slug.ts
lib/neon.ts
lib/tenant-provisioning.ts
lib/tenant-context.ts
app/signup/actions.ts
app/signup/page.tsx
```

If your project uses a `src/` directory, nest all of the above one level
in and update the `@/` alias usages accordingly (your `tsconfig.json`
already maps `@/*` to the project root, so this only matters if you move
to `src/`).

## 3. Wire up `lib/auth.ts`

`app/signup/actions.ts` imports `auth` from `@/lib/auth` and calls
`auth.api.signUpEmail(...)`. This scaffold doesn't include your better-auth
config since I don't have your existing setup — point that import at
wherever your better-auth server instance lives, and make sure it's
configured to use `CONTROL_DATABASE_URL` (better-auth's own tables belong
in the control-plane database, alongside `organizations`).

## 4. Neon setup

1. Create a Neon project (this becomes your control plane's project).
2. Copy its default branch connection string into `CONTROL_DATABASE_URL`.
3. Grab an API key from Neon's settings → `NEON_API_KEY`.
4. Copy the project ID → `NEON_PROJECT_ID`.

## 5. Generate and run migrations

```bash
# Control-plane tables (organizations, org_members, org_invites)
npx drizzle-kit generate --config drizzle.control.config.ts
npx drizzle-kit migrate --config drizzle.control.config.ts

# Tenant schema — this does NOT apply anywhere yet, it just generates the
# SQL bundle that gets run automatically against every new tenant branch
# by lib/tenant-provisioning.ts at signup time.
npx drizzle-kit generate --config drizzle.tenant.config.ts
```

Also run better-auth's own migration step (per your existing setup) against
`CONTROL_DATABASE_URL`.

## 6. Local subdomain testing

`NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000` lets you test subdomains locally
as `http://acme.localhost:3000` — most browsers resolve `*.localhost`
without any `/etc/hosts` edits. In production, set it to your real root
domain and configure a wildcard DNS record (`*.yourapp.com`) plus a
wildcard SSL cert (automatic on Vercel).

## 7. Try it

```bash
pnpm dev
```

Visit `http://localhost:3000/signup`, fill in the form. On submit:
1. A user is created via better-auth in the control-plane DB.
2. A new Neon branch is created for the tenant (~1-2s).
3. Tenant migrations run against that branch.
4. A default `company_settings` row is seeded.
5. You're redirected to `http://{slug}.localhost:3000/dashboard`.

(`/dashboard` doesn't exist yet — that's the next piece: the actual
invoicing/quoting UI, reading data via `getTenantDb()` from
`lib/tenant-context.ts`.)

## What's intentionally NOT in this scaffold

- Login page / session gating on subdomains (only signup is wired up)
- Stripe billing + plan enforcement (uses `lib/plans.ts` limits, not yet
  connected to Stripe or checked anywhere)
- The `/dashboard` app itself (invoices, quotes, customers UI)
- Encryption at rest for `organizations.tenant_db_url` — flagged with a
  comment in the schema; add before production

## Why these specific decisions

- **Neon branch-per-tenant, not project-per-tenant or shared-DB-with-tenant_id**:
  matches your "fully separate database" requirement while staying fast to
  provision (~seconds) and cheap at scale (branches are copy-on-write).
- **Subdomain routing via `proxy.ts`**: Next 16 renamed `middleware.ts` →
  `proxy.ts` and it now defaults to the Node.js runtime — confirmed from
  the installed package's own docs, not assumed from training data.
- **`neon-http` driver everywhere**: stateless/HTTP-based, so creating a
  fresh per-tenant DB client on every request (`getTenantDb()`) is cheap
  and safe on serverless — no pool exhaustion risk from juggling many
  tenant connections.
- **Plan/limit config lives in `lib/plans.ts`, sourced directly from your
  BillPilot pricing doc** (Starter/Business/Professional, ZAR pricing,
  exact feature limits) so it's the single place to update if pricing
  changes, and the same file will drive both Stripe product setup and
  usage-gating later.
