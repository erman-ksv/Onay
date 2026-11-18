import { ApiError, validateApiEndpoint } from "./api.ts";
import { DriverRouteError, isDriverDirection, orderedDriverStops, parseDriverRoute, parseDriverRouteCatalog,
  type DriverDirection, type DriverRouteOption } from "./driver-routes.ts";

/** UI slots A/B are start/end; slot C is additional map focus, not a via-stop.
 * These slots are independent of stop.code: configured code C can be start/end. */
export type MapStopRole = "A" | "B" | "C";
export type MapSelection = Partial<Record<MapStopRole, string>>;
export type MapSelectionEvent = {
  role: MapStopRole; stopId: string; routeId: string; routeUpdatedAt: string; direction: DriverDirection;
};

/** Resolve against the newly decoded catalog, never an old selected route
 * object. A changed version needs an explicit host refresh of selection state. */
export function resolveMapRouteReference(reference: { routeId: string; routeUpdatedAt: string },
  routes: readonly DriverRouteOption[]): { status: "ready"; route: DriverRouteOption } |
    { status: "missing" | "changed" | "invalid"; route: null } {
  const matches = routes.filter(route => route.id === reference.routeId);
  if (matches.length === 0) return { status: "missing", route: null };
  if (matches.length !== 1) return { status: "invalid", route: null };
  let route: DriverRouteOption;
  try { route = parseDriverRoute(matches[0]); } catch { return { status: "invalid", route: null }; }
  return route.updatedAt === reference.routeUpdatedAt ? { status: "ready", route } : { status: "changed", route: null };
}

/** Future PassengerRouteOrder boundary only. No quote, mutation or booking call. */
export function validateMapSelectionEvent(input: unknown, route: DriverRouteOption | null,
  direction: DriverDirection, selection: MapSelection = {}): MapSelectionEvent | null {
  if (!route || !input || typeof input !== "object" || Array.isArray(input) || !isDriverDirection(direction)) return null;
  const event = input as Record<string, unknown>;
  const fields = ["role", "stopId", "routeId", "routeUpdatedAt", "direction"];
  if (Object.keys(event).length !== fields.length || !fields.every(key => Object.hasOwn(event, key)) ||
      !["A", "B", "C"].includes(event.role as string) || typeof event.stopId !== "string" ||
      event.routeId !== route.id || event.routeUpdatedAt !== route.updatedAt || event.direction !== direction) return null;
  let canonical: DriverRouteOption;
  try { canonical = parseDriverRoute(route); } catch { return null; }
  const stops = orderedDriverStops(canonical, direction);
  if (Object.entries(selection).some(([role, stopId]) => !["A", "B", "C"].includes(role) ||
      typeof stopId !== "string" || !stops.some(stop => stop.id === stopId))) return null;
  const index = stops.findIndex(stop => stop.id === event.stopId);
  // A configured list stop remains selectable without optional map geometry;
  // only the map model may decide which finite coordinates become markers.
  if (index < 0) return null;
  if (event.role === "A" && selection.B !== undefined) {
    const destination = stops.findIndex(stop => stop.id === selection.B);
    if (destination < 0 || index >= destination) return null;
  }
  if (event.role === "B" && selection.A !== undefined) {
    const pickup = stops.findIndex(stop => stop.id === selection.A);
    if (pickup < 0 || index <= pickup) return null;
  }
  return { role: event.role as MapStopRole, stopId: stops[index].id, routeId: canonical.id,
    routeUpdatedAt: canonical.updatedAt, direction };
}

export type MapRouteCatalogResult =
  | { status: "ready"; routes: DriverRouteOption[] }
  | { status: "empty"; routes: [] }
  | { status: "stale"; routes: [] }
  | { status: "error"; routes: []; reason: "configuration" | "unauthorized" | "network" | "timeout" | "invalid-response" };

/** Construct per session/route context. isCurrent must fence endpoint/account/
 * route revision changes; dispose on unmount. No import-time network activity. */
export function createMapRouteCatalogLoader(options: {
  endpoint: string; token: string; isCurrent: () => boolean; fetcher?: typeof fetch; deadlineMs?: number;
}) {
  let generation = 0, disposed = false;
  let active: AbortController | null = null;
  return {
    dispose() { disposed = true; generation++; active?.abort(); active = null; },
    async load(): Promise<MapRouteCatalogResult> {
      const requestId = ++generation;
      active?.abort();
      const current = () => !disposed && generation === requestId && options.isCurrent();
      if (!current()) return { status: "stale", routes: [] };
      let endpoint: string;
      try { endpoint = validateApiEndpoint(options.endpoint); if (!options.token.trim()) throw new Error(); }
      catch { return { status: "error", routes: [], reason: "configuration" }; }
      const controller = new AbortController(); active = controller;
      const deadline = Math.min(15_000, Math.max(1, options.deadlineMs ?? 10_000));
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          (async (): Promise<MapRouteCatalogResult> => {
            const response = await (options.fetcher ?? fetch)(endpoint + "/api/orders/routes", {
              method: "GET", signal: controller.signal, cache: "no-store", redirect: "error",
              headers: { Authorization: "Bearer " + options.token, Accept: "application/json" },
            });
            if (!current()) return { status: "stale", routes: [] };
            if (!response.ok) throw new ApiError("Map route catalog unavailable", response.status);
            const text = await response.text();
            if (!current()) return { status: "stale", routes: [] };
            if (text.length > 512 * 1024) throw new Error("Oversized route catalog");
            const body = JSON.parse(text);
            if (!Array.isArray(body?.routes) || body.routes.length > 1000 ||
                body.routes.some((route: { stops?: unknown[] } | null) => !route || !Array.isArray(route.stops) || route.stops.length > 1000)) {
              throw new Error("Invalid route catalog bounds");
            }
            const routes = parseDriverRouteCatalog(body);
            return routes.length ? { status: "ready", routes } : { status: "empty", routes: [] };
          })(),
          new Promise<MapRouteCatalogResult>(resolve => { timer = setTimeout(() => {
            timedOut = true; controller.abort(); resolve({ status: "error", routes: [], reason: "timeout" });
          }, deadline); }),
        ]);
        return current() ? result : { status: "stale", routes: [] };
      } catch (error) {
        if (!current()) return { status: "stale", routes: [] };
        const reason = timedOut ? "timeout" : error instanceof ApiError ?
          (error.status === 401 || error.status === 403 ? "unauthorized" : "network") :
          error instanceof SyntaxError || error instanceof DriverRouteError ||
          error instanceof Error && /route catalog/.test(error.message) ? "invalid-response" : "network";
        return { status: "error", routes: [], reason };
      } finally { clearTimeout(timer); if (active === controller) active = null; }
    },
  };
}
