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
 * bridge input or a remote style. No such active registry exists in R10.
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
