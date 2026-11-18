import test from 'node:test';
import assert from 'node:assert/strict';
import { getValidatedMapProvider, isValidatedMapProvider } from '../lib/onay-map-provider.ts';

// Real public demo URL used ONLY as inert parser input. No request, actual
// owner approval, component mount or production/default provider is implied.
const policy = { id: 'unit-test-policy', styleURL: 'https://demotiles.maplibre.org/style.json',
  attributionText: 'TEST ONLY — no owner provider selected', attributionURL: 'https://maplibre.org/',
  approvalReference: 'UNIT_TEST_ONLY_NOT_OWNER_APPROVAL', resourceOrigins: ['https://demotiles.maplibre.org'],
  stylePolicy: 'reviewed-cascading-resources' };

test('default empty registry blocks even syntactically valid/provider-self-approved JSON', () => {
  assert.equal(getValidatedMapProvider(undefined), null);
  assert.equal(getValidatedMapProvider(null), null);
  assert.equal(getValidatedMapProvider(policy), null);
  assert.equal(isValidatedMapProvider(policy), false);
});

test('only exact separately registered policy creates a frozen runtime-issued provider', () => {
  const approved = getValidatedMapProvider(structuredClone(policy), [policy]);
  assert.ok(approved && isValidatedMapProvider(approved));
  assert.ok(Object.isFrozen(approved) && Object.isFrozen(approved.resourceOrigins));
  assert.equal(isValidatedMapProvider(JSON.parse(JSON.stringify(approved))), false);
  assert.equal(isValidatedMapProvider({ ...approved }), false);
  for (const patch of [{ styleURL: 'https://demotiles.maplibre.org/other.json' }, { approvalReference: 'forged' },
    { attributionText: 'different attribution' }, { resourceOrigins: ['https://maplibre.org'] }]) {
    assert.equal(getValidatedMapProvider({ ...policy, ...patch }, [policy]), null);
  }
});

test('unsafe URLs, credentials, unexpected data and incomplete cascading resource policy fail closed', () => {
  for (const patch of [{ styleURL: 'http://demotiles.maplibre.org/style.json' },
    { styleURL: 'https://token@demotiles.maplibre.org/style.json' },
    { styleURL: 'https://demotiles.maplibre.org/style.json?key=not-a-real-key' },
    { styleURL: 'https://demotiles.maplibre.org/style.json#fragment' },
    { styleURL: 'https://127.0.0.1/style.json' }, { styleURL: 'https://[::1]/style.json' },
    { styleURL: 'https://10.0.0.1/style.json' }, { styleURL: 'https://tiles.local/style.json' },
    { attributionText: '<a>injected</a>' }, { attributionURL: 'javascript:alert(1)' },
    { resourceOrigins: [] }, { resourceOrigins: ['https://demotiles.maplibre.org/path'] },
    { resourceOrigins: ['https://demotiles.maplibre.org', 'https://demotiles.maplibre.org'] },
    { stylePolicy: 'unreviewed' }, { token: 'forbidden' }, { approvalReference: '' }]) {
    const bad = { ...policy, ...patch };
    assert.equal(getValidatedMapProvider(bad, [bad]), null);
  }
});
