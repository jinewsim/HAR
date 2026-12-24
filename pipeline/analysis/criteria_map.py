"""Supplement existing NCS candidates with traceable SQF criterion matches."""
import csv
import json
import re
from collections import defaultdict, Counter
from ncs_map import prepare, compact, SAVE, BASE, rank, DOMAINS
from sqf import extract, write_csv, pymupdf

# Both sides must share a specific learning topic. These are HAR retrieval terms.
TERMS = """
정렬알고리즘
탐색알고리즘
객체지향언어|객체지향프로그래밍|객체지향적프로그래밍
스크립트언어|자바스크립트프로그래밍
구조적프로그래밍
자료구조의유형|자료구조의각유형
데이터사전
트랜잭션
ddl|데이터정의어
dml|데이터조작어
dcl|데이터제어어
프로시저
트리거
인덱스생성|인덱스를생성
운영체제설치|운영체제를설치
개발도구설치|개발도구를설치
미들웨어
라우팅알고리즘
네트워크계층|네트워크의계층
ui요구사항
ui표준
학습용검증용|데이터분할|훈련데이터와테스트|traintestsplit
특징추출알고리즘|특성추출알고리즘
품질관리항목
품질경영시스템인증|iso9001인증
내부심사
표준시간
부적합품
그래픽리소스
사운드리소스
테스트케이스
단위테스트
요구사항명세서
배치프로그램
데이터무결성
서브쿼리
데이터베이스연결
형상관리
""".strip().splitlines()
EXTRA={'20010202':'알고리즘|객체지향|스크립트|운영체제|소프트웨어|컴퓨터네트워크|웹프로그래밍',
       '20010703':'데이터마이닝|머신러닝|딥러닝','20010204':'데이터베이스|sql'}
def read_csv(path):
    with path.open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def run():
    courses,units,docs,errors=prepare()
    assert not errors
    criteria,_=extract()
    assert len(criteria)==344
    base=json.loads((SAVE/'ncs-map.json').read_text(encoding='utf8'))
    assert {x['code'] for x in base}==courses.keys()
    old={(x['code'],l['unitCode']) for x in base for l in x['links']}
    idx=defaultdict(list)
    for key,a in criteria.items():
        assert units[a['unitCode']][1]==a['unit']
        for term in TERMS:
            if re.search(term,compact(a['criterion'])):
                idx[term].append(key)
    matches=defaultdict(list)
    for code,doc in docs.items():
        common=compact(courses[code]['name'])+' '+' '.join(compact(t) for (t,url),(term,_) in doc.items() if not term)
        local=defaultdict(list)
        for t,url in doc:
            local[url].append(compact(t))
        for (t,url),(semester,field) in doc.items():
            body=compact(t)
            if re.search('선수과목|수강한학생|수강을위한|후속교과목',body):
                continue
            for term,keys in idx.items():
                hit=re.search(term,body)
                if not hit:
                    continue
                for key in keys:
                    uid=criteria[key]['unitCode']
                    unit=units[uid][1]
                    if hit[0] in {'테스트케이스','단위테스트','형상관리'}:
                        # Generic testing alone cannot identify the component implemented.
                        continue
                    if unit=='SQL응용' and hit[0] in {'dml','데이터조작어'}:
                        continue
                    if unit=='데이터 입출력 구현' and hit[0]=='프로시저' and not re.search('저장프로시저|데이터저장',body):
                        continue
                    if hit[0] in {'ddl','dml','dcl'} and not re.search(r'(?<![a-z])'+hit[0]+r'(?![a-z])',t.lower()):
                        continue
                    domain=DOMAINS[uid[:8]]+'|'+EXTRA.get(uid[:8],'(?!)')
                    if re.search(domain,common+' '+' '.join(local[url])):
                        matches[code,uid].append((key,t,url,semester,field,hit[0]))
    prompts={k:a['element']+' '+a['criterion'] for k,a in criteria.items()}
    v=rank(sorted(set(prompts.values())|{x[1] for rows in matches.values() for x in rows}))
    evidence=[]
    for (code,uid),rows in sorted(matches.items()):
        s,(key,t,url,sem,field,hit)=max(((float(v[prompts[r[0]]]@v[r[1]]),r) for r in rows),key=lambda x:x[0])
        if s<.38:
            continue
        a=criteria[key]
        evidence.append(dict(code=code,name=courses[code]['name'],status='기존 근거 보강' if (code,uid) in old else '신규 검토',
            **a,match=hit,similarity=round(s,4),excerpt=t,source=url,term=sem,field=field))
    write_csv('criteria-links.csv',evidence)
    lookup={x['code']:x for x in base}
    for a in evidence:
        row=lookup[a['code']]
        uid=a['unitCode']
        link=next((l for l in row['links'] if l['unitCode']==uid),None)
        if not link:
            g,u,_,src,roles=units[uid]
            link=dict(unitCode=uid,unit=u,group=g,ncsSource=src,roleCandidates=roles,method='SQF 수행준거',review='부분 근거',
                      **{k:a[k] for k in ['similarity','excerpt','source','term','field']})
            row['links'].append(link)
            row['status']='검토 후보'
        link['criterionEvidence']=a
    flat=[]
    for x in base:
        for l in x['links'] or [{}]:
            a=l.get('criterionEvidence',{})
            flat.append(dict(code=x['code'],name=x['name'],status=x['status'],unit=l.get('unit'),unitCode=l.get('unitCode'),
                review=l.get('review'),change=a.get('status','기존' if l else ''),excerpt=l.get('excerpt'),source=l.get('source'),
                criterion=a.get('criterion'),criterionId=a.get('id'),matchedExcerpt=a.get('excerpt'),matchedSource=a.get('source'),pdf=a.get('url')))
    write_csv('ncs-map-v2.csv',flat)
    new={(x['code'],l['unitCode']) for x in base for l in x['links']}
    assert old<=new and len(new)==sum(len(x['links']) for x in base)
    checks=[]
    for filename in ('ncs-check.csv','criteria-check.csv'):
        for r in read_csv(BASE/filename):
            pair=(r['code'],r['unit'])
            def pred(pairs):
                return int(any((c,units[u][1])==pair and (r['unit']!='영상편집' or units[u][0]=='영상편집') for c,u in pairs))
            checks.append(dict(sample=filename,**r,before=pred(old),after=pred(new)))
        print(filename,Counter((r['expected'],r['before'],r['after']) for r in checks if r['sample']==filename))
    write_csv('criteria-results.csv',checks)
    print(len(old),len(new),len({c for c,u in new}),Counter(a['status'] for a in evidence))
    (SAVE/'ncs-map-v2.json').write_text(json.dumps(base,ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
    run()
