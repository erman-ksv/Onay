import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as model from '../lib/onay-map-model.ts';
import * as contract from '../lib/onay-interactive-map-contract.ts';
import * as providers from '../lib/onay-map-provider.ts';
import * as presentation from '../lib/onay-interactive-map-presentation.ts';

// Actual production TSX and pure modules, with a deterministic hook/JSX host.
// This is JS component behavior proof, NOT React Native/MapLibre/device rendering.
const source = readFileSync(new URL('../components/OnayInteractiveMap.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
} }).outputText;
const route = { id: 'synthetic-route', name: 'Synthetic API fixture', updatedAt: 'rev-1',
  stops: [{ id: 'a', code: 'A', name: 'A', sequence: 1, position: 1, location: { lat: 41, lng: 69 } },
    { id: 'b', code: 'B', name: 'B', sequence: 2, position: 2, location: { lat: 42, lng: 70 } }],
  pitaks: { aStopCode: 'A', bStopCode: 'B', radiusMeters: 175 } };
function issuedProvider(id = 'one') {
  // Explicit trusted TEST registry; never installed in the production app.
  const value = { id, styleURL: `https://styles.vendor.com/${id}.json`, attributionText: 'Synthetic test attribution',
    attributionURL: 'https://styles.vendor.com/license', approvalReference: 'TEST ONLY',
    resourceOrigins: ['https://styles.vendor.com'], stylePolicy: 'reviewed-cascading-resources' };
  return providers.getValidatedMapProvider(value, [value]);
}
function host(overrides = {}) {
  const slots = []; let cursor = 0, tree, props, lazyFactoriesExecuted = 0;
  const same = (a, b) => a?.length === b?.length && a.every((v, i) => Object.is(v, b[i]));
  const hooks = {
    Component: class { constructor(props) { this.props = props; } }, Suspense: 'Suspense',
    lazy: factory => ({ kind: 'Surface', load: () => { lazyFactoriesExecuted++; return factory(); } }),
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useMemo(factory, deps) { const i = cursor++; if (!slots[i] || !same(slots[i].deps, deps)) slots[i] = { value: factory(), deps }; return slots[i].value; },
    useEffect(effect, deps) { const i = cursor++; if (!slots[i] || !same(slots[i].deps, deps)) {
      slots[i]?.cleanup?.(); slots[i] = { cleanup: effect(), deps }; } },
  };
  const jsx = (type, props) => ({ type, props: props ?? {} });
  const imports = { react: hooks, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { ActivityIndicator: 'ActivityIndicator', Text: 'Text', View: 'View', Pressable: 'Pressable',
      Platform: { OS: 'android' }, Linking: { openURL: async () => {} }, StyleSheet: { create: value => value } },
    '../lib/onay-map-model': model, '../lib/onay-interactive-map-contract': contract,
    '../lib/onay-map-provider': providers, '../lib/onay-interactive-map-presentation': presentation };
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => {
    assert.ok(Object.hasOwn(imports, name), `Unexpected dependency ${name}`); return imports[name];
  } }, { filename: 'actual-OnayInteractiveMap.tsx' });
  const component = module.exports.default;
  props = { contextKey: 'account-one/server-one', route, direction: 'a_to_b', providerConfig: issuedProvider(),
    onSelectStop() {}, onDirectionChange() {}, ...overrides };
  function render(patch = {}) { props = { ...props, ...patch }; cursor = 0; tree = component(props); return tree; }
  function nodes(value) { if (arguments.length === 0) value = tree; if (Array.isArray(value)) return value.flatMap(nodes); if (!value || typeof value !== 'object') return [];
    return [value, ...nodes(value.props?.children)]; }
  render();
  return { render, surface: () => nodes().find(n => n.type?.kind === 'Surface'),
    node: id => nodes().find(n => n.props?.testID === id), nodes,
    async settle() { await new Promise(resolve => setImmediate(resolve)); render(); },
    ready() { this.surface().props.onReady(); render(); },
    unmount() { for (const slot of slots) slot?.cleanup?.(); },
    lazyLoads: () => lazyFactoriesExecuted };
}

test('unissued provider never mounts the SDK surface; GPS-denied and no-provider keep real stop-list selection', async () => {
  let selected;
  const h = host({ providerConfig: { id: 'self-approved-json' }, onSelectStop: event => { selected = event; } });
  assert.equal(h.surface(), undefined); assert.equal(h.lazyLoads(), 0);
  h.node('onay-map-stop-a').props.onPress(); assert.equal(selected.stopId, 'a');
  h.render({ providerConfig: issuedProvider(), requestCurrentPosition: async () => ({ status: 'denied' }) }); h.ready();
  h.node('onay-map-recenter').props.onPress(); await h.settle();
  assert.equal(h.surface().props.userPosition, null); assert.equal(h.surface().props.cameraCommand, null);
  assert.ok(h.nodes().some(n => n.props?.children === presentation.getOnayMapCopy('ru').gpsDenied));
  h.node('onay-map-stop-b').props.onPress(); assert.equal(selected.stopId, 'b');
});

