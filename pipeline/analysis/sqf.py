"""Extract complete, numbered statements from NCS-hosted SQF education PDFs."""
import csv
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'outputs/analysis/careers'
sys.path.append(str(OUT.parent/'pdf-lib'))
import pymupdf

SOURCES = {
    '0301':'정보기술(3년제대학교)2024',
    '0302':'정보기술(4년제대학교)2024',
    '0402':'숙박산업분야(2024)',
    '0501':'공급망관리산업분야(2024)',
    '0801':'2025-가상융합-대학교육과정인정-정보기술ISC',
    '1001':'2025-식품가공-대학교육과정인정-음식서비스·식품가공ISC',
    '0101':'정보기술1', '0102':'정보기술2'
}
def url(doc):
    return 'https://www.ncs.go.kr/web/sqf/img/part'+doc[:2]+'/'+doc[2:]+'/'+quote(SOURCES[doc])+'.pdf'

def extract():
    units={u['ncsClCd']:u['compeUnitName'] for g in (OUT/'units.jsonl').read_text(encoding='utf8').splitlines()
           for u in json.loads(g)['items']}
    found={}
    stats={}
    for doc in SOURCES:
        pages=[]
        seen=set()
        with pymupdf.open(OUT/f'sqf{doc}.pdf') as pdf:
            for p in pdf:
                text=p.get_text()
                pages.append(re.sub(r'(?m)^\s*\d{1,3}\s*$','',text))
        # Some SQF sheets print the unit code once and number criteria directly.
        for idx,text in enumerate(pages):
            header=re.search(r'능력단위분류번호\s+(\d{10}_\d{2}v\d+)\s+능력단위요소\s+수행준거\s+',text)
            if not header or re.search(r'\d{10}_\d{2}v\d+\.\d',text):
                continue
            def marker(m):
                return '\n'+header[1]+'.'+m[2]+'\n'+m[1]+'\n'+m[2]+'.1 '
            pages[idx]=text[:header.end()]+re.sub(
                r'(?m)^([^\d\n.]{1,45}(?:\n[^\d\n.]{1,38})?하기)\s*\n(\d+)\.1\s+',marker,text[header.end():])
        full='\n'.join(pages)
        marks=list(re.finditer(r'(?m)^(\d{10}_\d{2}v\d+)\.(\d+)\s*$',full))
        for i,m in enumerate(marks):
            uid,elem=m.groups()
            seen.add(uid)
            if uid not in units:
                continue
            block=full[m.end():marks[i+1].start() if i+1<len(marks) else len(full)]
            block=re.split('필수지식|필수 지식|능력단위분류번호|관련 유의사항',block)[0]
            nums=list(re.finditer(r'(?m)^\s*('+elem+r'\.\d+)\s+',block))
            if not nums:
                continue
            title=' '.join(block[:nums[0].start()].split())
            if not title.endswith('하기') or len(title)>52:
                continue
            for j,n in enumerate(nums):
                chunk=block[n.end():nums[j+1].start() if j+1<len(nums) else len(block)]
                text=' '.join(chunk.split())
                sentence=re.match(r'.{7,225}?수\s*있다\.',text)
                if not sentence or re.search(r'\d{10}_|[•□]|\d+\.\d+\s',sentence[0]):
                    continue
                pos=m.end()+n.end()
                page=1
                for part in pages:
                    if pos<len(part):
                        break
                    page+=1
                    pos-=len(part)+1
                key=uid+':'+n[1]
                found.setdefault(key,dict(id=key,unitCode=uid,unit=units[uid],element=title,
                    criterion=sentence[0],document=doc,page=page,url=url(doc)+'#page='+str(page)))
        stats[doc]=(len(seen),len(seen&units.keys()))
    return found,stats

def write_csv(name,rows):
    with (OUT/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]))
        w.writeheader()
        for row in rows:
            w.writerow({k:("'"+v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')) else v) for k,v in row.items()})

if __name__=='__main__':
    found,stats=extract()
    print(stats,len(found),len({a['unitCode'] for a in found.values()}))
    write_csv('criteria.csv',list(found.values()))

