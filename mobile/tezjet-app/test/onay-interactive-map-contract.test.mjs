import test from 'node:test';
import assert from 'node:assert/strict';
import { createMapRouteCatalogLoader, resolveMapRouteReference, validateMapSelectionEvent } from '../lib/onay-interactive-map-contract.ts';

const route = { id: 'configured-route', name: 'API configured route', updatedAt: '2026-11-17T12:00:00Z',
  stops: ['A', 'C', 'B'].map((code, index) => ({ id: 'actual-stop-' + code, code, name: code,
    sequence: index + 1, position: index + 1, location: { lat: 41 + index / 100, lng: 69 } })),
  pitaks: { aStopCode: 'A', bStopCode: 'B', radiusMeters: 175 } };
const event = (patch = {}) => ({ role: 'A', stopId: route.stops[0].id, routeId: route.id,
  routeUpdatedAt: route.updatedAt, direction: 'a_to_b', ...patch });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('deleted or revised configured routes cannot reuse a stale selected route object', () => {
  const reference = { routeId: route.id, routeUpdatedAt: route.updatedAt };
  assert.deepEqual(resolveMapRouteReference(reference, [route]), { status: 'ready', route });
  assert.deepEqual(resolveMapRouteReference(reference, []), { status: 'missing', route: null });
  assert.deepEqual(resolveMapRouteReference(reference, [{ ...route, updatedAt: 'new-version' }]), { status: 'changed', route: null });
  assert.equal(resolveMapRouteReference(reference, [route, route]).status, 'invalid');
});

test('map selection uses current real IDs/version/direction and ordered A/B, never booking fields', () => {
  assert.deepEqual(validateMapSelectionEvent(event(), route, 'a_to_b'), event());
  assert.equal(validateMapSelectionEvent(event({ role: 'B', stopId: route.stops[0].id }), route, 'a_to_b', { A: route.stops[1].id }), null);
  const reverse = event({ stopId: route.stops[2].id, direction: 'b_to_a' });
  assert.deepEqual(validateMapSelectionEvent(reverse, route, 'b_to_a', { B: route.stops[0].id }), reverse);
  const c = event({ role: 'C', stopId: route.stops[1].id });
  assert.deepEqual(validateMapSelectionEvent(c, route, 'a_to_b'), c);
  for (const bad of [event({ routeId: 'other' }), event({ routeUpdatedAt: 'stale' }), event({ direction: 'b_to_a' }),
    event({ stopId: 'foreign-stop' }), event({ role: 'driver' }), event({ latitude: 41 }), event({ seats: 2 }),
    event({ token: 'forbidden' }), event({ via_stop_id: route.stops[1].id }), null]) {
    assert.equal(validateMapSelectionEvent(bad, route, 'a_to_b'), null);
  }
  assert.equal(validateMapSelectionEvent(event(), null, 'a_to_b'), null);
  assert.equal(validateMapSelectionEvent(event(), route, 'a_to_b', { B: 'stale-foreign-id' }), null);
  const withoutGeometry = structuredClone(route); delete withoutGeometry.stops[0].location;
  assert.deepEqual(validateMapSelectionEvent(event(), withoutGeometry, 'a_to_b'), event());
  const nullGeometry = structuredClone(route); nullGeometry.stops[0].location = null;
  assert.deepEqual(validateMapSelectionEvent(event(), nullGeometry, 'a_to_b'), event());
});

