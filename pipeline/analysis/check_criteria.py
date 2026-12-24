"""Check v2 against independent raw PDF page text, course records and frozen v1."""
from collections import Counter
from ncs_map import prepare, SAVE, json, re
from criteria_map import read_csv
from sqf import pymupdf, url

courses,units,docs,errors=prepare()
assert not errors
def norm(s):
    return re.sub(r'\s+','',s)

criteria=read_csv(SAVE/'criteria.csv')
pages={}
for doc in {a['document'] for a in criteria}:
    with pymupdf.open(SAVE/f'sqf{doc}.pdf') as pdf:
        pages[doc]=[norm(page.get_text().removeprefix(str(page.number+1)+'\n')) for page in pdf]
for a in criteria:
    doc=a['document']
    i=int(a['page'])-1
    raw=pages[doc]
    assert a['url']==url(doc)+'#page='+str(i+1)
    assert a['unit']==units[a['unitCode']][1]
    assert a['unitCode'] in ''.join(raw[max(0,i-4):i+1]),a
    assert norm(a['criterion'])[:10] in raw[i],a
    assert norm(a['criterion']) in ''.join(raw[i:i+2]),a
by_id={a['id']:a for a in criteria}
assert len(by_id)==len(criteria)
def load_map(name):
    items=json.loads((SAVE/name).read_text(encoding='utf8'))
    assert len(items)==len(courses)==len({x['code'] for x in items})
    pairs={}
    for x in items:
        code=x['code']
        assert courses[code]['name']==x['name']
        for l in x['links']:
            uid=l['unitCode']
            assert (code,uid) not in pairs
            pairs[code,uid]=l
            assert units[uid][1]==l['unit'] and units[uid][4]==l['roleCandidates']
            if 'criterionEvidence' in l:
                a=l['criterionEvidence']
                assert a['code']==code and a['unitCode']==uid
                assert all(str(a[k])==v for k,v in by_id[a['id']].items())
                assert docs[code][a['excerpt'],a['source']]==(a['term'],a['field'])
    return pairs
old=load_map('ncs-map.json')
new=load_map('ncs-map-v2.json')
assert all({k:v for k,v in new[p].items() if k!='criterionEvidence'}==l for p,l in old.items())
for pair in new.keys()-old.keys():
    assert 'criterionEvidence' in new[pair]
assert len(read_csv(SAVE/'criteria-links.csv'))==sum('criterionEvidence' in l for l in new.values())
checks=read_csv(SAVE/'criteria-results.csv')
assert len(checks)==40
assert all(x['after']==x['expected'] for x in checks if x['sample']=='ncs-check.csv')
assert all(x['after']=='0' for x in checks if x['expected']=='0')
print('Verified',len(criteria),'statements',len(new),'links',len(checks),'checks')


