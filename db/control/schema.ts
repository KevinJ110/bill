import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  boolean,
  integer,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { PLAN_IDS } from "@/lib/plans";

/**
 * CONTROL-PLANE DATABASE
 * One shared Postgres database (a Neon project's default branch) holding
 * tenant registry + billing state. Never holds invoice/quote business data
 * — that lives in each tenant's own Neon branch (see db/tenant/schema.ts).
 *
 * `user` / `session` / `account` / `verification` tables are managed by
 * better-auth's own migrations and are NOT redefined here. This file only
 * adds the SaaS-specific tables that reference better-auth's `user.id`.
 */

export const orgStatusEnum = pgEnum("org_status", [
  "provisioning", // Neon branch + migrations in progress
  "trialing",
  "active",
  "past_due",
  "canceled",
  "provisioning_failed",
]);

export const orgPlanEnum = pgEnum("org_plan", PLAN_IDS);

export const orgRoleEnum = pgEnum("org_role", ["owner", "admin", "member"]);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),

  name: text("name").notNull(),
  // Subdomain slug: {slug}.yourapp.com — lowercase, unique, url-safe
  slug: text("slug").notNull().unique(),

  // --- Tenant database location (Neon branch) ---
  neonProjectId: text("neon_project_id").notNull(),
  neonBranchId: text("neon_branch_id"),
  // Pooled connection string for the tenant branch. In production, encrypt
  // this at rest (e.g. via KMS envelope encryption) rather than storing
  // plaintext — flagged here so it isn't missed.
  tenantDbUrl: text("tenant_db_url"),

  // --- Billing / plan state ---
  status: orgStatusEnum("status").notNull().default("provisioning"),
  plan: orgPlanEnum("plan").notNull().default("trial"),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  billingInterval: text("billing_interval").default("monthly"), // 'monthly' | 'annual'

  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),

  // Add-ons purchased (see lib/plans.ts ADDONS) — simple counters/flags,
  // synced from Stripe subscription items once billing is wired up.
  extraUsers: integer("extra_users").notNull().default(0),
  whatsappAddon: boolean("whatsapp_addon").notNull().default(false),
  aiAssistantAddon: boolean("ai_assistant_addon").notNull().default(false),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgMembers = pgTable("org_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  // References better-auth's `user.id`. Not a hard FK here since better-auth
  // owns that table's lifecycle/migrations independently.
  userId: text("user_id").notNull(),
  role: orgRoleEnum("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgInvites = pgTable("org_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: orgRoleEnum("role").notNull().default("member"),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizationsRelations = relations(organizations, ({ many }) => ({
  members: many(orgMembers),
  invites: many(orgInvites),
}));

export const orgMembersRelations = relations(orgMembers, ({ one }) => ({
  organization: one(organizations, {
    fields: [orgMembers.orgId],
    references: [organizations.id],
  }),
}));
