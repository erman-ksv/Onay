import { clearPostgresClientEnvironment, onayTestConnectionOptions } from "./postgres-test-guard.mjs";

clearPostgresClientEnvironment();
globalThis[Symbol.for("onay.postgres-test.connection-options")] =
  onayTestConnectionOptions(process.env.DATABASE_URL, { allowTestOptions: true });
