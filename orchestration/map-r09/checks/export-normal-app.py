#!/usr/bin/env python3
"""Guarded real Expo CLI normal-entry JS exports; no source/config mutation."""
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time

app = Path.cwd().resolve()
manifest = app / 'package.json'
original = manifest.read_bytes()
assert json.loads(original)['main'] == 'expo-router/entry'
receipt_path = Path(sys.argv[1]).resolve()
sha = lambda b: hashlib.sha256(b).hexdigest()
receipt = {'sourceSha': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
    'node': subprocess.check_output(['node', '--version'], text=True).strip(),
    'method': 'Actual Expo CLI normal expo-router/entry, unchanged package main, no source maps',
    'manifestOriginalSha256': sha(original), 'lockSha256': sha((app / 'pnpm-lock.yaml').read_bytes()),
    'runtimeExecution': 'NOTRUN native/device/provider/GPS; JS/Hermes compilation only', 'platforms': []}

def resources():
    s = os.statvfs(app)
    if s.f_bavail * s.f_frsize < 50 * 1024 * 1024 or s.f_favail < 4000:
        raise RuntimeError('NORMAL_EXPORT_RESOURCE_FLOOR_50MiB_4000inodes')

def save():
    receipt_path.parent.mkdir(parents=True, exist_ok=True)
    receipt_path.write_text(json.dumps(receipt, indent=2) + '\n')

try:
    for platform in ['android', 'ios']:
        resources()
        with tempfile.TemporaryDirectory(prefix='onay-r10-normal-js-') as temporary:
            output = Path(temporary) / 'export'
            log = Path(temporary) / 'export.log'
            command = ['node', 'node_modules/expo/bin/cli', 'export', '--platform', platform,
                       '--max-workers', '1', '--output-dir', str(output)]
            with log.open('wb') as stream:
                process = subprocess.Popen(command, stdout=stream, stderr=subprocess.STDOUT,
                    start_new_session=True, env={**os.environ, 'CI': '1', 'EXPO_OFFLINE': '1',
                    'EXPO_NO_TELEMETRY': '1', 'ONAY_DEMO_PREVIEW': 'false', 'EXPO_PUBLIC_API_URL': ''})
                started = time.monotonic()
                try:
                    while process.poll() is None:
                        resources()
                        if time.monotonic() - started > 240:
                            raise RuntimeError('NORMAL_EXPORT_TIMEOUT_240_SECONDS')
                        time.sleep(0.25)
                except BaseException:
                    os.killpg(process.pid, signal.SIGTERM)
                    try:
                        process.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        os.killpg(process.pid, signal.SIGKILL)
                        process.wait()
                    raise
            if process.returncode:
                receipt['failedLogSha256'] = sha(log.read_bytes())
                print(log.read_text(errors='replace')[-4000:])
                raise RuntimeError(f'NORMAL_EXPO_EXPORT_FAILED:{platform}:{process.returncode}')
            files = [{'path': str(p.relative_to(output)), 'bytes': p.stat().st_size,
                      'sha256': sha(p.read_bytes())} for p in sorted(output.rglob('*')) if p.is_file()]
            assert any(p['path'].endswith('.hbc') for p in files)
            receipt['platforms'].append({'platform': platform, 'status': 'PASS', 'exit': 0,
                'command': ' '.join(command[:-1] + ['<owned temporary output>']),
                'previewMode': 'ONAY_DEMO_PREVIEW=false ordinary app entry; no live server/device execution',
                'files': files, 'logSha256': sha(log.read_bytes()), 'resourceFloor': 'PASS'})
            save()  # Persist proof BEFORE removing only our new temporary outputs.
            print(platform, 'normal app Expo CLI PASS', sum(p['bytes'] for p in files), 'output bytes', flush=True)
except BaseException as error:
    receipt['error'] = str(error)
    raise
finally:
    receipt['manifestUnchangedByteIdentical'] = manifest.read_bytes() == original
    assert receipt['manifestUnchangedByteIdentical']
    save()
