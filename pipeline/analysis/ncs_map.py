"""Offline candidate search. No student scoring or API writes."""
import csv
import json
import re
from collections import defaultdict
from ncs_terms import DOMAINS, ALIASES
from specialties import DATA, OUT, load, normalize, rank, sources, np

BASE = DATA/'analysis/careers'
SAVE = OUT/'careers'
def prepare():
    raw = json.loads((DATA/'hansung-official.json').read_text(encoding='utf8'))['courses']
    courses = {c['code']:c for c in raw}
    assert len(raw)==len(courses)
    docs, errors = sources(courses)
    with (BASE/'roles.csv').open(encoding='utf-8-sig') as f:
        roles = list(csv.DictReader(f))
    groups = defaultdict(list)
    for r in roles:
        if r['ncsCode']:
            groups[r['ncsCode']].append(r)
    units = {}
    for group in load('careers/units'):
        g = group['id']
        name = groups[g][0]['ncsName']
        for item in group['items']:
            u = item['compeUnitName']
            units[item['ncsClCd']] = (name,u,name+' 분야의 '+u,group['source'],[r['id'] for r in groups[g]])
    passages = defaultdict(dict)
    for code, entries in docs.items():
        for url,term,fields in entries:
            for field,body in fields:
                for part in re.split(r'(?<=[.!?])\s+|[\r\n]+',body):
                    for i in range(0,len(part),130):
                        t = part[i:i+160].strip()
                        if len(normalize(t))>=4 and not re.fullmatch('중간고사|기말고사|오리엔테이션',t):
                            passages[code].setdefault((t,url),(term,field))
    if len(units)!=1012 or not passages or not load('comments') or not load('plans'):
        raise ValueError("Check local NCS and course snapshots")
    return courses,units,passages,errors

def embed(units,passages):
    texts = sorted({x[2] for x in units.values()} | {t for doc in passages.values() for t,url in doc})
    print(len(units),len(passages),len(texts),flush=True)
    return rank(texts)
def compact(t):
    return re.sub(r'[^가-힣a-z0-9]', '', normalize(t).lower())

def anchors(group,unit):
    name = compact(unit)
    words = [name]
    if name.startswith(compact(group)) and len(name)-len(compact(group))>=4:
        words.append(name[len(compact(group)):])
    return [a for a in words if len(a)>=3 and a not in {'콘텐츠분석','자료분석','고객관리','환경분석','고객상담','기본관리','기획전략수립','품질관리','위생관리','경영관리'}]

def generate(courses,units,passages,vectors):
    assert set(DOMAINS)=={k[:8] for k in units}
    patterns=defaultdict(list)
    for uid,(g,u,*_) in units.items():
        for a in anchors(g,u):
            patterns[a[:2]].append((a,uid,2))
        for a in ALIASES.get(u,'').split('|'):
            if a:
                patterns[a[:2]].append((a,uid,1))
    with (BASE/'ncs-review.csv').open(encoding='utf-8-sig') as f:
        partial={(r['code'],r['unitCode'],r['excerpt']) for r in csv.DictReader(f) if r['decision']=='부분'}
    result=[]
    for code,c in courses.items():
        chosen={}
        doc=passages.get(code,{})
        common=compact(c['name'])+' '+' '.join(compact(t) for (t,url),(term,field) in doc.items() if not term)
        by_url=defaultdict(list)
        for t,url in doc:
            by_url[url].append(compact(t))
        valid_by_url={url:{k for k,pattern in DOMAINS.items() if re.search(pattern,common+' '+' '.join(parts))}
                      for url,parts in by_url.items()}
        for (t,url),(term,field) in doc.items():
            valid=valid_by_url[url]
            if re.search('선수과목|선수 과목|수강한 학생|수강을 위한|후속 교과목|상위 전공 과목|수업과 무관',t):
                continue
            original=compact(t)
            body=compact(re.sub(r"(?<=[A-Za-z0-9가-힣])[을를]\s+", " ", t))
            for prefix in set(zip(body,body[1:])) | set(zip(original,original[1:])):
                for a,uid,tier in patterns.get(''.join(prefix),[]):
                    if uid[:8] not in valid or (a not in body and a not in original):
                        continue
                    if a in {'결과평가','모델평가','활동평가','사후관리','업무관리','모델링','실행계획','수정보완','성과분석','프레젠테이션','결과보고','보고서작성','프로젝트관리','프로젝트기획','프로젝트완료','계획수립','자료수집','전략수립','표현기법','교수법','이펙트','제작기획','라이팅','애니메이션'}:
                        continue
                    if a=='재무제표작성' and '재무제표작성에필요한' in body:
                        continue
                    if a in {'스토리텔링','색보정','컬러그레이딩'} and not re.search('영상|영화|방송|다큐|시네마|비디오',c['name']+t):
                        continue
                    if a=='원가관리' and '원가관리회계' in body:
                        continue
                    s=float(vectors[t] @ vectors[units[uid][2]])
                    if units[uid][1]=='데이터베이스 요구사항 분석' and not re.search('데이터베이스|db|테이블|엔티티',body+compact(c['name'])):
                        continue
                    if a.endswith('설계') and a+'를기반' in original:
                        continue
                    priority=tier
                    if s < .38:
                        if a!=compact(units[uid][1]) or not re.search('실습|실행|수행|시술|제작|구현|작성',t):
                            continue
                        priority=0
                    if uid in chosen and chosen[uid][:2]>=(priority,s):
                        continue
                    chosen[uid]=(priority,s,t,url,term,field)
        links=[]
        for uid,(tier,s,t,url,term,field) in sorted(chosen.items(),key=lambda x:(x[1][:2],x[0]),reverse=True)[:5]:
            g,u,_,source,roles=units[uid]
            links.append(dict(review="부분 근거" if (code,uid,t) in partial else "검토 필요",unitCode=uid,unit=u,group=g,roleCandidates=roles,
                 method=['낮은 유사도·원문 확인 필요','관련 표현','표현 일치'][tier],similarity=round(s,4),
                 excerpt=t,source=url,term=term,field=field,ncsSource=source))
        status='검토 후보' if links else '근거 미확인' if code in passages else '원문 없음'
        result.append(dict(code=code,name=c['name'],status=status,links=links))
    return result

def export(result):
    from collections import Counter
    print(Counter(x['status'] for x in result),Counter(l['method'] for x in result for l in x['links']))
    (SAVE/'ncs-map.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    with (SAVE/'ncs-map.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow('과목코드 교과목 상태 검토 매칭방식 NCS세분류 능력단위 단위코드 유사도 근거 위치 학기 학교출처 NCS출처 직무후보ID'.split())
        for x in result:
            for l in x['links'] or [{}]:
                cells=[x['code'],x['name'],x['status']]+[l.get(k,'') for k in 'review method group unit unitCode similarity excerpt field term source ncsSource'.split()]+[','.join(l.get('roleCandidates',[]))]
                w.writerow(["'"+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v for v in cells])

if __name__=='__main__':
    courses,units,passages,errors=prepare()
    vectors=embed(units,passages)
    export(generate(courses,units,passages,vectors))
