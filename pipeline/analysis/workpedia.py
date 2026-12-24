"""Supplement HAR's v2 export with official occupational task evidence."""
from collections import defaultdict, Counter
import csv
import html
import json
import re
from ncs_map import BASE, SAVE, prepare, rank, compact

DIR=SAVE/'workpedia'
URL='https://www.wagework.go.kr/pt/b/a/retrieveOccpNvgtDtal.do?konetOccpCd='

def load(file):
    return json.loads(file.read_text(encoding='utf-8-sig'))

def table(file):
    with (BASE/file).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def write(name,rows):
    with (SAVE/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]))
        w.writeheader()
        for row in rows:
            w.writerow({k:("'"+v if isinstance(v,str) and v.lstrip().startswith(('=','-','+','@')) else v) for k,v in row.items()})

def collect():
    roles={r['id']:r['name'] for r in table('roles.csv')}
    names={x['konetOccpCd']:x['konetOcnm'] for f in DIR.glob('*.json') if '-' not in f.stem
           for x in load(f).get('list',[])}
    profiles={}
    knowledge=[]
    for r in table('workpedia-roles.csv'):
        k=r['code']
        assert k in names and k not in profiles
        work=load(DIR/(k+'-Work.json'))['workInfo']
        data=load(DIR/(k+'-ChtrKnwg.json'))
        tasks=[html.unescape(s.strip(' -\n\r')) for s in re.split(r'<br\s*/?>|\s{2,}(?=-)',work['dtyDcCn'],flags=re.I)
               if s.strip(' -\n\r') and not s.strip().startswith('[')]
        assert tasks and data['chtrName']=='지식'
        meta=dict(role=r['role'],직무=roles[r['role']],직업=names[k],직업코드=k,출처=URL+k)
        levels={v['qsnrNm']:v['cnt'] for v in data['grdQtntList']}
        scores=sorted(data['ipcrQtntList'],key=lambda v:-int(v['cnt']))
        assert len(set(v['qsnrNm'] for v in scores))==len(levels)==33
        for v in scores:
            knowledge.append(dict(**meta,지식=v['qsnrNm'],설명=v['qsnrCn'],중요도백분위=v['cnt'],수준백분위=levels[v['qsnrNm']]))
        profiles[k]=dict(**meta,개요=work['dtyOtlnCn'],업무=tasks,지식상위=[v['qsnrNm'] for v in scores[:3]])
    write('workpedia-knowledge',knowledge)
    write('workpedia-jobs',[{**a,'업무':' / '.join(a['업무']),'지식상위':', '.join(a['지식상위'])} for a in profiles.values()])
    print(len(profiles),len(set(x['role'] for x in profiles.values())),len(knowledge),sum(len(a['업무']) for a in profiles.values()))
    return profiles

