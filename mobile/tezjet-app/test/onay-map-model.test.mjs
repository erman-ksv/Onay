import assert from "node:assert/strict";
import test from "node:test";
import { buildOnayMapModel, createOnayMapContextKey, isMapCoordinate, mapStopIdFromPress } from "../lib/onay-map-model.ts";
import { validateMapSelectionEvent } from "../lib/onay-interactive-map-contract.ts";

const route = {
  id: "route-1", name: "API route", updatedAt: "revision-1",
  stops: [
    { id: "start", code: "A", name: "API A", sequence: 1, position: 1, location: { lat: 41, lng: 69 } },
    { id: "middle", code: "C", name: "API C", sequence: 2, position: 2, location: { lat: 42, lng: 70 } },
    { id: "end", code: "B", name: "API B", sequence: 3, position: 3, location: { lat: 43, lng: 71 } },
  ], pitaks: { aStopCode: "A", bStopCode: "B", radiusMeters: 200 },
};

test("model preserves API identity/revision and geographic axes; C is display-only", () => {
  const model = buildOnayMapModel(route, "a_to_b", { A: "start", B: "end", C: "middle" });
  assert.equal(model.status, "ready");
  assert.equal(model.route.id, route.id);
  assert.equal(model.route.updatedAt, route.updatedAt);
  assert.deepEqual(model.points.features.map(feature => feature.geometry.coordinates), [[69, 41], [70, 42], [71, 43]]);
  assert.deepEqual(model.bounds, [69, 41, 71, 43]);
  assert.equal(model.points.features[1].properties.label, "C · API C");
  assert.equal(model.schematic.features.length, 2);
  assert.equal(JSON.stringify(model).includes("fare"), false);
  assert.equal(Object.hasOwn(model, "order"), false);
});

test("reverse order keeps coordinates attached to stop IDs and requires ordered A/B", () => {
  const model = buildOnayMapModel(route, "b_to_a", { A: "end", B: "start" });
  assert.deepEqual(model.stops.map(stop => stop.id), ["end", "middle", "start"]);
  assert.deepEqual(model.schematic.features[0].geometry.coordinates, [[71, 43], [70, 42]]);
  assert.notEqual(model.key, buildOnayMapModel(route, "a_to_b").key);
  assert.equal(buildOnayMapModel(route, "a_to_b", { A: "end", B: "start" }).selectionValid, false);
  assert.deepEqual(buildOnayMapModel(route, "a_to_b", { A: "end", B: "start" }).schematic.features, []);
  assert.deepEqual(route.stops.map(stop => stop.id), ["start", "middle", "end"]);
});

test("missing geometry does not invent zero coordinates or bridge an unknown segment", () => {
  const partial = { ...route, stops: route.stops.map(stop => stop.id === "middle" ? { ...stop, location: undefined } : stop) };
  const model = buildOnayMapModel(partial, "a_to_b");
  assert.equal(model.stops.length, 3);
  assert.equal(model.points.features.length, 2);
  assert.deepEqual(model.schematic.features, []);
  assert.equal(buildOnayMapModel({ ...route, stops: route.stops.map(({ location, ...stop }) => stop) }, "a_to_b").status, "no-geometry");
  assert.equal(buildOnayMapModel(null, "a_to_b").status, "no-route");
});

test("null or absent API geometry creates no marker/bounds while configured manual selections remain usable", () => {
  const withoutPoints = { ...route, stops: route.stops.map((stop, index) => ({ ...stop, location: index === 0 ? null : undefined })) };
  const model = buildOnayMapModel(withoutPoints, "a_to_b", { A: "start", B: "end" });
  assert.equal(model.status, "no-geometry");
  assert.deepEqual(model.points.features, []);
  assert.equal(model.bounds, null);
  assert.deepEqual(model.schematic.features, []);
  assert.equal(model.selectionValid, true);
  assert.deepEqual(model.stops.map(stop => stop.id), ["start", "middle", "end"]);
  const event = { role: "C", stopId: "middle", routeId: route.id, routeUpdatedAt: route.updatedAt, direction: "a_to_b" };
  assert.deepEqual(validateMapSelectionEvent(event, model.route, "a_to_b", model.selection), event);
});

test("invalid route/coordinates/stale selections fail safely without a map guess", () => {
  for (const input of [{}, [], { ...route, stops: [] }, { ...route, stops: Array(1001).fill(route.stops[0]) }]) {
    assert.equal(buildOnayMapModel(input, "a_to_b").status, "invalid-route");
  }
  for (const point of [null, [], { lat: "41", lng: 69 }, { lat: NaN, lng: 1 }, { lat: 91, lng: 1 }, { lat: 1, lng: Infinity }, { lat: 1, lng: 181 }]) assert.equal(isMapCoordinate(point), false);
  assert.equal(isMapCoordinate({ lat: 0, lng: 0 }), true);
  const model = buildOnayMapModel(route, "a_to_b", { A: "removed", C: "foreign" });
  assert.equal(model.selectionValid, false);
  assert.deepEqual(model.selection, {});
  assert.equal(model.schematic.features.length, 0);
  assert.notEqual(model.key, buildOnayMapModel({ ...route, updatedAt: "revision-2" }, "a_to_b").key);
});

test("selected schematic contains only the selected configured segment and marker presses require one known ID", () => {
  const model = buildOnayMapModel(route, "a_to_b", { A: "middle", B: "end" });
  assert.deepEqual(model.schematic.features.map(feature => feature.geometry.coordinates), [[[70, 42], [71, 43]]]);
  assert.equal(mapStopIdFromPress([{ properties: { stopId: "middle" } }], model), "middle");
  for (const input of [null, [], [{}], [{ properties: { stopId: "foreign" } }], [{ properties: { stopId: 1 } }], [{ properties: { stopId: "middle" } }, { properties: { stopId: "end" } }]]) assert.equal(mapStopIdFromPress(input, model), null);
});

test("returning to an earlier route/provider/session context never revives its location or camera state", () => {
  const keyFor = createOnayMapContextKey();
  const first = keyFor("session-1/route-1/provider-1/online");
  assert.equal(keyFor("session-1/route-1/provider-1/online"), first, "ordinary render preserves pan state");
  for (const next of ["session-1/route-2/provider-1/online", "session-1/route-1/provider-2/online", "session-1/route-1/provider-1/offline", "session-2/route-1/provider-1/online"]) {
    assert.notEqual(keyFor(next), first);
    assert.notEqual(keyFor("session-1/route-1/provider-1/online"), first, "old async/state key remains invalid even on returning to identical context");
  }
});
