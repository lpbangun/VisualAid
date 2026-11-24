"""Package an immutable exported candidate; never execute lifecycle scripts or install.
Writes only --out and TMPDIR; does not modify the source directory.
"""
import argparse, hashlib, json, os, pathlib, subprocess, tarfile, time
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--out',required=True);p.add_argument('--revision',required=True);a=p.parse_args()
s=pathlib.Path(a.source).resolve();out=pathlib.Path(a.out).resolve();out.mkdir(parents=True,exist_ok=False)
cache=pathlib.Path(os.environ['TMPDIR'])/'style-suite-npm-cache';cache.mkdir(exist_ok=True)
cmd=['npm','pack','--offline','--ignore-scripts','--json','--cache',str(cache),'--pack-destination',str(out)]
r=subprocess.run(cmd,cwd=s,text=True,capture_output=True)
receipt={'command':cmd,'cwd':str(s),'exit':r.returncode,'stdout':r.stdout,'stderr':r.stderr}
(out/'pack-command.json').write_text(json.dumps(receipt,indent=2)+'\n')
if r.returncode:raise SystemExit(r.returncode)
pack=out/json.loads(r.stdout)[0]['filename'];dest=out/'unpacked';dest.mkdir()
sha=lambda b:hashlib.sha256(b).hexdigest()
rows=[]
with tarfile.open(pack) as t:
    for m in t.getmembers():
        if not m.isfile():raise ValueError('unexpected nonfile tar member')
        rel=pathlib.PurePosixPath(m.name)
        if rel.parts[0]!='package' or '..' in rel.parts:raise ValueError('unsafe tar path')
        b=t.extractfile(m).read();src=s/pathlib.Path(*rel.parts[1:]);target=dest/pathlib.Path(*rel.parts)
        target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b)
        rows.append({'path':str(rel),'sha256':sha(b),'source_equal':src.read_bytes()==b,'bytes':len(b)})
identity={'source':str(s),'revision_asserted_by_caller':a.revision,'package':pack.name,'package_sha256':sha(pack.read_bytes()),'members':rows,'all_equal':all(x['source_equal'] for x in rows),'count':len(rows)}
(out/'identity.json').write_text(json.dumps(identity,indent=2)+'\n')
print(json.dumps({k:v for k,v in identity.items() if k!='members'}))
if not identity['all_equal']:raise SystemExit(1)
