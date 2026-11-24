"""Read-only verification of a suite evidence manifest. No source execution."""
import argparse,hashlib,json,pathlib
p=argparse.ArgumentParser();p.add_argument('--manifest',default='MANIFEST.json');a=p.parse_args()
f=pathlib.Path(a.manifest).resolve();root=f.parent;data=json.loads(f.read_text());failed=[]
for row in data['files']:
    path=root/row['path']
    if '..' in pathlib.PurePosixPath(row['path']).parts or not path.is_relative_to(root):raise ValueError('unsafe manifest path')
    if not path.is_file() or path.is_symlink():failed.append(row['path']);continue
    b=path.read_bytes()
    if len(b)!=row['bytes'] or hashlib.sha256(b).hexdigest()!=row['sha256']:failed.append(row['path'])
print(json.dumps({'files':len(data['files']),'failures':len(failed),'pass':not failed}))
raise SystemExit(bool(failed))
