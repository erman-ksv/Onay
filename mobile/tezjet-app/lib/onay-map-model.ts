import { isDriverDirection, orderedDriverStops, parseDriverRoute, type DriverDirection, type DriverRouteOption } from "./driver-routes.ts";
import type { MapSelection, MapStopRole } from "./onay-interactive-map-contract.ts";

export type MapCoordinate = { lat: number; lng: number };
export type MapPointFeature = {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: { stopId: string; name: string; label: string; selected: boolean };
};
export type OnayMapModel = {
  status: "no-route" | "invalid-route" | "no-geometry" | "ready";
  route: DriverRouteOption | null;
  key: string;
  direction: DriverDirection;
  stops: DriverRouteOption["stops"];
  selection: MapSelection;
  selectionValid: boolean;
  points: { type: "FeatureCollection"; features: MapPointFeature[] };
  /** Straight segments between consecutive configured points, never a road route. */
  schematic: { type: "FeatureCollection"; features: {
    type: "Feature"; geometry: { type: "LineString"; coordinates: [number, number][] }; properties: Record<string, never>;
  }[] };
  bounds: [number, number, number, number] | null;
};
const roles: readonly MapStopRole[] = ["A", "B", "C"];

/** A -> B -> A is a new view context, never a revival of A's GPS or commands. */
export function createOnayMapContextKey() {
  let previous: string | undefined;
  let generation = 0;
  return (source: string): string => {
    if (source !== previous) { previous = source; generation++; }
    return JSON.stringify([generation, source]);
  };
}

export function isMapCoordinate(value: unknown): value is MapCoordinate {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const point = value as Record<string, unknown>;
  return typeof point.lat === "number" && Number.isFinite(point.lat) && Math.abs(point.lat) <= 90 &&
    typeof point.lng === "number" && Number.isFinite(point.lng) && Math.abs(point.lng) <= 180;
}

/** Missing points stay missing. Nothing is snapped, geocoded or interpolated. */
export function buildOnayMapModel(input: unknown, direction: DriverDirection, selected: MapSelection = {}): OnayMapModel {
  const empty: OnayMapModel = {
    status: input == null ? "no-route" : "invalid-route", route: null, key: "", direction,
    stops: [], selection: {}, selectionValid: false, points: { type: "FeatureCollection", features: [] },
    schematic: { type: "FeatureCollection", features: [] }, bounds: null,
  };
  if (!isDriverDirection(direction) || !input || typeof input !== "object" ||
      !Array.isArray((input as { stops?: unknown }).stops) || (input as { stops: unknown[] }).stops.length > 1000) return empty;
  let route: DriverRouteOption;
  try { route = parseDriverRoute(input); } catch { return empty; }
  const stops = orderedDriverStops(route, direction);
  const selection: MapSelection = {};
  let selectionValid = !!selected && typeof selected === "object" && !Array.isArray(selected);
  for (const role of roles) {
    const id = selected?.[role];
    if (id === undefined) continue;
    if (typeof id !== "string" || !stops.some(stop => stop.id === id)) { selectionValid = false; continue; }
    selection[role] = id;
  }
  if (selection.A && selection.B && stops.findIndex(stop => stop.id === selection.A) >= stops.findIndex(stop => stop.id === selection.B)) selectionValid = false;
  // C is a display selection only. It does not add a booking waypoint/POST field.
  const features: MapPointFeature[] = stops.flatMap(stop => !isMapCoordinate(stop.location) ? [] : [{
    type: "Feature" as const, id: stop.id,
    geometry: { type: "Point" as const, coordinates: [stop.location.lng, stop.location.lat] as [number, number] },
    properties: {
      stopId: stop.id, name: stop.name,
      label: `${roles.filter(role => selection[role] === stop.id).join("/") || stop.sequence} · ${stop.name}`,
      selected: roles.some(role => selection[role] === stop.id),
    },
  }]);
  let segmentStops = stops;
  if (selection.A && selection.B && selectionValid) segmentStops = stops.slice(
    stops.findIndex(stop => stop.id === selection.A), stops.findIndex(stop => stop.id === selection.B) + 1);
  const schematic: OnayMapModel["schematic"] = { type: "FeatureCollection", features: [] };
  if (selectionValid) {
    for (let index = 1; index < segmentStops.length; index++) {
      const from = segmentStops[index - 1]!.location, to = segmentStops[index]!.location;
      if (!isMapCoordinate(from) || !isMapCoordinate(to)) continue;
      schematic.features.push({ type: "Feature", properties: {}, geometry: {
        type: "LineString", coordinates: [[from.lng, from.lat], [to.lng, to.lat]],
      } });
    }
  }
  const bounds: OnayMapModel["bounds"] = features.length ? [
    Math.min(...features.map(point => point.geometry.coordinates[0])),
    Math.min(...features.map(point => point.geometry.coordinates[1])),
    Math.max(...features.map(point => point.geometry.coordinates[0])),
    Math.max(...features.map(point => point.geometry.coordinates[1])),
  ] : null;
  return {
    status: features.length ? "ready" : "no-geometry", route, stops, selection, selectionValid,
    key: JSON.stringify([route.id, route.updatedAt, direction]), direction,
    points: { type: "FeatureCollection", features }, schematic, bounds,
  };
}

/** SDK events are untrusted; only a current configured marker ID can leave the surface. */
export function mapStopIdFromPress(features: unknown, model: OnayMapModel): string | null {
  if (!Array.isArray(features) || features.length !== 1) return null;
  const feature = features[0];
  if (!feature || typeof feature !== "object" || Array.isArray(feature)) return null;
  const id = (feature as { properties?: { stopId?: unknown } }).properties?.stopId;
  return typeof id === "string" && model.points.features.some(point => point.properties.stopId === id) ? id : null;
}
