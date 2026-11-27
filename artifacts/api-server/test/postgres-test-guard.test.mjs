import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertOnayTestPools,
  clearPostgresClientEnvironment,
  onayTestConnectionOptions,
  validateOnayTestDatabaseUrl,
} from "./postgres-test-guard.mjs";

const testUrl = new URL("postgresql://onay_test_user:fixture@127.0.0.1:55432/onay_test");

test("ordinary integration tests require the dedicated database endpoint before connecting", async () => {
  assert.doesNotThrow(() => validateOnayTestDatabaseUrl(testUrl.href));

  for (const [field, value] of [
    ["hostname", "example.invalid"],
    ["port", "5432"],
    ["pathname", "/onay_local"],
    ["pathname", "/onay"],
    ["username", "postgres"],
    ["search", "?host=example.invalid"],
    ["search", "?dbname=onay"],
    ["search", "?user=postgres"],
  ]) {
    const wrongTarget = new URL(testUrl);
    wrongTarget[field] = value;
    let queries = 0;
    let closed = false;
    const pool = {
      options: { connectionString: wrongTarget.href },
      query: async () => { queries++; },
      end: async () => { closed = true; },
    };
    await assert.rejects(assertOnayTestPools(pool), /require onay_test as onay_test_user/);
    assert.equal(queries, 0);
    assert.equal(closed, true);
  }
});

test("only fixture processes can supply the private schema options", () => {
  const isolatedUrl = new URL(testUrl);
  isolatedUrl.searchParams.set("options", "-c search_path=fixture_123");
  isolatedUrl.searchParams.set("application_name", "fixture-123");
  assert.throws(() => validateOnayTestDatabaseUrl(isolatedUrl.href));
  assert.doesNotThrow(() => validateOnayTestDatabaseUrl(isolatedUrl.href, { allowTestOptions: true }));

  isolatedUrl.searchParams.append("options", "-c search_path=public");
  assert.throws(() => validateOnayTestDatabaseUrl(isolatedUrl.href, { allowTestOptions: true }));
});

test("each connection checks the pinned system identifier and the intended schema", async () => {
  const name = "ONAY_PG_SYSTEM_IDENTIFIER";
  const original = process.env[name];
  const identifier = "7700000000000000001";
  process.env[name] = identifier;
  try {
    const connection = onayTestConnectionOptions(testUrl.href);
    assert.equal(connection.options, "-c search_path=public");
    assert.equal(connection.connectionTimeoutMillis, 5000);
    await assert.rejects(connection.onConnect({
      query: async ({ values, query_timeout }) => {
        assert.deepEqual(values, [identifier, "public"]);
        assert.equal(query_timeout, 5000);
        return { rows: [{ matches: false }] };
      },
    }), /pinned Onay 16 test cluster/);
    await assert.rejects(connection.onConnect({
      query: async () => { throw new Error("Query read timeout"); },
    }), /Query read timeout/);
  } finally {
    if (original === undefined) delete process.env[name];
    else process.env[name] = original;
  }
});

test("libpq overrides are cleared for the standard runner", () => {
  const overrides = ["PGOPTIONS", "PGHOSTADDR", "PGSERVICE", "PGSERVICEFILE", "NODE_PG_FORCE_NATIVE"];
  const previous = overrides.map(key => process.env[key]);
  try {
    for (const key of overrides) process.env[key] = "fixture";
    assert.throws(() => onayTestConnectionOptions(testUrl.href), /clear inherited PostgreSQL client settings/);
    clearPostgresClientEnvironment();
    for (const key of overrides) assert.equal(process.env[key], undefined);
  } finally {
    for (const [index, key] of overrides.entries()) {
      if (previous[index] === undefined) delete process.env[key];
      else process.env[key] = previous[index];
    }
  }
});
