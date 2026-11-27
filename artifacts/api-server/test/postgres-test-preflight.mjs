import { constants, openSync, readFileSync, closeSync, fstatSync, statSync, lstatSync, readlinkSync, realpathSync } from "node:fs";
import { verifyOnayTestSession } from "./postgres-test-guard.mjs";

const socketDirectory = "/var/run/postgresql";
const socketFile = ".s.PGSQL.5432";
export const gpsDatabaseUrl = "postgresql:///onay_test?host=%2Fvar%2Frun%2Fpostgresql&port=5432&user=onay_test_user";

export function validateLocalTestDatabaseUrl(connectionString) {
  let url;
  try {
    if (typeof connectionString !== "string" || connectionString.length === 0) throw new Error();
    url = new URL(connectionString);
  } catch {
    throw new Error("PostgreSQL test preflight rejected an invalid database URL.");
  }

  const params = [...url.searchParams.entries()];
  const expected = new Map([
    ["host", "/var/run/postgresql"],
    ["port", "5432"],
    ["user", "onay_test_user"],
  ]);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "" || url.port !== "" || url.username !== "" || url.password !== "" ||
    url.hash !== "" || url.pathname !== "/onay_test" || params.length !== expected.size ||
    params.some(([key, value]) => expected.get(key) !== value) ||
    expected.size !== new Set(params.map(([key]) => key)).size
  ) {
    throw new Error("PostgreSQL test preflight requires the approved local Unix socket transport.");
  }
  return connectionString;
}

function requireMatch(condition, message) {
  if (!condition) throw new Error(`GPS PostgreSQL test is blocked: ${message}`);
}

function identity(file) {
  const { dev, ino } = statSync(file, { bigint: true });
  return `${dev}:${ino}`;
}

function readAdmission() {
  const fd = openSync(`${socketDirectory}/.onay-gps-admission.json`, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    requireMatch(stat.isFile() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o400 && stat.size <= 4096,
      "invalid launcher record permissions");
    return JSON.parse(readFileSync(fd, "utf8"));
  } finally { closeSync(fd); }
}

export function requireGpsClusterIdentityVerification(connectionString = process.env.DATABASE_URL) {
  validateLocalTestDatabaseUrl(connectionString);
  requireMatch(!Object.keys(process.env).some(key => /^(?:PG[A-Z_]|NODE_PG_FORCE_NATIVE$)/.test(key)),
    "inherited PostgreSQL client settings");
  let admission;
  try { admission = readAdmission(); } catch (cause) {
    throw new Error("GPS PostgreSQL test is blocked: verified disposable launcher record required", { cause });
  }
  requireMatch(admission && typeof admission === "object", "invalid launcher record");
  const { scratch, systemIdentifier, socketIdentity, pid, mountNamespace, networkNamespace } = admission;
  requireMatch(admission.version === 1 && /^\/tmp\/onay-gps\.[A-Za-z0-9]+$/.test(scratch) &&
    /^[1-9][0-9]{0,19}$/.test(systemIdentifier) && /^[1-9][0-9]*$/.test(pid), "invalid launcher record");
  const pgdata = `${scratch}/data`;
  requireMatch(admission.pgdata === pgdata, "unexpected PostgreSQL data directory");
  const socket = `${socketDirectory}/${socketFile}`;
  function assertCurrent() {
    requireMatch(JSON.stringify(readAdmission()) === JSON.stringify(admission), "launcher record changed");
    requireMatch(mountNamespace === readlinkSync("/proc/self/ns/mnt") &&
      networkNamespace === readlinkSync("/proc/self/ns/net") &&
      mountNamespace === readlinkSync(`/proc/${pid}/ns/mnt`) &&
      networkNamespace === readlinkSync(`/proc/${pid}/ns/net`), "unexpected process namespace");
    const mountPoint = realpathSync(socketDirectory);
    const mountInfo = readFileSync("/proc/self/mountinfo", "utf8").split("\n");
    const scratchStat = statSync(scratch);
    requireMatch(scratchStat.isDirectory() && scratchStat.uid === process.getuid() &&
      (scratchStat.mode & 0o777) === 0o700 && realpathSync(scratch) === scratch, "unexpected launcher directory");
    const socketStat = lstatSync(socket);
    requireMatch(mountInfo.some(line => line.split(" ")[4] === mountPoint) &&
      identity(socketDirectory) === identity(`${scratch}/socket`) &&
      socketStat.isSocket() && socketStat.uid === process.getuid() &&
      identity(socket) === socketIdentity, "unexpected Unix socket");
    const [livePid, liveData, , port, socketDir] = readFileSync(`${pgdata}/postmaster.pid`, "utf8").split("\n");
    requireMatch(realpathSync(pgdata) === pgdata && livePid === pid && liveData === pgdata &&
      port === "5432" && socketDir === socketDirectory && realpathSync(`/proc/${pid}/cwd`) === pgdata &&
      readFileSync(`${pgdata}/PG_VERSION`, "utf8").trim() === "16", "unexpected PostgreSQL data directory");
  }
  assertCurrent();
  return Object.freeze({
    scratch,
    assertCurrent,
    connectionOptions(searchPath) {
      requireMatch(searchPath === "public" || /^gps_timestamp_[0-9a-f]{32}$/.test(searchPath), "invalid search path");
      return {
        options: `-c search_path=${searchPath}`,
        connectionTimeoutMillis: 5000,
        query_timeout: 5000,
        statement_timeout: 4000,
        lock_timeout: 2000,
        onConnect: async client => {
          assertCurrent();
          const { rows } = await client.query("SELECT pg_catalog.inet_server_addr() IS NULL AND pg_catalog.inet_client_addr() IS NULL AS unix");
          requireMatch(rows[0]?.unix === true, "expected a Unix-socket PostgreSQL session");
          await verifyOnayTestSession(client, systemIdentifier, searchPath);
        },
      };
    },
  });
}
