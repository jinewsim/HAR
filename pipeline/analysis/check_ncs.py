"""Audit the exported candidates against sources and preselected examples."""
from collections import Counter

from ncs_map import BASE, SAVE, prepare, json, csv

courses,units,docs,errors=prepare()
rows=json.loads((SAVE/'ncs-map.json').read_text(encoding='utf8'))
assert len(rows)==len(courses)==len({x['code'] for x in rows})
pairs=set()
all_links=[]
for x in rows:
    code=x['code']
    assert x['name']==courses[code]['name']
    links=x['links']
    assert len(links)<=5
    assert x['status']==('검토 후보' if links else '근거 미확인' if code in docs else '원문 없음')
    for l in links:
        uid=l['unitCode']
        g,u,_,src,roles=units[uid]
        assert (g,u,src,roles)==(l['group'],l['unit'],l['ncsSource'],l['roleCandidates'])
        assert docs[code][l['excerpt'],l['source']]==(l['term'],l['field'])
        assert -1<=l['similarity']<=1
        if l['similarity']<.38:
            assert l['method']=='낮은 유사도·원문 확인 필요'
        assert (code,uid) not in pairs
        pairs.add((code,uid))
        all_links.append((code,x['name'],uid,u,l['excerpt']))
print('excluded name mismatches',len(errors),'groups',len({uid[:8] for _,uid in pairs}),'units',len({uid for _,uid in pairs}))
with (BASE/'ncs-check.csv').open(encoding='utf-8-sig') as f:
    checks=list(csv.DictReader(f))
with (BASE/'pilot.csv').open(encoding='utf-8-sig') as f:
    pilot={x['과목코드'] for x in csv.DictReader(f)}
assert len(checks)==len({(x['code'],x['unit']) for x in checks})==20
counts=Counter()
for x in checks:
    code=x['code']
    assert code not in pilot and code in docs
    uid,=[k for k,v in units.items() if v[1]==x['unit'] and (v[1]!='영상편집' or v[0]=='영상편집')]
    actual=int((code,uid) in pairs)
    counts[x['expected'],actual]+=1
    x['actual']=actual
    x['unitCode']=uid
    if actual!=int(x['expected']):
        print('disagreement',code,x['unit'])
print(counts)
assert all(int(x['expected'])==x['actual'] for x in checks)
with (SAVE/'ncs-check-results.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(checks[0]))
    w.writeheader()
    w.writerows(checks)
skip=pilot|{x['code'] for x in checks}
skip.update('T022005 T02A001 W080026 R010114 W510011 P017021 W080035 Y030012 W030038 R010057 Y030004 W510014 M03A003 T030106 T020076 R017009 W520031 CTA0008 P020106 T022012 W040024 W520024 W520027 W040022 Y020022 W020004 Y020005 W520021 T013009 T02A009 T026012 W510010 Y050002 W080010'.split())
assert not any(c in ('Y020022','W080010') and u in ('문화콘텐츠 기획서 발표','빅데이터 분석 결과 평가') for c,n,k,u,t in all_links)
with (BASE/'ncs-review.csv').open(encoding='utf-8-sig') as f:
    audit=list(csv.DictReader(f))
assert len(audit)==20
for a in audit:
    assert a['code'] not in skip
    key=(a['code'],a['unitCode'])
    assert a['excerpt'] in {t for t,url in docs[key[0]]}
    assert units[key[1]][1]==a['unit']
    assert (key in pairs)==(a['decision']!='제외')
print(Counter(a['decision'] for a in audit))

