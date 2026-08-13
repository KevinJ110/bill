/**
 * BillPilot plan configuration.
 * Source of truth: BillPilot_Pricing_Structure.pdf
 *
 * This file is imported by:
 *  - tenant provisioning (to set trial defaults)
 *  - usage-gating middleware/helpers (to enforce limits)
 *  - Stripe webhook handler (to map Stripe price IDs -> plan)
 *  - pricing page UI
 *
 * `null` = unlimited.
 */

export const PLAN_IDS = ["trial", "starter", "business", "professional"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface PlanLimits {
  invoicesPerMonth: number | null;
  quotesPerMonth: number | null;
  customers: number | null;
  products: number | null;
  users: number | null;
  emailsPerMonth: number | null;
  emailTemplates: number | null;
  recurringInvoicesActive: number | null;
  documentHistoryMonths: number | null;
}

export interface PlanFeatures {
  customLogo: boolean;
  customInvoiceColours: boolean;
  customText: "basic" | "advanced";
  keywordHighlighting: boolean;
  automaticSending: boolean;
  paymentTracking: "basic" | "full";
  overdueTracking: boolean;
  automaticReminders: boolean;
  reports: "basic" | "advanced";
  revenueDashboard: boolean;
  dataExport: "none" | "csv" | "csv_excel";
  multipleCurrencies: boolean;
  vatSupport: boolean;
  customNumbering: "basic" | "custom";
  clientPortal: boolean;
  apiAccess: boolean;
  prioritySupport: "none" | "standard" | "priority";
  cloudBackup: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  priceMonthlyZAR: number | null;
  priceAnnualZAR: number | null;
  limits: PlanLimits;
  features: PlanFeatures;
}

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: "trial",
    name: "Free Trial",
    priceMonthlyZAR: 0,
    priceAnnualZAR: 0,
    // Trial mirrors Business-tier features so prospects see full value,
    // capped low on volume to control abuse. Adjust as needed.
    limits: {
      invoicesPerMonth: 10,
      quotesPerMonth: 10,
      customers: 25,
      products: 25,
      users: 3,
      emailsPerMonth: 50,
      emailTemplates: 5,
      recurringInvoicesActive: 5,
      documentHistoryMonths: 24,
    },
    features: {
      customLogo: true,
      customInvoiceColours: true,
      customText: "advanced",
      keywordHighlighting: true,
      automaticSending: true,
      paymentTracking: "full",
      overdueTracking: true,
      automaticReminders: true,
      reports: "advanced",
      revenueDashboard: true,
      dataExport: "csv",
      multipleCurrencies: true,
      vatSupport: true,
      customNumbering: "custom",
      clientPortal: false,
      apiAccess: false,
      prioritySupport: "none",
      cloudBackup: true,
    },
  },

  starter: {
    id: "starter",
    name: "Starter",
    priceMonthlyZAR: 99,
    priceAnnualZAR: 999,
    limits: {
      invoicesPerMonth: 30,
      quotesPerMonth: 20,
      customers: 50,
      products: 50,
      users: 1,
      emailsPerMonth: 30,
      emailTemplates: 1,
      recurringInvoicesActive: 0,
      documentHistoryMonths: 12,
    },
    features: {
      customLogo: true,
      customInvoiceColours: false,
      customText: "basic",
      keywordHighlighting: false,
      automaticSending: false,
      paymentTracking: "basic",
      overdueTracking: false,
      automaticReminders: false,
      reports: "basic",
      revenueDashboard: false,
      dataExport: "none",
      multipleCurrencies: false,
      vatSupport: true,
      customNumbering: "basic",
      clientPortal: false,
      apiAccess: false,
      prioritySupport: "none",
      cloudBackup: true,
    },
  },

  business: {
    id: "business",
    name: "Business",
    priceMonthlyZAR: 199,
    priceAnnualZAR: 1999,
    limits: {
      invoicesPerMonth: 150,
      quotesPerMonth: 100,
      customers: 500,
      products: 500,
      users: 3,
      emailsPerMonth: 300,
      emailTemplates: 5,
      recurringInvoicesActive: 20,
      documentHistoryMonths: 24,
    },
    features: {
      customLogo: true,
      customInvoiceColours: true,
      customText: "advanced",
      keywordHighlighting: true,
      automaticSending: true,
      paymentTracking: "full",
      overdueTracking: true,
      automaticReminders: true,
      reports: "advanced",
      revenueDashboard: true,
      dataExport: "csv",
      multipleCurrencies: true,
      vatSupport: true,
      customNumbering: "custom",
      clientPortal: false,
      apiAccess: false,
      prioritySupport: "standard",
      cloudBackup: true,
    },
  },

  professional: {
    id: "professional",
    name: "Professional",
    priceMonthlyZAR: 399,
    priceAnnualZAR: 3999,
    limits: {
      invoicesPerMonth: null,
      quotesPerMonth: null,
      customers: null,
      products: null,
      users: 10,
      emailsPerMonth: 1000,
      emailTemplates: null,
      recurringInvoicesActive: null,
      documentHistoryMonths: null,
    },
    features: {
      customLogo: true,
      customInvoiceColours: true,
      customText: "advanced",
      keywordHighlighting: true,
      automaticSending: true,
      paymentTracking: "full",
      overdueTracking: true,
      automaticReminders: true,
      reports: "advanced",
      revenueDashboard: true,
      dataExport: "csv_excel",
      multipleCurrencies: true,
      vatSupport: true,
      customNumbering: "custom",
      clientPortal: true,
      apiAccess: true,
      prioritySupport: "priority",
      cloudBackup: true,
    },
  },
};

/** Recommended add-ons (billed as Stripe add-on prices attached to the subscription). */
export const ADDONS = {
  extraUser: { name: "Extra user", priceMonthlyZAR: 49, unit: "per user" },
  extraEmailCredits: { name: "Extra email credits", priceZAR: 20, unit: "per 100 emails" },
  additionalCompany: { name: "Additional company", priceMonthlyZAR: 99, unit: "per company" },
  premiumTemplates: { name: "Premium document templates", priceMonthlyZAR: 49, unit: "flat" },
  whatsappIntegration: { name: "WhatsApp integration", priceMonthlyZAR: 99, unit: "flat" },
  aiAssistant: { name: "AI assistant", priceMonthlyZAR: 99, unit: "flat" },
} as const;

export const TRIAL_LENGTH_DAYS = 14;

export function getPlan(id: PlanId): Plan {
  return PLANS[id];
}
