import json,subprocess
from pathlib import Path
def run(*a):return subprocess.check_output(a,text=True).strip()
def push_tag(name,sha):
 ref='refs/tags/'+name
 got=run('git','ls-remote','--tags','origin',ref)
 if not got:
  run('git','fetch','--no-tags','--depth=1','origin',sha)
  run('git','tag',name,sha)
  subprocess.run(['git','push','origin',ref+':'+ref],check=True)
 assert run('git','ls-remote','--tags','origin',ref).split()[0]==sha
 print('PASS tag',name,flush=True)
snapshot='b7066694b8de6f154d1c293c72886dd3d1038b6e'
push_tag('archive/post-main-20261214',snapshot)
push_tag('backup/main-135bae9','135bae9510102b3fb11bddde26c3af13eb311d23')
for tag,sha in [('archive/pre-two-branch-20261214','1d612a7abe6ecf5b2767763c1b05ec986fefdfde'),('backup/main-v0.7.1-before-restructure','99bf3526553cf5a519e9444c8dc9841eb91a2028'),('v1.2.1','3a83ecd2089e543a944343ca372f8366a4ee8876')]:
 assert run('git','ls-remote','--tags','origin','refs/tags/'+tag).split()[0]==sha
run('git','fetch','--no-tags','--depth=1','origin',snapshot)
m=json.loads(run('git','show',snapshot+':BRANCHES_AFTER_MAIN.json'))
original={x['branch']:x['sha'] for x in m['branches']}
parents={line.split()[1] for line in run('git','cat-file','-p',snapshot).splitlines() if line.startswith('parent ')}
assert set(original.values())<=parents
pr=json.loads(run('gh','api','repos/nishiosxn/journy/pulls?state=open&per_page=100'))
protected={'main','work','consolidation/work','archive/pre-two-branch-20261214','work/v1.1-convex-connect','infra/journy-production','infra/render-beta-rc3.4','release/v1.0-rc3.4'}
for p in pr:protected.update((p['head']['ref'],p['base']['ref']))
for status in ['in_progress','queued']:
 active=json.loads(run('gh','api','repos/nishiosxn/journy/actions/runs?status='+status+'&per_page=100'))
 protected.update(r['head_branch'] for r in active['workflow_runs'])
actual={line.split()[1][11:]:line.split()[0] for line in run('git','ls-remote','--heads','origin').splitlines()}
delrows=json.loads(Path('PRUNE_AFTER_MAIN.json').read_text())
leases=[];deletes=[]
for x in delrows:
 b,s=x['branch'],x['sha']
 assert b not in protected and original[b]==s and actual.get(b)==s
 leases.append('--force-with-lease=refs/heads/'+b+':'+s)
 deletes.append(':refs/heads/'+b)
subprocess.run(['git','push','--atomic',*leases,'origin',*deletes],check=True)
after={line.split()[1][11:]:line.split()[0] for line in run('git','ls-remote','--heads','origin').splitlines()}
assert all(x['branch'] not in after for x in delrows)
assert all(after.get(b)==actual[b] for b in actual if b not in {x['branch'] for x in delrows})
print('PASS archived exact refs removed',len(delrows),'remaining',len(after),flush=True)
