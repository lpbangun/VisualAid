#!/usr/bin/env python3
"""Task-owned receipt reduction. Reads only pinned local source/package/evidence/fonts.
Writes only beside this script; no model-facing DOM/text/raster or product writes.
"""
import difflib
import hashlib
import json
import pathlib
import subprocess

R = pathlib.Path(__file__).resolve().parent
SHA = '9bc01e5b09bf85db029ccaf75e77e2aca5e6e101'
REPO = '/home/logani/projects/visualaid-worktrees/explainer-framework'
OLD = pathlib.Path('/home/logani/oprun-evidence/visual-aid-runtime-research/library-goal/chart-adversarial-suite')

def h(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def emit(name, value):
    (R / name).write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n')

old_manifest = json.loads((OLD / 'manifest.json').read_text())
assert h(OLD / 'manifest.json') == '0fc88701e7b82bb467c0fedcfe34cf27030b0fd1bbf667f1c97e72be2e9b4bb0'
for entry in old_manifest['files']:
    rel = entry['path']
    assert h(OLD / rel) == entry['sha256']
    assert (R / 'preserved-v1' / rel).read_bytes() == (OLD / rel).read_bytes()
    assert subprocess.check_output(['git','-C',REPO,'show',SHA+':tests/chart-identity-adversarial-v1/'+rel]) == (OLD / rel).read_bytes()
assert (R / 'cases.mjs').read_bytes() == (OLD / 'cases.mjs').read_bytes()
emit('source-verification.json', {'sourceCommit':SHA,'originalManifestSha256':h(OLD / 'manifest.json'),'originalAllowlistFilesVerifiedAgainstGitAndExternalAndPreservedCopy':len(old_manifest['files']),'originalManifestAndSHA256SUMSUnchanged':all((R/'preserved-v1'/p).read_bytes()==(OLD/p).read_bytes() for p in ['manifest.json','SHA256SUMS']),'casesUnchanged':True,'sourceArchiveSha256':h(R/'parent-9bc01e5.tar')})

members=[]
for p in sorted((R/'parent-package/package').rglob('*')):
    if not p.is_file():
        continue
    rel=p.relative_to(R/'parent-package/package').as_posix()
    assert p.read_bytes()==(R/'parent-source'/rel).read_bytes(), rel
    git_bytes=subprocess.check_output(['git','-C',REPO,'show',SHA+':'+rel])
    assert p.read_bytes()==git_bytes,rel
    members.append({'path':rel,'sha256':h(p),'bytes':p.stat().st_size,'matchesExactGitBlob':True})
fonts=[]
for family in ['system-ui','Unifont']:
    path=pathlib.Path(subprocess.check_output(['fc-match','-f','%{file}',family],text=True))
    fonts.append({'requested':family,'fontconfigPath':str(path),'sha256':h(path)})
emit('package-source.json', {'sourceCommit':SHA,'packageArchive':'visualaid-core-1.3.0.tgz','packageArchiveSha256':h(R/'visualaid-core-1.3.0.tgz'),'packCommand':'npm pack --offline --ignore-scripts --cache '+str(R/'npm-cache')+' --pack-destination '+str(R)+' --json','files':members,'fonts':fonts,'chromiumBinarySha256':h(pathlib.Path('/home/logani/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell')),'playwrightEntrySha256':h(pathlib.Path('/home/logani/projects/Absolute Learning/node_modules/playwright/index.mjs'))})
old=json.loads((R/'v1-parent-all/result.json').read_text())
all_result=json.loads((R/'receipt-baseline/all/result.json').read_text())
control=json.loads((R/'receipt-baseline/control/result.json').read_text())
extra=json.loads((R/'receipt-baseline/font-canvas/result.json').read_text())
assert [c['id'] for c in old['cases']]==[c['id'] for c in all_result['cases']]
assert all_result['counts']['cases']==28 and control['counts']['cases']==11
assert all_result['counts']['failedCases']==8 and control['counts']['passedCases']==11
assert extra['counts']['cases']==13 and extra['counts']['passedCases']==2
for receipt in [old,all_result,control,extra]:
    assert receipt['fatalCount']==0 and receipt['counts']['compatibilityFailures']==0
    for case in receipt['cases']:
        assert not any(k in case['failedChecks'] for k in ['noPageErrors','noForbiddenRequests','supplementalJourneyCompleted','browserJourneyCompleted'])
for case in extra['cases']:
    if case['id'].startswith('privacy-'):
        assert not case['failedChecks']
rows=[]
for a,b in zip(old['cases'],all_result['cases']):
    rows.append({'id':a['id'],'group':a['group'],'v1Passed':not bool(a['failedChecks']),'v1FailedChecks':a['failedChecks'],'v1_1Passed':not bool(b['failedChecks']),'v1_1FailedChecks':b['failedChecks']})
emit('case-assertion-matrix.json',rows)
emit('baseline-summary.json',{'sourceCommit':SHA,'v1Parent':{'counts':old['counts'],'exitCode':old['exitCode']},'v1_1All':{'counts':all_result['counts'],'exitCode':all_result['exitCode']},'v1_1Control':{'counts':control['counts'],'exitCode':control['exitCode']},'v1_1Supplemental':{'counts':extra['counts'],'exitCode':extra['exitCode']},'environment':all_result['environment'],'assets':all_result['packageIdentity']['assets'],'allFinalRerunAggregateBytesIdentical':all((R/'verified-baseline'/group/'result.json').read_bytes()==(R/'receipt-baseline'/group/'result.json').read_bytes() for group in ['all','control','font-canvas']),'noPageErrorsOrForbiddenRequestsOrJourneyExceptions':True})
for name in ['run.mjs','measure.mjs','cases.mjs']:
    diff=''.join(difflib.unified_diff((R/'preserved-v1'/name).read_text().splitlines(True),(R/name).read_text().splitlines(True),fromfile='v1/'+name,tofile='v1.1/'+name))
    (R/(name+'.diff')).write_text(diff)
print(json.dumps({'originalFilesVerified':len(old_manifest['files']),'packageMembersMatchedExactGit':len(members),'caseRows':len(rows),'finalAll':all_result['counts'],'controls':control['counts'],'supplemental':extra['counts'],'packageSha256':h(R/'visualaid-core-1.3.0.tgz')}))