for (const [label, context] of [
  ['route revision', () => ({ route: { ...route, updatedAt: 'rev-2' } })],
  ['provider', () => ({ providerConfig: issuedProvider('two') })],
  ['offline/remount', () => ({ offline: true })],
  ['account/server', () => ({ contextKey: 'account-two/server-two' })],
]) test(`explicit GPS camera and delayed markers cannot replay after ${label} change or returning to old context`, async () => {
  let selected = 0; const provider = issuedProvider();
  const h = host({ providerConfig: provider, onSelectStop: () => selected++,
    requestCurrentPosition: async () => ({ status: 'located', position: { lat: 41.5, lng: 69.5, timestamp: 1700000000000 } }) });
  h.ready(); assert.equal(h.node('onay-map-recenter').props.disabled, false, 'ready surface enables GPS'); const staleMarker = h.surface().props.onStopPress;
  h.node('onay-map-recenter').props.onPress(); await h.settle();
  assert.equal(h.surface().props.cameraCommand.kind, 'center');
  h.render(context()); if (h.surface()) { assert.equal(h.surface().props.cameraCommand, null); assert.equal(h.surface().props.userPosition, null); }
  staleMarker('a'); assert.equal(selected, 0);
  h.render({ route, providerConfig: provider, offline: false, contextKey: 'account-one/server-one' });
  assert.equal(h.surface().props.cameraCommand, null); assert.equal(h.surface().props.userPosition, null);
  staleMarker('a'); assert.equal(selected, 0); assert.equal(h.lazyLoads(), 0);
});

test('late foreground GPS cannot publish after account change or unmount', async () => {
  for (const action of ['context', 'unmount']) {
    let resolve; const h = host({ requestCurrentPosition: () => new Promise(r => { resolve = r; }) }); h.ready();
    h.node('onay-map-recenter').props.onPress();
    if (action === 'context') h.render({ contextKey: 'different-account' }); else h.unmount();
    resolve({ status: 'located', position: { lat: 41.5, lng: 69.5, timestamp: 1700000000000 } }); await h.settle();
    assert.equal(h.surface().props.cameraCommand, null); assert.equal(h.surface().props.userPosition, null);
  }
});

test('saved recenter and camera callbacks cannot request GPS after context change or unmount', async () => {
  for (const action of ['context', 'unmount']) {
    let requests = 0;
    const h = host({ requestCurrentPosition: async () => { requests++; return { status: 'denied' }; } }); h.ready();
    const oldRecenter = h.node('onay-map-recenter').props.onPress;
    const oldZoom = h.nodes().find(n => n.props?.accessibilityLabel === presentation.getOnayMapCopy('ru').zoomIn).props.onPress;
    if (action === 'context') h.render({ contextKey: 'other-account' }); else h.unmount();
    oldRecenter(); oldZoom(); await h.settle();
    assert.equal(requests, 0, `${action}: stale foreground action must not prompt GPS`);
    assert.equal(h.surface().props.cameraCommand, null);
  }
});


test('explicit development provider displays all attribution links in each language/theme and fails honestly offline/error', () => {
  const names = ['NODE_ENV', 'EXPO_PUBLIC_ONAY_MAP_ENVIRONMENT', 'EXPO_PUBLIC_ONAY_MAP_PROVIDER'];
  const previous = names.map(name => process.env[name]);
  try {
    process.env.NODE_ENV = 'development'; process.env.EXPO_PUBLIC_ONAY_MAP_ENVIRONMENT = 'development'; process.env.EXPO_PUBLIC_ONAY_MAP_PROVIDER = 'openfreemap';
    for (const language of ['ru', 'kk', 'uz']) for (const theme of ['light', 'dark']) {
      const h = host({ providerConfig: undefined, language, theme });
      assert.equal(h.surface().props.provider.styleURL, 'https://tiles.openfreemap.org/styles/liberty');
      for (const text of ['OpenFreeMap', '© OpenMapTiles', 'Data from OpenStreetMap']) {
        assert.equal(h.node(`onay-map-attribution-${text}`).props.accessibilityRole, 'link');
      }
      h.render({ offline: true }); assert.equal(h.surface(), undefined);
      assert.ok(h.nodes().some(n => n.props?.children === presentation.getOnayMapCopy(language).offline));
      h.render({ offline: false }); h.surface().props.onError(); h.render();
      assert.equal(h.surface(), undefined);
      assert.ok(h.nodes().some(n => n.props?.children === presentation.getOnayMapCopy(language).error));
    }
    process.env.NODE_ENV = 'production';
    const h = host({ providerConfig: undefined }); assert.equal(h.surface(), undefined);
    assert.equal(h.node('onay-map-attribution-© OpenMapTiles'), undefined);
  } finally { names.forEach((name, i) => { if (previous[i] === undefined) delete process.env[name]; else process.env[name] = previous[i]; }); }
});
