import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

if (!process.env.CONTROL_DATABASE_URL) {
  throw new Error("CONTROL_DATABASE_URL is not set");
}

// neon-http is a stateless, HTTP-based driver — safe to instantiate per
// request/invocation in serverless environments, no connection pool to
// exhaust. Works in Node.js and Edge runtimes alike.
const sql = neon(process.env.CONTROL_DATABASE_URL);

export const controlDb = drizzle(sql, { schema });
