// Shared by the browser helper and HAR. No requests, credentials or cookies.
export const SCHOOL_HOSTS=['info.hansung.ac.kr','hsportal.hansung.ac.kr'];
export function schoolSourceUrl(value){let u;try{u=new URL(value);}catch{throw Error('학교 출처 주소를 확인해 주세요.');}if(u.protocol!=='https:'||!SCHOOL_HOSTS.includes(u.hostname)||u.username||u.password||u.port)throw Error('한성대 종합정보·스마트자기관리시스템에서 읽은 자료만 지원해요.');return u.origin+u.pathname;}
export const schoolClean=v=>String(v??'').replace(/\s+/g,' ').trim();
export function schoolTerm(value,year='',date=''){
 const raw=schoolClean(value),digits=raw.replace(/[^0-9]/g,'');
 if(/^20\d{2}[12]$/.test(digits))return digits;
 if(/^[12]$/.test(digits)&&/^20\d{2}$/.test(String(year)))return String(year)+digits;
 const m=raw.match(/(20\d{2}).*?([12])\s*학기/);if(m)return m[1]+m[2];
 const d=String(date).match(/(20\d{2})[.\-/](\d{1,2})[.\-/]\d{1,2}/);if(d){const month=Number(d[2]);if(month>=1&&month<=12)return String(Number(d[1])-(month<3?1:0))+(month>=3&&month<=8?'1':'2');}
 return '';
}
export function schoolGrade(v){const x=schoolClean(v).toUpperCase().replace(/\s/g,'').replace(/[°０]/g,'0');const m={'A0':'A','B0':'B','C0':'C','D0':'D','PASS':'P','이수':'P','합격':'P','FAIL':'NP','NONPASS':'NP','불합격':'NP','4.5':'A+','4.0':'A','4':'A','3.5':'B+','3.0':'B','3':'B','2.5':'C+','2.0':'C','2':'C','1.5':'D+','1.0':'D','1':'D','0.0':'F','0':'F'};const g=m[x]||x;return ['A+','A','B+','B','C+','C','D+','D','F','P','NP'].includes(g)?g:'';}
export function schoolCategory(v){const x=schoolClean(v).replace(/\s/g,'');return ({전공기초:'전기',전공지정:'전필',전공지정필수:'전필',전공필수:'전필',전공선택:'전선',교양필수:'교필',선택필수교양:'선필교',선택필수:'선필교',자율선택:'자율',일반선택:'일선',일교:'자율'})[x]||(['전기','전필','전선','교필','선필교','자율','일선'].includes(x)?x:'일선');}
export function schoolColumn(header){const h=schoolClean(header).replace(/[\s()·_*]/g,'');const aliases={code:['학수번호','학수코드','교과목코드','교과코드','과목코드','교과목번호','과목번호'],ledgerKey:['원장번호','번호'],name:['내역','과목명','교과목명','교과목','교과명','활동명','프로그램명','프로그램'],credits:['학점','취득학점','이수학점','교과학점'],grade:['성적','등급','평점','성적등급','취득성적'],term:['학기','학년도학기','이수학기','취득학기','인정학기'],year:['학년도','이수년도','취득년도','연도','년도'],allocation:['현재트랙변경시','현재트랙','이수트랙'],category:['구분','구분','현재트랙변경시','현재트랙','이수트랙','이수구분','이수영역','교과구분','과목구분'],points:['변동','포인트','취득포인트','이수포인트','승인포인트','지급포인트','인정포인트'],status:['상태','승인여부','승인상태','이수상태','처리상태','지급상태'],date:['날짜','이수일','승인일','지급일','인정일','활동일','종료일']};return Object.keys(aliases).find(k=>aliases[k].includes(h))||'';}
export function parseSchoolTable(headers,rows,contextTerm=''){
 const columns=headers.map(schoolColumn),kind=columns.includes('name')&&columns.includes('credits')&&columns.includes('grade')?'courses':columns.includes('name')&&columns.includes('points')?'points':'';
 if(!kind)return {kind:'',items:[],issues:['교과 또는 포인트 열 제목을 인식하지 못했어요.']};
 const items=[],issues=[];
 for(const [i,row] of rows.entries()){const pick=k=>schoolClean(row[columns.indexOf(k)]);const name=pick('name');if(!name||/^(합계|소계|총계|누계|평균|계)$/.test(name))continue;const term=schoolTerm(pick('term'),pick('year'),pick('date'))||schoolTerm(contextTerm);
  if(kind==='courses'){const creditText=pick('credits').replace(/학점/g,'').trim(),credits=Number(creditText),grade=schoolGrade(pick('grade'));if(!creditText||!Number.isFinite(credits)||credits<0||credits>10||!grade){issues.push(`${i+1}행 ${name}: 학점·성적을 확인해 주세요.`);continue;}items.push({name,code:pick('code').toUpperCase(),credits,grade,term,category:schoolCategory(pick('category')),trackOrder:Number(pick('allocation').match(/현재\s*:\s*제([12])트랙/)?.[1]||0)});}
  else{const value=pick('points').replace(/(?:pt|포인트|점|,|\s)/gi,''),points=Number(value);if(!value||!Number.isFinite(points)||points<0||points>200){issues.push(`${i+1}행 ${name}: 활동별 0~200 포인트 내역을 확인해 주세요.`);continue;}items.push({name,points,term,status:pick('status'),ledgerKey:pick('ledgerKey'),approved:['승인','승인완료','지급','지급완료','이수','이수완료','확정','원장반영'].includes(pick('status'))});}
 }
 return {kind,items,issues};
}
export function schoolCaptureFromTables(raw){
 const source=schoolSourceUrl(raw.source),courses=[],points=[],issues=[...(raw.issues||[])];
 for(const table of raw.tables||[]){const r=parseSchoolTable(table.headers||[],table.rows||[],table.contextTerm||'');if(r.kind==='courses')courses.push(...r.items);if(r.kind==='points')points.push(...r.items);issues.push(...r.issues);}
 return validateSchoolCapture({schema:'har.school.capture',version:1,source,capturedAt:new Date().toISOString(),courses,points,issues,pointCarry:raw.pointCarry});
}
export function validateSchoolCapture(raw){
 if(!raw||raw.schema!=='har.school.capture'||raw.version!==1)throw Error('HAR 학교 연동 도우미에서 내보낸 자료가 아니에요.');
 const source=schoolSourceUrl(raw.source);if(!Array.isArray(raw.courses)||!Array.isArray(raw.points)||raw.courses.length>500||raw.points.length>1000)throw Error('한 번에 교과 500개·포인트 1,000개 이하를 가져올 수 있어요.');
 const safeText=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('자료의 텍스트 길이나 형식을 확인해 주세요.');return schoolClean(v);};
 const safeTerm=v=>{if(v!==''&&!/^20\d{2}[12]$/.test(v))throw Error('학기 형식이 올바르지 않아요.');return v;};
 const courses=raw.courses.map(c=>{const name=safeText(c.name,200),code=safeText(c.code||'',32),grade=schoolGrade(c.grade);if(!name||!grade||!Number.isFinite(c.credits)||c.credits<0||c.credits>10)throw Error('교과목의 학점·성적을 확인해 주세요.');return {name,code:code.toUpperCase(),grade,credits:c.credits,category:schoolCategory(c.category),trackOrder:[1,2].includes(c.trackOrder)?c.trackOrder:0,term:safeTerm(c.term||'')};});
 const points=raw.points.map(p=>{const name=safeText(p.name,200);if(!name||!Number.isFinite(p.points)||p.points<0||p.points>200)throw Error('포인트 내역을 확인해 주세요.');const status=safeText(p.status||'',40);return {name,points:p.points,term:safeTerm(p.term||''),status,ledgerKey:typeof p.ledgerKey==='string'&&/^\d{1,10}$/.test(p.ledgerKey)?p.ledgerKey:'',approved:['승인','승인완료','지급','지급완료','이수','이수완료','확정','원장반영'].includes(status)};});
 let pointCarry=null;if(raw.pointCarry){const p=raw.pointCarry;if(new URL(source).hostname!=='hsportal.hansung.ac.kr'||!/^20\d{2}[12]$/.test(p.term)||!Number.isFinite(p.points)||p.points<0||p.points>200)throw Error('학교 확인 이월 포인트를 확인해 주세요.');pointCarry={term:p.term,points:p.points,source};}
 return {schema:'har.school.capture',version:1,source,pointCarry,capturedAt:typeof raw.capturedAt==='string'?raw.capturedAt.slice(0,40):'',courses,points,issues:Array.isArray(raw.issues)?raw.issues.slice(0,100).map(x=>safeText(x,250)):[],sample:raw.sample===true};
}
export function parseSchoolPaste(text,source,contextTerm=''){
 const lines=text.trim().split(/\r?\n/).map(line=>line.split('\t'));if(lines.length<2)throw Error('열 제목이 포함된 학교 표를 복사해 붙여넣어 주세요.');
 return schoolCaptureFromTables({source,tables:[{headers:lines[0],rows:lines.slice(1),contextTerm}]});
}
export function captureSchoolScreen(){
 // This function is serialized by chrome.scripting.executeScript; keep it self-contained.
 if(location.protocol!=='https:'||!['info.hansung.ac.kr','hsportal.hansung.ac.kr'].includes(location.hostname))return {error:'한성대 종합정보 또는 스마트자기관리시스템에서 실행해 주세요.'};
 const clean=v=>String(v||'').replace(/\s+/g,' ').trim();
 const aliases=['학수번호','학수코드','교과목코드','교과코드','과목코드','교과목번호','과목번호','과목명','교과목명','교과목','교과명','활동명','프로그램명','프로그램','학점','취득학점','이수학점','교과학점','성적','등급','평점','성적등급','취득성적','학기','학년도학기','이수학기','취득학기','인정학기','학년도','이수년도','취득년도','연도','년도','구분','현재트랙변경시','현재트랙','이수트랙','이수구분','이수영역','교과구분','과목구분','포인트','취득포인트','이수포인트','승인포인트','지급포인트','인정포인트','상태','승인여부','승인상태','이수상태','처리상태','지급상태','이수일','승인일','지급일','인정일','활동일','종료일'];
 const norm=v=>clean(v).replace(/[\s()·_*]/g,'');const visible=e=>!!(e.getClientRects().length)&&getComputedStyle(e).visibility!=='hidden';
 const tables=[],issues=[];let scanned=0,blockedFrames=0,pointCarry=null;
 const walk=(doc,depth=0)=>{if(depth>3)return;
  if([...doc.querySelectorAll('input[type="password"]')].some(visible)){issues.push('로그인 화면은 읽지 않았어요. 로그인 후 본인의 이수·포인트 내역을 열어 주세요.');return;}
  if(/학생명단|수강명단|출석부|성적입력|성적정정/.test(doc.title)){issues.push('본인의 조회 화면에서만 사용해 주세요. 명단·입력 화면은 읽지 않습니다.');return;}
  let year='',season='',contextTerm='';
  for(const s of doc.querySelectorAll('select')){if(!visible(s))continue;const key=(s.id+' '+s.name).toLowerCase(),text=clean(s.selectedOptions?.[0]?.textContent);if(/year|syear|년도|학년/.test(key)&&/^20\d{2}(년|학년도)?$/.test(text))year=text.slice(0,4);if(/hakgi|semester|학기/.test(key)&&/^[12](학기)?$/.test(text))season=text[0];if(/^20\d{2}.*[12]학기$/.test(text))contextTerm=text;}
  if(year&&season)contextTerm=year+season;
  for(const table of doc.querySelectorAll('table,[role="grid"],[role="table"]')){if(!visible(table)||scanned++>80)continue;
   const rowNodes=[...table.querySelectorAll('tr,[role="row"]')].filter(r=>r.closest('table,[role="grid"],[role="table"]')===table&&visible(r));
   const matrix=rowNodes.map(r=>[...r.children].filter(c=>c.matches('td,th,[role="cell"],[role="gridcell"],[role="columnheader"]')).filter(visible).map(c=>clean(c.innerText||c.textContent).slice(0,250))).filter(r=>r.length>1);
   const hi=matrix.slice(0,5).findIndex(row=>{const h=row.map(norm);return h.some(x=>['과목명','교과목명','교과목','교과명'].includes(x))&&h.some(x=>['성적','등급','평점','성적등급','취득성적'].includes(x))||h.some(x=>['활동명','프로그램명','프로그램'].includes(x))&&h.some(x=>x.includes('포인트'));});
   if(hi<0)continue;const heads=matrix[hi],cols=heads.map((h,i)=>aliases.includes(norm(h))?i:-1).filter(i=>i>=0);if(!cols.length)continue;
   let tableTerm=contextTerm;const card=table.closest?.('.divSbox');const label=clean(card?.firstElementChild?.innerText);const termMatch=label.match(/(20\d{2})\s*학년도\s*([12])\s*학기/);if(termMatch)tableTerm=termMatch[1]+termMatch[2];
   const rows=matrix.slice(hi+1,hi+501).filter(r=>r.length>=heads.length-1&&r.length<=heads.length).map(r=>cols.map(i=>r[i]||''));if(rows.length)tables.push({headers:cols.map(i=>heads[i]),rows,contextTerm:tableTerm});
  }
  if(location.hostname==='hsportal.hansung.ac.kr'&&location.pathname.startsWith('/ko/mypage/point')){
   for(const list of doc.querySelectorAll('main ul')){const texts=[...list.children].map(x=>clean(x.innerText));if(!texts.some(t=>t.includes('졸업 인정'))||!texts.some(t=>t.includes('지난 학기 이월')))continue;const value=texts.find(t=>t.includes('지난 학기 이월'))?.match(/^(\d+)\s*점/);if(value){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).formatToParts(new Date()),y=Number(parts.find(p=>p.type==='year').value),m=Number(parts.find(p=>p.type==='month').value);pointCarry={term:String(y-(m<3?1:0))+(m>=3&&m<=8?'1':'2'),points:Number(value[1])};}}
   for(const list of doc.querySelectorAll('main ul.black.inner')){const pointRows=[...list.querySelectorAll('li.tbody')].filter(visible).map(row=>[clean(row.querySelector('.loopnum')?.innerText),clean(row.querySelector('.title')?.innerText),clean(row.querySelector('.change')?.innerText),clean(row.querySelector('.date')?.innerText),'원장반영']).filter(row=>/^\d+$/.test(row[0])&&row[1]);if(pointRows.length)tables.push({headers:['원장번호','활동명','포인트','날짜','상태'],rows:pointRows,contextTerm:''});}
  }
  for(const f of doc.querySelectorAll('iframe,frame')){try{if(f.contentDocument)walk(f.contentDocument,depth+1);else blockedFrames++;}catch{blockedFrames++;}}
 };
 walk(document);if(blockedFrames)issues.push('다른 출처의 내부 화면은 읽지 않았어요. 표가 있는 화면을 직접 열거나 표 복사를 이용해 주세요.');
 if(!tables.length)issues.push('읽을 수 있는 교과·포인트 표가 없어요. 내역 조회 화면 또는 표 복사를 이용해 주세요.');
 return {source:location.origin+location.pathname,tables,issues,pointCarry};
}
