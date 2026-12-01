import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COURSES,JOBS,TRACKS,activitySemester,defaultState,validateState,analyze,recommend,projected} from '../dist/engine.js';
import {COLLEGES,FIELDS} from '../dist/catalog.js';

test('demo data validates and credit/GPA calculations match the records',()=>{
 const s=defaultState(),a=analyze(s);
 assert.equal(validateState(s),true);assert.equal(a.credits,54);assert.equal(a.majorCredits,27);
 assert.equal(a.completed.size,9);assert.equal(a.totalHours,298);
 assert.ok(Math.abs(a.gpa-35.5/9)<1e-10);
});
test('every job, track, semester and credit cap preserves scheduling invariants',()=>{
 for(const job of Object.keys(JOBS))for(const track of ['auto',...Object.keys(TRACKS)])for(const semester of [1,4,7,8])for(const creditLimit of [6,9,12,15,18]){
  const s={...defaultState(),job,track,semester,creditLimit};s.records=s.records.filter(r=>r.semester<semester);
  const a=analyze(s),p=recommend(s),done=new Set(a.completed),programs=new Set(s.activities.map(a=>a.program));
  assert.equal(p.terms.length,9-semester);
  for(const t of p.terms){
   let sum=0;for(const id of t.courses){const c=COURSES.find(c=>c.id===id);assert.ok(!done.has(id),'must not recommend completed/duplicate course');assert.ok(c.prereq.every(id=>done.has(id)),'prerequisites must be from earlier semesters');assert.ok(c.earliest<=t.semester,'must respect earliest available semester');sum+=c.credits;}
   assert.equal(sum,t.credits);assert.ok(sum<=creditLimit);t.courses.forEach(id=>done.add(id));
   if(t.program){assert.ok(!programs.has(t.program),'no completed or duplicate programs');programs.add(t.program);}
  }
  assert.equal(p.totalCredits,p.terms.reduce((s,t)=>s+t.credits,0));
  assert.ok(projected(s,p).readiness>=a.readiness);
 }
});
test('new records improve related scores and remove courses from future plans',()=>{
 const s=defaultState(),before=analyze(s),old=recommend(s);assert.ok(old.terms.some(t=>t.courses.includes('analysis')));
 s.records.push({id:'new',course:'analysis',grade:'A',semester:4,hours:30});const after=analyze(s),plan=recommend(s);
 assert.ok(after.scores[1]>before.scores[1]);assert.equal(after.credits,before.credits+3);assert.equal(plan.terms.some(t=>t.courses.includes('analysis')),false);
});
test('failed courses award no credit or competency and can be rescheduled',()=>{
 const s=defaultState();s.records.find(r=>r.course==='python').grade='F';const a=analyze(s),p=recommend(s);
 assert.equal(a.completed.has('python'),false);assert.equal(a.credits,51);assert.ok(p.terms.flatMap(t=>t.courses).includes('python'));
});
test('empty histories yield finite scores and valid plans',()=>{
 const s={...defaultState(),records:[],activities:[],generalCredits:0};const a=analyze(s);assert.equal(a.gpa,0);assert.equal(a.readiness,0);assert.equal(a.totalHours,0);assert.deepEqual(a.scores,[0,0,0,0,0]);assert.ok(recommend(s).totalCredits>0);
});
test('import rejects corrupt, duplicate and unsafe domain records',()=>{
 for(const mutate of [s=>s.records.push({...s.records[0]}),s=>s.records[0].hours=-1,s=>s.records[0].course='unknown',s=>s.activities[0].skills=[NaN,0,0,0,0],s=>s.job='invalid',s=>s.semester=0,s=>s.records[0].semester=8,s=>s.savedPlans=[{id:'bad',job:'data'}],s=>s.checked=['unknown']]){const s=defaultState();mutate(s);assert.equal(validateState(s),false);}
});
test('limited final semester exposes unplaced courses instead of violating prerequisites',()=>{
 const s={...defaultState(),semester:8,creditLimit:6,records:[]},p=recommend(s);
 assert.ok(p.remaining.length>0);assert.equal(p.terms.length,1);assert.ok(p.terms[0].credits<=6);
});
test('valid saved plan survives an export and import round trip',()=>{
 const s=defaultState(),p=recommend(s);s.savedPlans.push({...p,id:'saved',job:s.job,track:s.track,creditLimit:s.creditLimit,created:new Date().toISOString(),label:'테스트',readiness:analyze(s).readiness,forecast:projected(s,p).readiness});assert.equal(validateState(JSON.parse(JSON.stringify(s))),true);
});
test('activities follow academic semesters including the winter boundary',()=>{
 const now=new Date(2026,11,1);assert.equal(activitySemester('2026-11-21',4,now),4);assert.equal(activitySemester('2026-05-12',4,now),3);assert.equal(activitySemester('2027-01-15',4,now),4);assert.equal(activitySemester('2025-09-01',4,now),2);
});
test('official catalog includes all 40 tracks, separate unit types, and valid curriculum references',()=>{
 assert.equal(Object.values(TRACKS).filter(t=>t.kind==='트랙').length,40);
 assert.equal(Object.values(TRACKS).filter(t=>t.kind==='전공').length,5);
 assert.equal(Object.values(TRACKS).filter(t=>t.kind==='학과').length,21);
 assert.equal(Object.keys(TRACKS).length,66);assert.equal(COLLEGES.length,7);
 assert.equal(new Set(Object.values(TRACKS).map(t=>t.name)).size,66);
 for(const t of Object.values(TRACKS))assert.ok(FIELDS[t.field]);
 for(const c of COURSES){assert.ok(c.track==='all'||FIELDS[c.track]);assert.ok(c.unit==='all'||TRACKS[c.unit]);assert.ok(c.example);for(const p of c.prereq)assert.ok(COURSES.some(c=>c.id===p));}
 for(const j of Object.values(JOBS))for(const id of j.tracks)assert.ok(TRACKS[id]);
});
test('chosen cross-college secondary track changes roadmap without duplicate units',()=>{
 const s={...defaultState(),track:'historycontent',secondaryTrack:'robotics'};const p=recommend(s);
 assert.equal(p.primary,'historycontent');assert.equal(p.secondary,'robotics');
 assert.ok(p.terms.flatMap(t=>t.courses).some(id=>COURSES.find(c=>c.id===id).unit==='historycontent'));
 assert.ok(p.terms.flatMap(t=>t.courses).some(id=>COURSES.find(c=>c.id===id).unit==='robotics'));
 s.secondaryTrack=s.track;assert.notEqual(recommend(s).primary,recommend(s).secondary);
});
