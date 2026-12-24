"""Rebuild the five-field evidence review from local 2026 source snapshots."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2]
src = root / 'outputs/analysis'
dest = root / 'data/analysis/careers'

def rows(name):
    return [json.loads(line) for line in (src / name).read_text(encoding='utf8').splitlines()]

plans = rows('plans.jsonl')
comments = rows('comments.jsonl')
units = {x['id']: x for x in rows('careers/units.jsonl')}
with (dest / 'roles.csv').open(encoding='utf-8-sig') as f:
    roles = {x['id']: x for x in csv.DictReader(f)}

# Reviewed excerpts, not full-text classification rules.
cases = {
    '컴퓨터공학': ('db', [
        ('데이터베이스 요구사항 분석','V022004','개요','주제선정-요구사항분석','프로젝트','미니 프로젝트의 분석 단계'),
        ('논리 데이터베이스 설계','V022004','해설','논리적 데이터베이스 설계','프로젝트','단계별 산출물을 요구하는 설계 과정'),
        ('데이터베이스 성능확보','V022004','개요','테이블 생성','보류','테이블 생성만으로 성능 측정이나 튜닝을 확인할 수 없음')]),
    '디자인': ('ux', [
        ('관찰조사','W050039','수업','관찰, 맥락, 환경 기반 UX 리서치','방법 학습','관찰 기반 조사 방법을 다룸'),
        ('면접조사','W050039','수업','사용자 인터뷰 방법론','방법 학습','사용자 면접 방법을 다룸'),
        ('프로토타입 평가','W050039','수업','중간고사 발표','보류','발표 대상이나 사용자 테스트 여부가 불명확')]),
    '경영': ('acc', [
        ('원가계산','R01B003','개요','다양한 원가 계산 방법','방법 학습','배부와 원가 계산을 다룸'),
        ('재무제표작성','R010014','개요','재무제표의 개념과 작성원리','방법 학습','작성 원리까지 확인한 분반에 한정'),
        ('재무제표작성','R01B003','해설','재무제표 작성에 필요한 원가의 배분과 측정','보류','재무제표 작성에 쓰이는 원가 측정만 명시')]),
    '인문': ('lib', [
        ('문헌정보조직','P010077','해설','도서관의 표준 분류체계를 실제 적용','적용 학습','자료 분류에 한정, 목록 작성은 별도 확인'),
        ('문헌정보 수집 정책 개발','P017020','수업','장서개발정책: 정책의 구성요소, 수립과 적용','방법 학습','장서 정책 수립을 다룸'),
        ('문헌정보수집','P010077','해설','표준 분류체계','보류','자료 분류와 자료 선정·수집은 별개')]),
    '예술': ('stage', [
        ('문화예술 예산관리','Y020028','수업','예산안 초안 작성','과제','공연 예산 편성에 한정, 집행과 정산은 미확인'),
        ('문화예술 홍보관리','Y020028','수업','포스터/SNS 기획안','과제','홍보 채널과 콘텐츠 기획에 한정'),
        ('문화예술 예산관리','P023001','개요','무대 수행 능력','보류','한국무용 실연에서 예산 편성 경험을 추론할 수 없음')])
}

review, inventory = [], []
for field, (key, examples) in cases.items():
    role = roles[key]
    group = units[role['ncsCode']]
    base = [field,role['name'],role['ncsName'],group['id']]
    for suffix, code, section, excerpt, level, reason in examples:
        unit, = [u for u in group['items'] if u['compeUnitName'].endswith(suffix)]
        matches = []
        for p in plans:
            if p['code'] != code:
                continue
            texts = {'개요':[p['overview']], '수업':p['weeks'], '해설':[
                c['text'] for c in comments if c['code']==code and c['name'].strip()==p['name'].strip()]}
            if any(excerpt in t for t in texts[section]):
                matches.append(p)
        if not matches:
            raise ValueError((code,excerpt))
        name, = set(p['name'] for p in matches)
        ids = ' / '.join(p['plan'] for p in matches) if section!='해설' else '공통 해설'
        review.append(base+[unit['compeUnitName'],unit['ncsClCd'],level,code,name,section,excerpt,reason,ids,group['source']])
    for u in group['items']:
        links = [a[7] for a in review if a[5]==u['ncsClCd'] and a[6]!='보류']
        inventory.append(base+[u['compeUnitName'],u['ncsClCd'],', '.join(links) or '연결 미확정',group['source']])

head = '계열 직무 NCS세분류 분류코드 능력단위 단위코드 '
for file, table, extra in [('pilot',review,'판정 과목코드 교과목 자료 원문발췌 판단근거 분반ID NCS출처'),
                           ('pilot-units',inventory,'확인된과목 NCS출처')]:
    with (dest / (file+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        writer = csv.writer(f,lineterminator='\n')
        writer.writerow((head+extra).split())
        writer.writerows(table)
print(len(inventory),len(review),len(set(a[7] for a in review if a[6]!='보류')))

# Flag new evidence for the five borderline pairs on snapshot updates.
import re
for code, pattern in {'V022004':'튜닝|성능', 'W050039':'프로토|사용성',
                      'R01B003':'재무제표', 'P010077':'수집|수서','P023001':'예산'}.items():
    for record in plans + comments:
        if record['code'] != code:
            continue
        body = ' '.join([record.get(k,'') for k in ('overview','goals','text')] + record.get('weeks',[]))
        body = body.replace('재무제표 작성에 필요한 원가의 배분과 측정','') if code=='R01B003' else body
        if re.search(pattern,body):
            raise ValueError(('Review borderline evidence',code))
if len(set(a[5] for a in inventory))!=64 or len(set((a[5],a[7]) for a in review))!=15:
    raise ValueError('Recheck unit coverage and duplicate links')
print('Verified source excerpts, unique pairs and five borderline cases')
