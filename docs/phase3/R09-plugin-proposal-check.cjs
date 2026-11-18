'use strict';

// Invoke only the installed SDK's pure transformation helpers on string/object
// fixtures. Do not activate Expo mods, run prebuild, or write native files.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const app = path.resolve(process.argv[2] || 'mobile/tezjet-app');
const req = createRequire(path.join(app, 'package.json'));
const sdk = path.dirname(req.resolve('@maplibre/maplibre-react-native/package.json'));
const sdkReq = createRequire(path.join(sdk, 'package.json'));
const android = sdkReq('./lib/commonjs/plugin/android.js');
const ios = sdkReq('./lib/commonjs/plugin/ios.js');
const proposal = JSON.parse(fs.readFileSync(path.join(__dirname, 'R09-proposed-plugin.json'), 'utf8'));
assert.equal(proposal.status, 'INERT_PROPOSAL_NOT_ACTIVATED');
assert.equal(proposal.nativeActivation, 'BLOCKED_PENDING_OWNER_PERMISSION_LIST');
const props = proposal.plugin[1];
const properties = android.getGradleProperties(props);
assert.equal(properties.find(p => p.key === 'org.maplibre.reactnative.nativeVersion').value, '13.6.1');
assert.equal(properties.find(p => p.key === 'org.maplibre.reactnative.locationEngine').value, 'default');
const old = [
  { type: 'property', key: 'android.useAndroidX', value: 'true' },
  { type: 'property', key: 'org.maplibre.reactnative.nativeVersion', value: 'fixture-old' },
];
const merged = android.mergeGradleProperties(old, properties);
assert.equal(merged.filter(p => p.key === 'org.maplibre.reactnative.nativeVersion').length, 1);
assert.deepEqual(android.mergeGradleProperties(merged, properties), merged);
assert.equal(merged.find(p => p.key === 'android.useAndroidX').value, 'true');
const fixture = "platform :ios, '15.1'\ntarget 'fixture' do\n  post_install do |installer|\n  end\nend\n";
const variables = ios.applyPodfileGlobalVariables(fixture, props);
assert.ok(variables.includes('$MLRN_NATIVE_VERSION = "6.31.0"'));
assert.equal(ios.applyPodfileGlobalVariables(variables, props), variables);
const hook = ios.applyPodfilePostInstall(variables);
assert.ok(hook.includes('$MLRN.post_install(installer)'));
assert.equal(ios.applyPodfilePostInstall(hook), hook);
const config = JSON.parse(fs.readFileSync(path.join(app, 'app.json'), 'utf8')).expo;
assert.ok(!config.plugins.some(p => (Array.isArray(p) ? p[0] : p) === proposal.plugin[0]));
assert.deepEqual(config.android.permissions, ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']);
console.log('PASS actual SDK pure plugin helpers: pins, idempotence, unrelated properties preserved; active config unchanged');
