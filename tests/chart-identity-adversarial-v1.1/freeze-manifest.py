#!/usr/bin/env python3
"""Freeze a new explicit transfer allowlist once; refuse to overwrite prior manifests."""
import hashlib
import json
import pathlib
import zipfile
R=pathlib.Path(__file__).resolve().parent
old=json.loads((R/'preserved-v1/manifest.json').read_text())
paths=[
 'run.mjs','cases.mjs','measure.mjs','author-observation.mjs','font-canvas.mjs',
 'README.md','REPORT.md','CONTRACT.md','ASSERTION-MATRIX.md','REVIEW.md',
 'COMMANDS.sh','build-evidence.py','freeze-manifest.py','verify-manifest.py',
 'run.mjs.diff','measure.mjs.diff','cases.mjs.diff','case-assertion-matrix.json',
 'source-verification.json','package-source.json','pack.json','baseline-summary.json',
 'receipt-baseline/all/result.json','receipt-baseline/control/result.json',
 'receipt-baseline/font-canvas/result.json','receipt-all.log','receipt-control.log',
 'receipt-font-canvas.log','v1-parent-all/result.json','v1-parent-all.log',
]+['preserved-v1/'+e['path'] for e in old['files']]+['preserved-v1/manifest.json','preserved-v1/SHA256SUMS']
assert len(paths)==len(set(paths))
files=[]
for rel in paths:
 p=R/rel
 assert p.is_file() and not p.is_symlink()
 data=p.read_bytes()
 files.append({'path':rel,'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)})
manifest={'schemaVersion':1,'suiteVersion':'1.1','algorithm':'SHA-256','sourceCommit':'9bc01e5b09bf85db029ccaf75e77e2aca5e6e101','predecessorManifestSha256':'0fc88701e7b82bb467c0fedcfe34cf27030b0fd1bbf667f1c97e72be2e9b4bb0','manifestScope':'Explicit standalone source/docs/identity/evidence transfer kit, including preserved original v1. Excludes this manifest/SHA256SUMS/ZIP, unpacked source/package/tar/cache/temporary/intermediate runs. Package inputs retained separately and hashed in package-source.json.','files':files}
with (R/'manifest.json').open('x') as f:json.dump(manifest,f,indent=2);f.write('\n')
manifest_hash=hashlib.sha256((R/'manifest.json').read_bytes()).hexdigest()
with (R/'SHA256SUMS').open('x') as f:
 for row in files:f.write(row['sha256']+'  '+row['path']+'\n')
 f.write(manifest_hash+'  manifest.json\n')
zip_path=R/'chart-adversarial-suite-v1.1.zip'
with zipfile.ZipFile(zip_path,'x',compression=zipfile.ZIP_DEFLATED) as z:
 for rel in paths+['manifest.json','SHA256SUMS']:z.write(R/rel,rel)
with zipfile.ZipFile(zip_path) as z:
 assert z.namelist()==paths+['manifest.json','SHA256SUMS']
 for rel in z.namelist():assert z.read(rel)==(R/rel).read_bytes()
print(json.dumps({'manifestSha256':manifest_hash,'listedFiles':len(files),'zipSha256':hashlib.sha256(zip_path.read_bytes()).hexdigest(),'zipBytes':zip_path.stat().st_size,'zipVerifiedAgainstAllowlist':True}))
