import {TRACKS,FIELDS} from './catalog.js';
import {CAREERS} from './careers.js';
export {TRACKS,FIELDS} from './catalog.js';
export const SKILLS = ['전공 기초', '분석·문제해결', '실무·도구', '기획·창의', '협업·소통'];
export const COLORS = Object.values(FIELDS).map(f=>f.color);
export const JOBS = {
  ...CAREERS,
  data: { name: '데이터 분석가', english: 'Data Analyst', target: [72, 90, 75, 62, 75], tracks: ['data', 'ai'], description: '데이터에서 의미를 발견하고, 더 나은 의사결정을 만드는 사람' },
  frontend: { name: '프론트엔드 개발자', english: 'Frontend Developer', target: [90, 50, 45, 88, 80], tracks: ['web', 'design'], description: '사용자와 기술을 연결하는, 더 나은 디지털 경험의 설계자' },
  ai: { name: 'AI 엔지니어', english: 'AI Engineer', target: [90, 82, 95, 60, 75], tracks: ['ai', 'data'], description: '모델과 알고리즘으로 일상의 가능성을 넓히는 사람' },
  product: { name: '서비스 기획자', english: 'Product Planner', target: [45, 75, 40, 95, 95], tracks: ['design', 'web'], description: '사용자의 문제를 발견하고, 서비스의 다음 방향을 만드는 사람' }
};
// Example catalog. Course names, credit requirements and offerings are not official HSU data.
export const COURSES = [
  ['python','파이썬 프로그래밍','data',1,[],[30,18,8,0,0],3],
  ['intro','컴퓨터과학 개론','web',1,[],[16,5,5,6,3],3],
  ['math','기초수학','ai',1,[],[0,5,28,0,0],3],
  ['stats','기초통계학','data',2,['math'],[0,30,16,0,0],3],
  ['webintro','웹 프로그래밍 기초','web',2,['intro'],[24,0,0,22,4],3],
  ['designintro','디자인 사고','design',2,[],[0,0,0,27,18],3],
  ['structures','자료구조','web',3,['python'],[28,8,10,0,0],3],
  ['database','데이터베이스','data',3,['python'],[12,25,0,6,0],3],
  ['communication','팀 커뮤니케이션','design',3,[],[0,0,0,8,30],3],
  ['analysis','데이터 분석 실습','data',4,['stats','python'],[12,32,8,5,5],3],
  ['linear','선형대수','ai',4,['math'],[0,8,32,0,0],3],
  ['ux','UX 리서치','design',4,['designintro'],[0,12,0,30,16],3],
  ['js','자바스크립트 응용','web',4,['webintro'],[30,0,0,18,5],3],
  ['visual','데이터 시각화','data',5,['analysis'],[12,28,0,18,14],3],
  ['ml','머신러닝 기초','ai',5,['stats','linear','python'],[16,20,32,0,0],3],
  ['algorithms','알고리즘','web',5,['structures'],[30,10,18,0,0],3],
  ['react','프론트엔드 프레임워크','web',5,['js'],[32,0,0,24,8],3],
  ['product','서비스 기획 실무','design',5,['ux'],[0,14,0,32,20],3],
  ['analytics','비즈니스 데이터 분석','data',6,['analysis','database'],[8,32,8,16,10],3],
  ['deep','딥러닝 응용','ai',6,['ml'],[22,16,34,0,0],3],
  ['backend','웹 서비스 개발','web',6,['database','js'],[32,8,0,22,12],3],
  ['experiment','사용자 실험과 검증','design',6,['product','stats'],[0,24,0,30,16],3],
  ['bigdata','빅데이터 처리','data',7,['analytics'],[22,32,12,0,8],3],
  ['aiproject','AI 프로젝트','ai',7,['deep'],[24,22,30,12,18],3],
  ['serviceproject','서비스 개발 프로젝트','web',7,['backend'],[30,8,0,28,24],3],
  ['strategy','디지털 서비스 전략','design',7,['experiment'],[0,20,0,30,28],3],
  ['capstone','융합 캡스톤 디자인','all',8,['structures'],[20,20,15,24,30],3],
  ['portfolio','커리어 포트폴리오','all',8,[],[5,5,0,20,32],2]
].map(([id,name,track,earliest,prereq,skills,credits])=>({id,name,track,unit:track,earliest,prereq,skills,credits,example:true}));
for(const [unit,t] of Object.entries(TRACKS)) {
  if(['data','ai','web','design'].includes(unit))continue;
  const stages=['기초 탐색','핵심 개념','사례 분석','실무 프로젝트','포트폴리오'];
  stages.forEach((stage,i)=>{
    const skills=[8,8,8,8,8];t.skills.forEach(k=>skills[k]+=18);skills[4]+=i>2?12:0;
    COURSES.push({id:`${unit}-module-${i+1}`,name:`${t.name.replace(/(트랙|학과|전공)$/,'')} ${stage}`,track:t.field,unit,earliest:i+1,prereq:i?[`${unit}-module-${i}`]:[],skills,credits:i===4?2:3,example:true,module:true});
  });
}
export const PROGRAMS = [
  {id:'datacamp',name:'데이터 인사이트 챌린지',type:'프로젝트',track:'data',skills:[5,18,3,5,12],hours:12,desc:'공공 데이터로 분석 리포트 만들기'},
  {id:'aistudy',name:'AI 논문 읽기 스터디',type:'스터디',track:'ai',skills:[5,5,16,0,8],hours:8,desc:'동료와 함께 모델의 원리 이해하기'},
  {id:'hackathon',name:'캠퍼스 웹 해커톤',type:'대회',track:'web',skills:[16,0,0,12,14],hours:16,desc:'팀을 구성해 서비스 프로토타입 완성하기'},
  {id:'uxlab',name:'사용자 경험 리서치 랩',type:'워크숍',track:'design',skills:[0,5,0,16,12],hours:8,desc:'인터뷰부터 인사이트 정리까지'},
  {id:'career',name:'커리어 포트폴리오 클리닉',type:'멘토링',track:'all',skills:[0,0,0,8,16],hours:4,desc:'학습 결과를 나만의 이야기로 정리하기'}
];
for(const [field,f] of Object.entries(FIELDS))if(!['data','ai','web','design'].includes(field)){
 const skills=[3,3,3,3,8];f.skills.forEach(i=>skills[i]+=12);
 PROGRAMS.push({id:`${field}-study`,name:`${f.name} 프로젝트 스터디`,type:'스터디',track:field,skills,hours:12,desc:'주제를 정하고 동료와 함께 결과물 만들기 · 시연 예시'});
}
export const semesterName = s => `${Math.ceil(s/2)}학년 ${s%2 ? 1:2}학기`;
export const gradeValue = g=>({'A+':4.5,A:4,'B+':3.5,B:3,'C+':2.5,C:2,D:1,F:0})[g] ?? 0;
export function activitySemester(date,currentSemester,now=new Date()) {
  const currentYear=now.getFullYear()-(now.getMonth()<2?1:0),entryYear=currentYear-Math.floor((currentSemester-1)/2);
  const year=Number(date.slice(0,4)),month=Number(date.slice(5,7));
  const academicYear=year-(month<3?1:0);
  return (academicYear-entryYear)*2+(month>=3&&month<=8?1:2);
}
export function defaultState() {
  return { version:2, name:'한서연', semester:4, job:'data', track:'auto', secondaryTrack:'auto', homeUnit:'컴퓨터공학부', creditLimit:12, generalCredits:27, interests:['데이터 분석','서비스 기획'], records:[
    {id:'r1',course:'python',grade:'A+',semester:1,hours:42},
    {id:'r2',course:'intro',grade:'A',semester:1,hours:24},
    {id:'r3',course:'math',grade:'B+',semester:1,hours:32},
    {id:'r4',course:'stats',grade:'A',semester:2,hours:38},
    {id:'r5',course:'webintro',grade:'B+',semester:2,hours:30},
    {id:'r6',course:'designintro',grade:'A+',semester:2,hours:22},
    {id:'r7',course:'structures',grade:'B+',semester:3,hours:44},
    {id:'r8',course:'database',grade:'A',semester:3,hours:36},
    {id:'r9',course:'communication',grade:'A',semester:3,hours:18}
  ], activities:[{id:'a1',program:'datacamp',name:'데이터 인사이트 챌린지',hours:12,date:'2026-11-21',skills:[5,18,3,5,12],track:'data'}], savedPlans:[], checked:[] };
}
export function validateState(s) {
  if(!s || s.version!==2 || typeof s.name!=='string' || s.name.length>30 || !JOBS[s.job] || !Number.isInteger(s.semester) || s.semester<1 || s.semester>8 || !['auto',...Object.keys(TRACKS)].includes(s.track) || ![6,9,12,15,18].includes(s.creditLimit) || !Number.isFinite(s.generalCredits) || s.generalCredits<0 || s.generalCredits>130 || !Array.isArray(s.records) || !Array.isArray(s.activities) || !Array.isArray(s.savedPlans) || !Array.isArray(s.checked)) return false;
  if(s.records.length>COURSES.length || s.activities.length>500 || s.savedPlans.length>10) return false;
  const seen = new Set();
  for(const r of s.records) { if(!COURSES.some(c=>c.id===r.course) || seen.has(r.course) || !['A+','A','B+','B','C+','C','D','F'].includes(r.grade) || !Number.isInteger(r.semester) || r.semester<1 || r.semester>s.semester || !Number.isFinite(r.hours) || r.hours<0 || r.hours>1000 || typeof r.id!=='string') return false; seen.add(r.course); }
  for(const a of s.activities) if(typeof a.id!=='string'|| typeof a.name!=='string' || a.name.length>80 || !Number.isFinite(a.hours) || a.hours<0 || a.hours>1000 || !Array.isArray(a.skills) || a.skills.length!==5 || a.skills.some(v=>!Number.isFinite(v)||v<0||v>40) || !['all',...Object.keys(FIELDS)].includes(a.track) || typeof a.date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return false;
  if(s.secondaryTrack!==undefined&&!['auto',...Object.keys(TRACKS)].includes(s.secondaryTrack))return false;
  if(s.homeUnit!==undefined&&(typeof s.homeUnit!=='string'||s.homeUnit.length>80))return false;
  if(s.savedPlans.some(p=>typeof p.id!=='string' || !JOBS[p.job] || !TRACKS[p.primary] || !TRACKS[p.secondary] || !['auto',...Object.keys(TRACKS)].includes(p.track) || ![6,9,12,15,18].includes(p.creditLimit) || typeof p.created!=='string' || !Number.isFinite(Date.parse(p.created)) || typeof p.label!=='string' || p.label.length>100 || !Array.isArray(p.terms) || p.terms.length>8 || !Number.isFinite(p.totalCredits) || p.totalCredits<0 || !Number.isFinite(p.readiness) || p.readiness<0 || p.readiness>100 || !Number.isFinite(p.forecast) || p.forecast<0 || p.forecast>100 || p.terms.some(t=>!Number.isInteger(t.semester) || t.semester<1 || t.semester>8 || !Number.isFinite(t.credits) || t.credits<0 || !Array.isArray(t.courses) || t.courses.length>6 || t.courses.some(id=>!COURSES.some(c=>c.id===id)) || t.program&&!PROGRAMS.some(p=>p.id===t.program)))) return false;
  if(s.checked.some(id=>!COURSES.some(c=>c.id===id))) return false;
  return true;
}
export function analyze(s) {
  let raw = [0,0,0,0,0], hours = Array(Object.keys(FIELDS).length).fill(0), credits=0, gradeSum=0;
  const completed = new Set();
  for(const r of s.records) { const c=COURSES.find(c=>c.id===r.course); if(!c) continue; const g=gradeValue(r.grade); if(g>0) { credits+=c.credits; completed.add(c.id); } gradeSum+=g*c.credits;
    const weight=g/4.5; c.skills.forEach((v,i)=>raw[i]+=v*weight); const idx=Object.keys(FIELDS).indexOf(c.track); if(idx>=0) hours[idx]+=r.hours;
  }
  for(const a of s.activities) {a.skills.forEach((v,i)=>raw[i]+=v);const idx=Object.keys(FIELDS).indexOf(a.track);if(idx>=0)hours[idx]+=a.hours;}
  const scores = raw.map(v=>Math.round(100*(1-Math.exp(-v/145))));
  const target=JOBS[s.job].target;
  const gaps=target.map((v,i)=>Math.max(0,v-scores[i]));
  const readiness=Math.round(target.reduce((sum,v,i)=>sum+Math.min(1,scores[i]/v),0)/5*100);
  const strongest=scores.indexOf(Math.max(...scores));
  const need=gaps.indexOf(Math.max(...gaps));
  const totalCourseCredits=s.records.reduce((sum,r)=>sum+(COURSES.find(c=>c.id===r.course)?.credits||0),0);
  const tracks=Object.entries(TRACKS).map(([id,t])=>({id,...t,fit:Math.min(98,Math.round(t.skills.reduce((sum,i)=>sum+scores[i],0)/2*.55+(JOBS[s.job].tracks.includes(id)?37:15))),priority:t.skills.reduce((sum,i)=>sum+gaps[i],0)})).sort((a,b)=>b.fit-a.fit);
  return {scores,target,gaps,readiness,strongest,need,hours,credits:credits+s.generalCredits,majorCredits:credits,gpa:totalCourseCredits?gradeSum/totalCourseCredits:0,completed,tracks,totalHours:s.records.reduce((sum,r)=>sum+r.hours,0)+s.activities.reduce((sum,a)=>sum+a.hours,0)};
}
export function recommend(s) {
  const a=analyze(s), job=JOBS[s.job];
  const primary=s.track==='auto'?job.tracks[0]:s.track;
  const requested=s.secondaryTrack||'auto';
  const secondary=requested!=='auto'&&requested!==primary?requested:job.tracks.find(t=>t!==primary)||Object.keys(TRACKS).find(t=>t!==primary);
  const preferred=[primary,secondary],fields=preferred.map(id=>TRACKS[id].field);
  const wanted=new Set(COURSES.filter(c=>(preferred.includes(c.unit)||c.track==='all')&&!a.completed.has(c.id)).map(c=>c.id));
  function includePrereq(id) {const c=COURSES.find(c=>c.id===id);for(const p of c.prereq)if(!a.completed.has(p)&&!wanted.has(p)){wanted.add(p);includePrereq(p);}}
  [...wanted].forEach(includePrereq);
  const done=new Set(a.completed), terms=[],usedPrograms=new Set(s.activities.map(a=>a.program));
  for(let sem=s.semester;sem<=8;sem++) {
    const available=COURSES.filter(c=>wanted.has(c.id)&&!done.has(c.id)&&c.earliest<=sem&&c.prereq.every(p=>done.has(p)));
    available.sort((x,y)=>{
      const priority=c=>c.skills.reduce((sum,v,i)=>sum+v*a.gaps[i],0)+(c.unit===primary?500:0)+(COURSES.some(d=>wanted.has(d.id)&&d.prereq.includes(c.id))?1200:0);
      return priority(y)-priority(x);
    });
    let used=0;const selected=[];
    for(const c of available)if(used+c.credits<=s.creditLimit){selected.push(c);used+=c.credits;}
    selected.forEach(c=>done.add(c.id));
    const programs=PROGRAMS.filter(p=>!usedPrograms.has(p.id)&&(fields.includes(p.track)||p.track==='all')).sort((x,y)=>y.skills.reduce((sum,v,i)=>sum+v*a.gaps[i],0)-x.skills.reduce((sum,v,i)=>sum+v*a.gaps[i],0));
    const program=programs[0]?.id;if(program)usedPrograms.add(program);
    terms.push({semester:sem,credits:used,courses:selected.map(c=>c.id),...(program?{program}:{})});
  }
  const remaining=[...wanted].filter(id=>!done.has(id));
  return {primary,secondary:preferred[1],terms,remaining,totalCredits:terms.reduce((sum,t)=>sum+t.credits,0)};
}
export function projected(s,plan) {
  const copy=JSON.parse(JSON.stringify(s));
  const seen=new Set(copy.records.filter(r=>r.grade!=='F').map(r=>r.course));
  for(const t of plan.terms)for(const id of t.courses)if(!seen.has(id)) {copy.records=copy.records.filter(r=>r.course!==id);copy.records.push({id:`p-${id}`,course:id,grade:'B+',semester:t.semester,hours:30});seen.add(id);}
  return analyze(copy);
}
