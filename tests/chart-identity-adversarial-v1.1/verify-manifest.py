#!/usr/bin/env python3
"""Verify the explicit frozen allowlist; never traverse directories or read a package."""
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent
manifest = json.loads((root / 'manifest.json').read_text())
failures = 0
for entry in manifest['files']:
    rel = pathlib.PurePosixPath(entry['path'])
    if rel.is_absolute() or '..' in rel.parts:
        failures += 1
        continue
    path = (root / str(rel)).resolve()
    if not path.is_relative_to(root):
        failures += 1
        continue
    try:
        content = path.read_bytes()
        if len(content) != entry['bytes'] or hashlib.sha256(content).hexdigest() != entry['sha256']:
            failures += 1
    except OSError:
        failures += 1
print(json.dumps({'listedFiles': len(manifest['files']), 'failures': failures, 'verified': failures == 0}))
sys.exit(1 if failures else 0)
