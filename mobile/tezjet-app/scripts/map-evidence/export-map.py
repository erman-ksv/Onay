#!/usr/bin/env python3
"""Bounded real Expo CLI map-only JS exports; no provider/native execution."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import time

app = Path.cwd().resolve()
manifest = app / 'package.json'
original = manifest.read_bytes()
entry = app / 'scripts/map-evidence/.map-export-entry.tsx'
assert not entry.exists(), 'Refusing to overwrite probe entry'
source = ('import OnayInteractiveMap from "../../components/OnayInteractiveMap";\n'
          'globalThis.__ONAY_MAP_JS_EXPORT_PROOF = OnayInteractiveMap;\n')
sha = lambda data: hashlib.sha256(data).hexdigest()
receipt_path = Path(sys.argv[1]).resolve()
receipt = {'sourceSha': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
           'node': subprocess.check_output(['node', '--version'], text=True).strip(),
           'method': 'Actual Expo CLI export with temporary map-only package main, restored byte-identical',
           'entrySha256': sha(source.encode()), 'manifestOriginalSha256': sha(original),
           'lockSha256': sha((app / 'pnpm-lock.yaml').read_bytes()), 'platforms': [],
           'execution': 'JS/Hermes compilation only; native rendering, provider, GPS NOT EXECUTED',
           'nativeConfig': 'Not changed; no plugin activation/prebuild/permissions/APK'}

def resources():
    state = os.statvfs(app)
    free, inodes = state.f_bavail * state.f_frsize, state.f_favail
    if free < 50 * 1024 * 1024 or inodes < 4000:
        raise RuntimeError(f'RESOURCE_FLOOR freeBytes={free} freeInodes={inodes}')
    return free, inodes

def save():
    receipt_path.parent.mkdir(parents=True, exist_ok=True)
    receipt_path.write_text(json.dumps(receipt, indent=2) + '\n')

try:
    resources()
    config = json.loads(original)
    config['main'] = 'scripts/map-evidence/.map-export-entry.tsx'
    manifest.write_text(json.dumps(config, indent=2) + '\n')
    entry.write_text(source)
    for platform in ['android', 'ios']:
        resources()
        with tempfile.TemporaryDirectory(prefix='onay-r10-js-') as temporary:
            output = Path(temporary) / 'export'
            log = Path(temporary) / 'export.log'
            command = ['node', 'node_modules/expo/bin/cli', 'export', '--platform', platform,
                       '--max-workers', '1', '--source-maps', '--output-dir', str(output)]
            started = time.monotonic()
            with log.open('wb') as stream:
                process = subprocess.Popen(command, stdout=stream, stderr=subprocess.STDOUT,
                    start_new_session=True, env={**os.environ, 'EXPO_OFFLINE': '1',
                    'EXPO_NO_TELEMETRY': '1', 'CI': '1'})
                try:
                    while process.poll() is None:
                        resources()
                        if time.monotonic() - started > 240:
                            raise RuntimeError('MAP_EXPORT_TIMEOUT_240_SECONDS')
                        time.sleep(0.25)
                except BaseException:
                    os.killpg(process.pid, signal.SIGTERM)
                    process.wait(timeout=10)
                    raise
            if process.returncode:
                receipt['failedLogSha256'] = sha(log.read_bytes())
                # Bounded diagnostics from this test only; no credentials supplied.
                print(log.read_text(errors='replace')[-4000:])
                raise RuntimeError(f'EXPO_EXPORT_FAILED:{platform}:{process.returncode}')
            maps = list(output.rglob('*.map'))
            sources = []
            for path in maps:
                sources.extend(json.loads(path.read_text()).get('sources', []))
            normalized = [value.replace('\\', '/') for value in sources]
            for required in ['components/OnayInteractiveMap.tsx', 'components/OnayMapSurface.native.tsx',
                             'lib/onay-map-model.ts']:
                assert any(value.endswith(required) for value in normalized), 'Missing actual map module: ' + required
            sdk = [value for value in normalized if '@maplibre/maplibre-react-native/' in value]
            assert sdk, 'Actual SDK graph missing'
            files = [{'path': str(path.relative_to(output)), 'bytes': path.stat().st_size,
                      'sha256': sha(path.read_bytes())} for path in sorted(output.rglob('*')) if path.is_file()]
            assert any(item['path'].endswith('.hbc') for item in files), 'Actual native JS bytecode export missing'
            receipt['platforms'].append({'platform': platform, 'status': 'PASS',
                'command': ' '.join(command[:-1] + ['<owned temporary output>']), 'exit': 0,
                'sourceCount': len(sources), 'sdkSourceCount': len(sdk), 'files': files,
                'logSha256': sha(log.read_bytes()), 'resourceFloor': 'PASS'})
            save()  # Hash proof exists BEFORE deleting only our new temporary outputs.
            print(platform, 'Expo CLI PASS', len(sources), 'sources', len(sdk), 'actual SDK modules', flush=True)
except BaseException as error:
    receipt['error'] = str(error)
    raise
finally:
    manifest.write_bytes(original)
    entry.unlink(missing_ok=True)
    receipt['manifestRestoredSha256'] = sha(manifest.read_bytes())
    receipt['manifestRestoredByteIdentical'] = manifest.read_bytes() == original
    save()
