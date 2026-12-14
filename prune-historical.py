import json,subprocess
from pathlib import Path
def run(*a):return subprocess.check_output(a,text=True).strip()
m=json.loads(Path('prune-historical.json').read_text())
assert m['archive']=='1d612a7abe6ecf5b2767763c1b05ec986fefdfde'
assert run('git','ls-remote','--tags','origin',m['ref']).split()[0]==m['archive']
run('git','fetch','--no-tags','--depth=1','origin',m['archive'])
archive=json.loads(run('git','show',m['archive']+':BRANCHES.json'))
original={x['branch']:x['sha'] for x in archive['branches']}
assert len(original)==119 and len(m['delete'])==98
# Verify every unique original SHA is a real parent in the archive chain.
found=set();p=m['archive']
for _ in range(5):
 run('git','fetch','--no-tags','--depth=1','origin',p)
 parents=[l.split()[1] for l in run('git','cat-file','-p',p).splitlines() if l.startswith('parent ')]
 assert parents
 found.update(parents);p=parents[0]
assert set(original.values())<=found
# Never delete current open PR endpoints or active deployment/workflow refs.
prs=json.loads(run('gh','api','repos/nishiosxn/journy/pulls?state=open&per_page=100'))
protected=set(m['keep'])|{'main','work','consolidation/work','archive/pre-two-branch-20261214'}
for pr in prs:protected.update([pr['base']['ref'],pr['head']['ref']])
active=json.loads(run('gh','api','repos/nishiosxn/journy/actions/runs?status=in_progress&per_page=100'))
protected.update(r['head_branch'] for r in active['workflow_runs'])
actual={line.split()[1][len('refs/heads/'):]:line.split()[0] for line in run('git','ls-remote','--heads','origin').splitlines()}
leases=[];deletes=[]
for x in m['delete']:
 b,s=x['branch'],x['sha']
 assert original[b]==s and b not in protected and not b.startswith(('experiment/','preview/','docs/','archive/'))
 assert actual.get(b)==s, 'Reference changed; abort all: '+b
 leases.append('--force-with-lease=refs/heads/'+b+':'+s)
 deletes.append(':refs/heads/'+b)
print('Verified archive reachability and exact unchanged leases for',len(deletes),'historical branches',flush=True)
subprocess.run(['git','push','--atomic',*leases,'origin',*deletes],check=True)
after={line.split()[1][len('refs/heads/'):]:line.split()[0] for line in run('git','ls-remote','--heads','origin').splitlines()}
assert all(x['branch'] not in after for x in m['delete'])
assert all(after.get(b)==actual.get(b) for b in actual if b not in {x['branch'] for x in m['delete']})
print('PASS archived branch pruning; retained refs unchanged',len(after))
