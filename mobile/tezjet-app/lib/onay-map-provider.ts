/** Provider selection is separate from MapLibre engine approval. This adapter
 * never fetches a style, installs a key, or supplies an implicit network URL. */
export type MapProviderApproval = Readonly<{
  id: string;
  styleURL: string;
  attributionText: string;
  attributionURL: string;
  approvalReference: string;
  resourceOrigins: readonly string[];
  stylePolicy: "reviewed-cascading-resources";
}>;
export type ApprovedMapProvider = MapProviderApproval;
const issued = new WeakSet<object>();
const fields = ["id", "styleURL", "attributionText", "attributionURL", "approvalReference", "resourceOrigins", "stylePolicy"];
const text = (value: unknown, maximum: number): value is string => typeof value === "string" &&
  value.trim() === value && value.length > 0 && value.length <= maximum && !/[\u0000-\u001f\u007f<>]/.test(value);

function publicHttps(value: unknown): URL | null {
  if (typeof value !== "string" || value.length > 2048 || value.trim() !== value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
        (url.port && url.port !== "443") || host.includes(":") || /^[\d.]+$/.test(host) || !host.includes(".") ||
        /(^|\.)(localhost|local|internal|invalid|test|example)$/.test(host) || host.endsWith(".")) return null;
    return url;
  } catch { return null; }
}

function valid(value: unknown): value is MapProviderApproval {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (Object.keys(item).length !== fields.length || !fields.every(field => Object.hasOwn(item, field)) ||
      !text(item.id, 80) || !text(item.attributionText, 300) || !text(item.approvalReference, 200) ||
      item.stylePolicy !== "reviewed-cascading-resources" || !publicHttps(item.styleURL) || !publicHttps(item.attributionURL) ||
      !Array.isArray(item.resourceOrigins) || item.resourceOrigins.length < 1 || item.resourceOrigins.length > 16) return false;
  const origins = item.resourceOrigins as unknown[];
  if (origins.some(origin => !publicHttps(origin) || publicHttps(origin)!.origin !== origin) || new Set(origins).size !== origins.length) return false;
  return origins.includes(publicHttps(item.styleURL)!.origin);
}

/** approvedPolicies is trusted code-owned evidence of a separately reviewed
 * provider/style/cascading-resource decision, NEVER props from map UI, JSON,
 * bridge input or a remote style. The owner-approved development registry below
 * remains opt-in and cannot select a production default.
 * Host allowlist assertions here do not enforce MapLibre's native egress/redirect
 * behavior; that still requires separate source/runtime verification. */
export function getValidatedMapProvider(input: unknown,
  approvedPolicies: readonly MapProviderApproval[] = []): ApprovedMapProvider | null {
  if (!valid(input)) return null;
  const same = (candidate: MapProviderApproval) => valid(candidate) &&
    fields.every(field => field === "resourceOrigins" ?
      JSON.stringify(candidate.resourceOrigins) === JSON.stringify(input.resourceOrigins) :
      candidate[field as keyof MapProviderApproval] === input[field as keyof MapProviderApproval]);
  if (!approvedPolicies.some(same)) return null;
  const result = Object.freeze({ id: input.id, styleURL: input.styleURL, attributionText: input.attributionText,
    attributionURL: input.attributionURL, approvalReference: input.approvalReference,
    resourceOrigins: Object.freeze([...input.resourceOrigins]), stylePolicy: input.stylePolicy });
  issued.add(result);
  return result;
}

/** JSON cloning, caller-written approval strings and objects never enable SDK
 * mount. Only a frozen object issued against a separate trusted registry does. */
export function isValidatedMapProvider(input: unknown): input is ApprovedMapProvider {
  return !!input && typeof input === "object" && issued.has(input);
}


/** Owner-approved public hosting for limited local development/testing only.
 * Metadata reviewed 2026-11-18: Liberty style, TileJSON, sprites and glyphs
 * currently reference this same origin. This is NOT native request interception;
 * provider-side changes/redirects and native cache still require runtime review.
 */
const openFreeMapPolicy: MapProviderApproval = Object.freeze({
  id: "openfreemap-development",
  styleURL: "https://tiles.openfreemap.org/styles/liberty",
  attributionText: "OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap",
  attributionURL: "https://www.openstreetmap.org/copyright",
  approvalReference: "ONAY-OWNER-20261118-OPENFREEMAP-LIMITED-DEV-TEST",
  resourceOrigins: Object.freeze(["https://tiles.openfreemap.org"]),
  stylePolicy: "reviewed-cascading-resources",
});

/** Explicit Expo public build settings, never secrets. Production builds remain
 * off even if a development opt-in is accidentally copied into their env.
 * No fetch, telemetry, location read, account, key or offline-pack setup occurs.
 */
export function getDevelopmentMapProvider(): ApprovedMapProvider | null {
  const environment = process.env.NODE_ENV;
  if ((environment !== "development" && environment !== "test") ||
      process.env.EXPO_PUBLIC_ONAY_MAP_ENVIRONMENT !== environment ||
      process.env.EXPO_PUBLIC_ONAY_MAP_PROVIDER !== "openfreemap") return null;
  return getValidatedMapProvider(openFreeMapPolicy, [openFreeMapPolicy]);
}

export function getMapProviderAttributions(provider: ApprovedMapProvider): readonly Readonly<{ text: string; url: string }>[] {
  if (!isValidatedMapProvider(provider)) return [];
  if (provider.id === openFreeMapPolicy.id && provider.styleURL === openFreeMapPolicy.styleURL) return [
    { text: "OpenFreeMap", url: "https://openfreemap.org/" },
    { text: "© OpenMapTiles", url: "https://www.openmaptiles.org/" },
    { text: "Data from OpenStreetMap", url: "https://www.openstreetmap.org/copyright" },
  ];
  return [{ text: provider.attributionText, url: provider.attributionURL }];
}
