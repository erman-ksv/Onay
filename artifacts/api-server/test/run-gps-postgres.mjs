import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { closeTestPool } from "./postgres-test-guard.mjs";
import { gpsDatabaseUrl, requireGpsClusterIdentityVerification, validateLocalTestDatabaseUrl } from "./postgres-test-preflight.mjs";

const dbRoot = new URL("../../../lib/db/", import.meta.url);
const require = createRequire(new URL("package.json", dbRoot));
const { Pool } = require("pg");
const { drizzle } = require("drizzle-orm/node-postgres");
const { migrate } = require("drizzle-orm/node-postgres/migrator");

const admission = requireGpsClusterIdentityVerification();
assert.equal(process.env.DATABASE_URL, gpsDatabaseUrl);
const options = admission.connectionOptions("public");
const recordPath = `${admission.scratch}/socket/.onay-gps-admission.json`;
const record = readFileSync(recordPath, "utf8");

function writeRecord(content) {
  chmodSync(recordPath, 0o600);
  try { writeFileSync(recordPath, content); } finally { chmodSync(recordPath, 0o400); }
}

async function withChangedRecord(change, check) {
  admission.assertCurrent();
  try {
    writeRecord(JSON.stringify({ ...JSON.parse(record), ...change }));
    await check();
  } finally { writeRecord(record); }
}

assert.throws(() => validateLocalTestDatabaseUrl(gpsDatabaseUrl.replace("/onay_test?", "/postgres?")), /approved local Unix socket/);
assert.throws(() => validateLocalTestDatabaseUrl(gpsDatabaseUrl.replace("user=onay_test_user", "user=postgres")), /approved local Unix socket/);
assert.throws(() => validateLocalTestDatabaseUrl(gpsDatabaseUrl.replace("%2Frun%2Fpostgresql", "%2Ftmp")), /approved local Unix socket/);
await withChangedRecord({ pgdata: "/tmp/foreign-pgdata" }, () => {
  assert.throws(requireGpsClusterIdentityVerification, /unexpected PostgreSQL data directory/);
});
await withChangedRecord({ socketIdentity: "0:0" }, () => {
  assert.throws(requireGpsClusterIdentityVerification, /unexpected Unix socket/);
});
const wrongId = JSON.parse(record).systemIdentifier === "1" ? "2" : "1";
await withChangedRecord({ systemIdentifier: wrongId }, async () => {
  const wrong = requireGpsClusterIdentityVerification();
  const pool = new Pool({ connectionString: gpsDatabaseUrl, ...wrong.connectionOptions("public"), max: 1 });
  try {
    await assert.rejects(pool.query("SELECT 1"), /did not match the pinned Onay 16 test cluster/);
  } finally { await closeTestPool(pool); }
});

let verifiedConnections = 0;
const reconnect = new Pool({
  connectionString: gpsDatabaseUrl, ...options, max: 1, maxUses: 1,
  async onConnect(client) {
    await options.onConnect(client);
    verifiedConnections++;
  },
});
try {
  const first = await reconnect.query("SELECT pg_catalog.pg_backend_pid() AS pid");
  const next = await reconnect.query("SELECT pg_catalog.pg_backend_pid() AS pid");
  assert.notEqual(first.rows[0].pid, next.rows[0].pid);
  assert.equal(verifiedConnections, 2);
  await withChangedRecord({ systemIdentifier: wrongId }, async () => {
    await assert.rejects(reconnect.query("SELECT 1"), /launcher record changed/);
  });
  assert.equal(verifiedConnections, 2);
} finally { await closeTestPool(reconnect); }
console.log("GPS Guard checks passed: foreign PGDATA, socket and identifier; wrong database and role; verified reconnect and rejected changed admission.");

const pool = new Pool({ connectionString: gpsDatabaseUrl, ...options, max: 1 });
try {
  const client = await pool.connect();
  try {
    await migrate(drizzle(client), {
      migrationsFolder: fileURLToPath(new URL("drizzle/", dbRoot)),
      migrationsSchema: "drizzle",
      migrationsTable: "__drizzle_migrations",
    });
  } finally { client.release(); }
} finally { await closeTestPool(pool); }
console.log("Applied Onay migrations to the verified disposable GPS database.");

const result = spawnSync(process.execPath, ["--test", "--test-reporter=tap",
  fileURLToPath(new URL("gps-timestamps.test.mjs", import.meta.url))], { stdio: "inherit" });
if (result.error) throw result.error;
const cleanupPool = new Pool({ connectionString: gpsDatabaseUrl, ...options, max: 1 });
try {
  const { rows } = await cleanupPool.query(
    "SELECT count(*)::int AS count FROM pg_catalog.pg_namespace WHERE nspname ~ '^gps_timestamp_[0-9a-f]{32}$'",
  );
  assert.equal(rows[0].count, 0, "GPS fixture schema remains in the disposable database.");
  console.log("GPS launcher confirmed zero fixture schemas after the test process exited.");
} finally { await closeTestPool(cleanupPool); }
process.exitCode = result.status ?? 1;