test('configured code C is selectable as start or destination in both directions independently of UI focus slot C', () => {
  const id = code => route.stops.find(stop => stop.code === code).id;
  for (const [direction, role, otherRole, otherCode] of [
    ['a_to_b', 'A', 'B', 'B'], // C → B
    ['a_to_b', 'B', 'A', 'A'], // A → C
    ['b_to_a', 'A', 'B', 'A'], // C → A
    ['b_to_a', 'B', 'A', 'B'], // B → C
  ]) {
    const candidate = event({ direction, role, stopId: id('C') });
    assert.deepEqual(validateMapSelectionEvent(candidate, route, direction, { [otherRole]: id(otherCode) }), candidate);
    const stale = { ...candidate, routeUpdatedAt: 'old-version' };
    assert.equal(validateMapSelectionEvent(stale, route, direction), null);
  }
  for (const direction of ['a_to_b', 'b_to_a']) {
    const focus = event({ direction, role: 'C', stopId: id('C') });
    assert.deepEqual(validateMapSelectionEvent(focus, route, direction), focus);
    assert.equal(Object.hasOwn(focus, 'via_stop_id'), false);
  }
});

test('loader performs only the existing authenticated GET and strips private telemetry via actual decoder', async () => {
  const calls = [];
  const loader = createMapRouteCatalogLoader({ endpoint: 'https://onay.example', token: 'local-test-token', isCurrent: () => true,
    fetcher: async (url, init) => { calls.push({ url, init }); return response({ routes: [{ ...route, driverLocation: { lat: 1 },
      stops: route.stops.map(stop => ({ ...stop, token: 'private-field' })) }] }); } });
  assert.equal(calls.length, 0);
  const result = await loader.load();
  assert.deepEqual(result, { status: 'ready', routes: [route] });
  assert.equal(calls.length, 1); assert.equal(calls[0].url, 'https://onay.example/api/orders/routes');
  assert.equal(calls[0].init.method, 'GET'); assert.equal(calls[0].init.body, undefined);
  assert.equal(calls[0].init.redirect, 'error'); assert.equal(calls[0].init.headers.Authorization, 'Bearer local-test-token');
  loader.dispose();
});

test('empty/malformed/missing-configuration/auth/network cases remain distinct', async () => {
  const load = async (fetcher, patch = {}) => createMapRouteCatalogLoader({ endpoint: 'https://onay.example', token: 'test', isCurrent: () => true, fetcher, ...patch }).load();
  assert.deepEqual(await load(async () => response({ routes: [] })), { status: 'empty', routes: [] });
  for (const body of [{}, { routes: [null] }, { routes: [route, route] }, { routes: [{ ...route, updatedAt: '' }] }]) {
    assert.equal((await load(async () => response(body))).reason, 'invalid-response');
  }
  assert.equal((await load(async () => response({}, 401))).reason, 'unauthorized');
  assert.equal((await load(async () => { throw new Error('offline'); })).reason, 'network');
  assert.equal((await load(() => { throw new Error('must never call'); }, { endpoint: '' })).reason, 'configuration');
});

test('route/session change, superseding read and unmount fence late responses', async () => {
  let current = true;
  const delayed = deferred();
  const loader = createMapRouteCatalogLoader({ endpoint: 'https://onay.example', token: 'test', isCurrent: () => current,
    fetcher: () => delayed.promise });
  const reading = loader.load(); current = false; delayed.resolve(response({ routes: [route] }));
  assert.equal((await reading).status, 'stale');
  current = true;
  const first = deferred(); let count = 0;
  const replacement = createMapRouteCatalogLoader({ endpoint: 'https://onay.example', token: 'test', isCurrent: () => true,
    fetcher: () => ++count === 1 ? first.promise : Promise.resolve(response({ routes: [] })) });
  const old = replacement.load(); assert.equal((await replacement.load()).status, 'empty');
  first.resolve(response({ routes: [route] })); assert.equal((await old).status, 'stale');
  replacement.dispose(); assert.equal((await replacement.load()).status, 'stale');
});

test('deadline settles even a transport which ignores AbortSignal; late response cannot escape timeout', async () => {
  const delayed = deferred();
  const loader = createMapRouteCatalogLoader({ endpoint: 'https://onay.example', token: 'test', isCurrent: () => true,
    deadlineMs: 5, fetcher: () => delayed.promise });
  assert.equal((await loader.load()).reason, 'timeout');
  delayed.resolve(response({ routes: [route] })); loader.dispose();
});
