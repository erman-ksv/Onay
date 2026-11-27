import { createRequire } from "node:module";

const closingPools = new WeakMap();
const closedPools = new WeakSet();

const postgresClientVariable = /^(?:PG[A-Z_]|NODE_PG_FORCE_NATIVE$)/;
const verificationTimeoutMillis = 5000;

export function clearPostgresClientEnvironment() {
  for (const key of Object.keys(process.env)) {
    if (postgresClientVariable.test(key)) delete process.env[key];
  }
}

export function validateOnayTestDatabaseUrl(connectionString, { allowTestOptions = false } = {}) {
  let url;
  try {
    url = new URL(connectionString);
    decodeURIComponent(url.password);
  } catch {
    throw new Error("Set DATABASE_URL to the dedicated local Onay PostgreSQL 16 test database.");
  }

  const params = [...url.searchParams];
  const allowedParams = allowTestOptions ? {
    options: /^-c search_path=[a-z0-9_]+$/,
    application_name: /^[a-zA-Z0-9_-]+$/,
  } : {};
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" || url.port !== "55432" ||
    url.pathname !== "/onay_test" || url.username !== "onay_test_user" ||
    !url.password || url.hash ||
    new Set(url.searchParams.keys()).size !== params.length ||
    params.some(([key, value]) => !Object.hasOwn(allowedParams, key) || !allowedParams[key].test(value))
  ) {
    throw new Error("Onay tests require onay_test as onay_test_user at 127.0.0.1:55432.");
  }
  return url;
}

export function onayTestConnectionOptions(connectionString, validationOptions) {
  const url = validateOnayTestDatabaseUrl(connectionString, validationOptions);
  if (Object.keys(process.env).some(key => postgresClientVariable.test(key))) {
    throw new Error("Use the Onay test runner to clear inherited PostgreSQL client settings.");
  }
  const systemIdentifier = process.env.ONAY_PG_SYSTEM_IDENTIFIER;
  if (!/^[1-9][0-9]{0,19}$/.test(systemIdentifier ?? "")) {
    throw new Error("Set ONAY_PG_SYSTEM_IDENTIFIER from the local Compose launcher.");
  }
  const options = url.searchParams.get("options") ?? "-c search_path=public";
  const searchPath = options.slice("-c search_path=".length);
  return {
    options,
    connectionTimeoutMillis: verificationTimeoutMillis,
    onConnect: client => verifyOnayTestSession(client, systemIdentifier, searchPath),
  };
}

export async function verifyOnayTestSession(client, systemIdentifier, searchPath) {
  const { rows } = await client.query({
    text: `SELECT pg_catalog.current_setting('server_version_num')::integer BETWEEN 160000 AND 169999
             AND control.system_identifier::text = $1::text
             AND pg_catalog.current_setting('search_path') = $2::text
             AND current_database() = 'onay_test'
             AND session_user = 'onay_test_user'
             AND current_user = session_user
             AND db.datdba = login_role.oid
             AND pg_catalog.shobj_description(db.oid, 'pg_database') = 'onay-local-pg16-test'
             AND login_role.rolcanlogin
             AND NOT (login_role.rolsuper OR login_role.rolcreatedb OR login_role.rolcreaterole
                      OR login_role.rolreplication OR login_role.rolbypassrls OR login_role.rolinherit)
             AND NOT EXISTS (
               SELECT FROM pg_catalog.pg_auth_members AS membership
               WHERE membership.member = login_role.oid
             )
             AND EXISTS (SELECT FROM pg_catalog.pg_database WHERE datname = 'onay_local')
             AND NOT EXISTS (
               SELECT FROM pg_catalog.pg_database AS other
               WHERE other.oid <> db.oid
                 AND pg_catalog.has_database_privilege(login_role.oid, other.oid, 'CONNECT')
             )
             AS matches
      FROM pg_catalog.pg_database AS db
      JOIN pg_catalog.pg_roles AS login_role ON login_role.rolname = session_user
      CROSS JOIN pg_catalog.pg_control_system() AS control
      WHERE db.datname = current_database()`,
    values: [systemIdentifier, searchPath],
    query_timeout: verificationTimeoutMillis,
  });
  if (rows?.[0]?.matches !== true) {
    throw new Error("PostgreSQL did not match the pinned Onay 16 test cluster, schema or restricted role.");
  }
}

export async function withOnayTestDatabase(connectionString, useClient) {
  const connectionOptions = onayTestConnectionOptions(connectionString);
  const require = createRequire(new URL("../../../lib/db/package.json", import.meta.url));
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString, ...connectionOptions, max: 1 });
  try {
    const client = await pool.connect();
    try {
      return await useClient?.(client);
    } finally {
      client.release();
    }
  } finally {
    await closeTestPool(pool);
  }
}

export async function closeTestPool(pool) {
  if (!pool) return;
  if (closedPools.has(pool)) return;
  const pendingClose = closingPools.get(pool);
  if (pendingClose) return pendingClose;

  const closeAttempt = Promise.resolve().then(() => pool.end());
  closingPools.set(pool, closeAttempt);
  try {
    await closeAttempt;
    closedPools.add(pool);
  } finally {
    if (closingPools.get(pool) === closeAttempt) closingPools.delete(pool);
  }
}

export async function assertOnayTestPools(...pools) {
  const uniquePools = [...new Set(pools)];

  try {
    if (uniquePools.length === 0 || uniquePools.some(pool => !pool || typeof pool.query !== "function")) {
      throw new Error("PostgreSQL test preflight received an invalid pool list.");
    }
    for (const pool of uniquePools) {
      const options = onayTestConnectionOptions(pool.options?.connectionString, { allowTestOptions: true });
      if (pool.totalCount !== 0 || pool.options.onConnect) {
        throw new Error("The Onay test verifier must be installed on an unused pool.");
      }
      Object.assign(pool.options, options);
      await pool.query("SELECT 1");
    }
  } catch (preflightError) {
    const closeResults = await Promise.allSettled(uniquePools.map(closeTestPool));
    const closeErrors = closeResults.filter(result => result.status === "rejected").map(result => result.reason);
    if (closeErrors.length > 0) {
      throw new AggregateError(
        [preflightError, ...closeErrors],
        "PostgreSQL test preflight failed and one or more pools could not be closed.",
        { cause: preflightError },
      );
    }
    throw preflightError;
  }
}
