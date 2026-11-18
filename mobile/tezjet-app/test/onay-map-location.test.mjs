import test from 'node:test';
import assert from 'node:assert/strict';
import { createMapLocationRequest } from '../lib/onay-map-location.ts';

const fix = { coords: { latitude: 41.31, longitude: 69.28 }, timestamp: 1000, mocked: false };
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

test('foreground helper does nothing on construction; explicit center call is single-flight and returns only local camera coordinates', async () => {
  let permissionCalls = 0, positionCalls = 0;
  const delayed = deferred();
  const helper = createMapLocationRequest({ requestForegroundPermissionsAsync: async () => { permissionCalls++; return { granted: true }; },
    getCurrentPositionAsync: () => { positionCalls++; return delayed.promise; } }, { isCurrent: () => true });
  assert.equal(permissionCalls, 0); assert.equal(positionCalls, 0);
  const first = helper.request(), second = helper.request(); assert.equal(first, second);
  await Promise.resolve(); delayed.resolve(fix);
  assert.deepEqual(await first, { status: 'located', position: { lat: 41.31, lng: 69.28, timestamp: 1000 } });
  assert.equal(permissionCalls, 1); assert.equal(positionCalls, 1); helper.dispose();
});

test('denied permission never calls GPS; errors and invalid/mock coordinates stay unavailable', async () => {
  const denied = createMapLocationRequest({ requestForegroundPermissionsAsync: async () => ({ granted: false }),
    getCurrentPositionAsync: () => { throw new Error('must not call'); } }, { isCurrent: () => true });
  assert.equal((await denied.request()).status, 'denied');
  for (const observed of [{ ...fix, mocked: true }, { ...fix, timestamp: 0 }, { ...fix, coords: { latitude: NaN, longitude: 69 } },
    { ...fix, coords: { latitude: 41, longitude: 181 } }]) {
    const helper = createMapLocationRequest({ requestForegroundPermissionsAsync: async () => ({ granted: true }),
      getCurrentPositionAsync: async () => observed }, { isCurrent: () => true });
    assert.equal((await helper.request()).status, 'unavailable');
  }
  const error = createMapLocationRequest({ requestForegroundPermissionsAsync: async () => { throw new Error('device'); },
    getCurrentPositionAsync: async () => fix }, { isCurrent: () => true });
  assert.equal((await error.request()).status, 'error');
});

test('total permission+GPS deadline, route/session change and unmount suppress late coordinates', async () => {
  const delayed = deferred(); let gps = 0;
  const permissionTimeout = createMapLocationRequest({ requestForegroundPermissionsAsync: () => delayed.promise,
    getCurrentPositionAsync: async () => { gps++; return fix; } }, { isCurrent: () => true, deadlineMs: 5 });
  assert.equal((await permissionTimeout.request()).status, 'timeout'); delayed.resolve({ granted: true });
  await Promise.resolve(); assert.equal(gps, 0);
  const pendingFix = deferred(); let current = true;
  const stale = createMapLocationRequest({ requestForegroundPermissionsAsync: async () => ({ granted: true }),
    getCurrentPositionAsync: () => pendingFix.promise }, { isCurrent: () => current });
  const waiting = stale.request(); await Promise.resolve(); current = false; pendingFix.resolve(fix);
  assert.equal((await waiting).status, 'stale');
  current = true;
  const unmount = createMapLocationRequest({ requestForegroundPermissionsAsync: () => new Promise(() => {}),
    getCurrentPositionAsync: async () => fix }, { isCurrent: () => true });
  const cancelled = unmount.request(); unmount.dispose(); assert.equal((await cancelled).status, 'stale');
  assert.equal((await unmount.request()).status, 'stale');
});