def match(profiles,docs,courses):
    rules=[]
    for line in (BASE/'workpedia-terms.txt').read_text(encoding='utf-8-sig').splitlines():
        if not line or line.startswith('#'):
            continue
        short,task,anchor,domain=line.split('|',3)
        k='K00000'+short
        evidence=[s for s in profiles[k]['업무'] if task in compact(s)]
        if not evidence:
            raise ValueError(line)
        rules.append((k,task,anchor,re.compile(domain),evidence))
    candidates=defaultdict(list)
    for code,doc in docs.items():
        common=compact(courses[code]['name'])+' '+' '.join(compact(t) for (t,url),(term,_) in doc.items() if not term)
        local=defaultdict(list)
        for t,url in doc:
            local[url].append(compact(t))
        for (t,url),(sem,field) in doc.items():
            body=compact(t)
            if re.search('선수과목|후속교과목|수강한학생|수강을위한',body):
                continue
            for k,task,anchor,domain,statements in rules:
                if anchor in body and domain.search(common+' '+' '.join(local[url])):
                    if k.endswith('1060') and re.search('공간레이아웃|부스디자인|조닝|동선계획|매장배치|공간설계|공간기획|부스배치',body):
                        continue
                    if k.endswith('1029') and re.search('시연|테스트시나리오|데모환경|사용자시나리오',body):
                        continue
                    if k.endswith('1182') and re.search('텍스타일|반복단위|무늬|그래픽패턴',body):
                        continue
                    if k.endswith('7454') and not re.search('패션|의복|의류|의상|어패럴|스커트|팬츠|봉제',compact(courses[code]['name'])+body):
                        continue
                    if k.endswith('7546') and re.search('음악사용방법|신체분석과기초선',body):
                        continue
                    if k.endswith('0972') and not re.search('제거|리무버',body):
                        continue
                    for s in statements:
                        candidates[code,k].append((t,s,url,sem,field,anchor,task))
    v=rank(sorted({t for group in candidates.values() for item in group for t in item[:2]}))
    links=[]
    for (code,k),group in sorted(candidates.items()):
        score,item=max(((float(v[t]@v[s]),(t,s,*rest)) for t,s,*rest in group),key=lambda x:x[0])
        if score<.38:
            continue
        t,s,url,semester,field,anchor,task=item
        job=profiles[k]
        links.append(dict(과목코드=code,교과목=courses[code]['name'],role=job['role'],직무=job['직무'],직업=job['직업'],직업코드=k,
            업무표현=task,수행직무=s,학습표현=anchor,학습근거=t,학기=semester,위치=field,학교출처=url,직업출처=job['출처'],
            지식참고=', '.join(job['지식상위']),유사도=round(score,4)))
    return links

def export(profiles,links,courses,docs):
    rows=load(SAVE/'ncs-map-v2.json')
    assert len(rows)==len(courses)==len({x['code'] for x in rows})
    old={(x['code'],role) for x in rows for l in x['links'] for role in l['roleCandidates']}
    new=set()
    jobs=set()
    index={x['code']:x for x in rows}
    for row in rows:
        row['workpedia']=[]
    review={(r['course'],r['job']):r for r in table('workpedia-review.csv')}
    for a in links:
        code,k=a['과목코드'],a['직업코드']
        assert (code,k) not in jobs
        jobs.add((code,k))
        a['검토']=review.get((code,k),{}).get('decision','검토 필요')
        assert docs[code][a['학습근거'],a['학교출처']]==(a['학기'],a['위치'])
        assert a['수행직무'] in profiles[k]['업무']
        pair=code,a['role']
        new.add(pair)
        a['구분']='근거 추가' if pair in old else '신규 후보'
        index[code]['workpedia'].append(a)
    assert len(review)==20
    for key,r in review.items():
        assert (key in jobs)==(r['decision']!='제외'),key
    flat=[]
    for row in rows:
        code=row['code']
        roles={j for l in row['links'] for j in l['roleCandidates']}
        wp={a['role'] for a in row['workpedia']}
        row['combinedStatus']='검토 후보' if wp else row['status']
        flat.append(dict(코드=code,교과목=row['name'],상태=row['combinedStatus'],
                         기존직무ID=', '.join(sorted(roles)),추가직무ID=', '.join(sorted(wp-roles)),
                         공식직업=', '.join(a['직업'] for a in row['workpedia'])))
    tests=table('workpedia-check.csv')
    for a in tests:
        key=a['code'],a['role']
        assert key[0] in docs and any(v['role']==key[1] for v in profiles.values())
        a.update(before=int(key in old),workpedia=int(key in new),after=int(key in old|new))
    print('sample',Counter((a['expected'],a['before'],a['after']) for a in tests))
    print('links / pairs / added / wp courses / all courses / mapped roles',len(links),len(new),len(new-old),
          len({c for c,r in new}),len({c for c,r in old|new}),len({r for c,r in new}))
    write('workpedia-check',tests)
    write('workpedia-links',links)
    write('ncs-map-v3',flat)
    (SAVE/'ncs-map-v3.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf8')

if __name__=='__main__':
    courses,units,docs,errors=prepare()
    assert not errors
    profiles=collect()
    links=match(profiles,docs,courses)
    export(profiles,links,courses,docs)
