import { drizzle } from "drizzle-orm/node-postgres";
import pg, { type Client } from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// The test preload installs this before importing the built API.
const testConnectionOptions: { options: string; onConnect: (client: Client) => Promise<void> } | undefined =
  Reflect.get(globalThis, Symbol.for("onay.postgres-test.connection-options"));
export const pool = new Pool({ connectionString: process.env.DATABASE_URL, ...testConnectionOptions });
export const db = drizzle(pool, { schema });

export * from "./schema";
