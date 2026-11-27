import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { clearPostgresClientEnvironment, withOnayTestDatabase } from "./postgres-test-guard.mjs";

const mode = process.argv[2];
clearPostgresClientEnvironment();

if (mode === "migrate") {
  const dbRoot = new URL("../../../lib/db/", import.meta.url);
  const require = createRequire(new URL("package.json", dbRoot));
  const { drizzle } = require("drizzle-orm/node-postgres");
  const { migrate } = require("drizzle-orm/node-postgres/migrator");
  const migrationsFolder = fileURLToPath(new URL("drizzle/", dbRoot));
  await withOnayTestDatabase(process.env.DATABASE_URL, client =>
    migrate(drizzle(client), {
      migrationsFolder,
      migrationsSchema: "drizzle",
      migrationsTable: "__drizzle_migrations",
    }),
  );
  console.log("Applied Onay test database migrations.");
  process.exit(0);
}

let args;

switch (mode) {
  case "test": {
    const testFiles = readdirSync(new URL(".", import.meta.url))
      .filter(name => name.endsWith(".test.mjs") && name !== "gps-timestamps.test.mjs")
      .sort()
      .map(name => fileURLToPath(new URL(name, import.meta.url)));
    args = ["--test", ...testFiles];
    break;
  }
  case "load":
    args = ["--test", "bench/queue-load.test.mjs"];
    break;
  default:
    throw new Error("Expected test, load, or migrate.");
}

await withOnayTestDatabase(process.env.DATABASE_URL);
const result = spawnSync(process.execPath, args, { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
