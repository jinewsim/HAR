"""Round-trip validation for local Workpedia exports."""
from collections import Counter
from workpedia import DIR, SAVE, URL, csv, table, load, prepare, compact

def read(name):
    with (SAVE/name).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

courses,_,docs,errors=prepare()
assert not errors
jobs=read('workpedia-jobs.csv')
knowledge=read('workpedia-knowledge.csv')
codes={x['직업코드'] for x in jobs}
assert len(jobs)==len(codes)==60
assert len(knowledge)==len({(a['직업코드'],a['지식']) for a in knowledge})==60*33
for code in codes:
    source=load(DIR/(code+'-ChtrKnwg.json'))
    for name,key in [('ipcrQtntList','중요도백분위'),('grdQtntList','수준백분위')]:
        expected={v['qsnrNm']:int(v['cnt']) for v in source[name]}
        assert expected=={v['지식']:int(v[key]) for v in knowledge if v['직업코드']==code}
v2=load(SAVE/'ncs-map-v2.json')
v3=load(SAVE/'ncs-map-v3.json')
assert len(v2)==len(v3)==len(courses)==len(read('ncs-map-v3.csv'))
pairs=set()
wp=set()
for a,b in zip(v2,v3):
    assert all(b[k]==v for k,v in a.items())
    code=b['code']
    for l in b['links']:
        pairs.update((code,r) for r in l['roleCandidates'])
    for l in b['workpedia']:
        k=l['직업코드']
        assert k in codes and l['직업출처']==URL+k
        assert l['수행직무'] in load(DIR/(k+'-Work.json'))['workInfo']['dtyDcCn']
        assert l['업무표현'] in compact(l['수행직무']) and l['학습표현'] in compact(l['학습근거'])
        assert docs[code][l['학습근거'],l['학교출처']]==(l['학기'],l['위치'])
        wp.add((code,l['role']))
assert len(read('workpedia-links.csv'))==sum(len(x['workpedia']) for x in v3)
tests=table('workpedia-check.csv')
assert len(tests)==24
for t in tests:
    assert ((t['code'],t['role']) in (pairs|wp))==bool(int(t['expected'])),t
mapping={a['id']:a['family'] for a in table('roles.csv')}
assert all(mapping[r]!='소프트웨어·데이터' for c,r in wp)
print('Verified rows, profiles, source excerpts, percentile values and regression cases.')
print(Counter(mapping[r] for c,r in wp-pairs))
print('new courses',len({c for c,r in wp}-{c for c,r in pairs}))
