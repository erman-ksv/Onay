'use strict';

// Exercise the application-level bare helper required by Babel's emitted async
// code. Resolving it only through RN's private node_modules is insufficient.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const app = path.resolve(process.argv[2] || 'mobile/tezjet-app');
const req = createRequire(path.join(app, 'package.json'));

(async () => {
  const helperPath = req.resolve('@babel/runtime/helpers/asyncToGenerator');
  const runtimePath = req.resolve('@babel/runtime/package.json');
  const runtime = req('@babel/runtime/package.json');
  const manifest = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'));
  assert.equal(manifest.dependencies['@babel/runtime'], '7.29.14');
  assert.equal(runtime.version, '7.29.14');
  const helper = req('@babel/runtime/helpers/asyncToGenerator');
  assert.equal(typeof helper, 'function');
  const success = helper(function* () {
    const value = yield Promise.resolve(41);
    return value + 1;
  });
  assert.equal(await success(), 42);
  const recover = helper(function* () {
    try { yield Promise.reject(new Error('fixture rejection')); }
    catch (error) { return error.message; }
  });
  assert.equal(await recover(), 'fixture rejection');
  const reject = helper(function* () { throw new Error('fixture propagated'); });
  await assert.rejects(reject(), /fixture propagated/);
  console.log(JSON.stringify({
    status: 'PASS', runtime: process.version, version: runtime.version,
    helperPath: path.relative(app, helperPath), runtimePath: path.relative(app, runtimePath),
    behavior: ['async yield/result', 'caught rejection', 'propagated rejection'],
    scope: 'actual app-level bare helper resolution; no aliases or resolver overrides',
  }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
