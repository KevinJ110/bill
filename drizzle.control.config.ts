import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./db/control/schema.ts",
  out: "./db/control/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.CONTROL_DATABASE_URL!,
  },
});
