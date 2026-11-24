"""Save exact argv, elapsed time, stdout, stderr and exit code for a local command."""
import argparse, json, pathlib, subprocess, time
p=argparse.ArgumentParser();p.add_argument('--receipt',required=True);p.add_argument('command',nargs=argparse.REMAINDER);a=p.parse_args()
cmd=a.command[1:] if a.command[:1]==['--'] else a.command
start=time.time();r=subprocess.run(cmd,text=True,capture_output=True)
record={'argv':cmd,'cwd':str(pathlib.Path.cwd()),'exit':r.returncode,'elapsed_seconds':round(time.time()-start,3),'stdout':r.stdout,'stderr':r.stderr}
path=pathlib.Path(a.receipt);path.parent.mkdir(parents=True,exist_ok=True)
if path.exists():raise RuntimeError('receipt already exists')
path.write_text(json.dumps(record,indent=2)+'\n')
print(r.stdout,end='');print(r.stderr,end='');print(json.dumps({'receipt':str(path),'exit':r.returncode,'elapsed_seconds':record['elapsed_seconds']}))
raise SystemExit(r.returncode)
