import {OFFICIAL} from './official-data.js';
// Official names and affiliations: 2026-1 HSU Academic Guide, p.13 (PDF p.15),
// names as of 2026-01-20. Future Plus departments: official college page.
// Keywords, field mapping and learning modules are HAR prototype interpretations.
export const CATALOG = {year:2026,verified:'2026-12-01',basis:'2026-1학기 학업이수가이드 · 트랙명 2026.01.20 기준',guide:'https://www.hansung.ac.kr/bbs/hansung/2127/60429/download.do',policy:'https://www.hansung.ac.kr/hansung/6213/subview.do',future:'https://www.hansung.ac.kr/hansung/6088/subview.do',upcoming:'https://enter.hansung.ac.kr/api/file/get?path=board%2F%2F8e72d83c-bbb6-4d92-8754-7e97d6949483.pdf'};
export const FIELDS = {
 data:{name:'데이터·통계',color:'#5f7389',skills:[1,2],icon:'chart'},
 ai:{name:'AI·수학',color:'#9b87ae',skills:[0,2],icon:'sparkles'},
 web:{name:'소프트웨어',color:'#829bb1',skills:[0,2],icon:'code'},
 design:{name:'기획·디자인',color:'#d4a76a',skills:[2,3],icon:'layers'},
 human:{name:'인문·콘텐츠',color:'#b18480',skills:[0,3],icon:'book'},
 business:{name:'사회·비즈니스',color:'#7b9f9c',skills:[1,4],icon:'briefcase'},
 engineering:{name:'공학·제조',color:'#7f93b6',skills:[1,2],icon:'code'},
 arts:{name:'예술·표현',color:'#ba8ea7',skills:[2,3],icon:'leaf'},
 global:{name:'언어·글로벌',color:'#b1a46e',skills:[0,4],icon:'book'},
 life:{name:'서비스·창업',color:'#4e8dd0',skills:[3,4],icon:'sparkles'}
};
const groups=[
 ['크리에이티브인문예술대학','크리에이티브인문학부','human',[
  ['englishcontent','영미문화콘텐츠트랙','영미문화·글로벌 콘텐츠·문화기획','global'],
  ['englishlanguage','영미언어정보트랙','언어정보·영어·국제소통','global'],
  ['koreaneducation','한국어교육트랙','한국어·교육·언어문화','global'],
  ['historycuration','역사문화큐레이션트랙','역사·문화유산·전시'],
  ['historycontent','역사콘텐츠트랙','역사·스토리텔링·문화콘텐츠'],
  ['knowledge','지식정보문화트랙','도서관·정보서비스·문화'],
  ['digitalhuman','디지털인문정보학트랙','인문학·디지털 아카이브·정보','data']]],
 ['크리에이티브인문예술대학','예술학부','arts',[
  ['orientalart','동양화전공','동양화·창작·시각예술'],['westernart','서양화전공','회화·창작·시각예술'],['koreandance','한국무용전공','한국무용·공연·표현'],['moderndance','현대무용전공','현대무용·공연·창작'],['ballet','발레전공','발레·공연·신체표현']]],
 ['미래융합사회과학대학','사회과학부','business',[
  ['trade','국제무역트랙','무역·물류·국제거래'],['globalbusiness','글로벌비즈니스트랙','글로벌 경영·해외사업'],['economic','기업·경제분석트랙','경제·기업분석·정책'],['finance','경제금융투자트랙','금융·투자·경제'],['public','공공행정트랙','행정·공공서비스·조직'],['law','법&정책트랙','법·정책·공공문제'],['realestate','부동산트랙','부동산·자산·개발'],['urban','스마트도시·교통계획트랙','도시·교통·공간계획','engineering'],['management','기업경영트랙','경영·마케팅·조직'],['businessanalytics','비즈니스애널리틱스트랙','비즈니스·데이터·의사결정','data'],['accounting','회계·재무경영트랙','회계·재무·경영관리']]],
 ['디자인대학','글로벌패션산업학부','design',[
  ['fashionmarketing','패션마케팅트랙','패션·브랜드·마케팅','business'],['fashiondesign','패션디자인트랙','의복·패션·디자인'],['fashioncreative','패션크리에이티브디렉션트랙','패션·스타일링·콘텐츠']]],
 ['디자인대학','ICT디자인학부','design',[
  ['media','미디어디자인트랙','디지털미디어·커뮤니케이션'],['animation','영상·애니메이션디자인트랙','영상·애니메이션·스토리'],['visualdesign','시각디자인트랙','브랜딩·타이포그래피·시각표현'],['interior','인테리어디자인트랙','공간·실내·사용경험'],['vmd','VMD·전시디자인트랙','전시·공간연출·브랜드'],['gamegraphic','게임그래픽디자인트랙','게임·캐릭터·그래픽'],['design','UX/UI디자인트랙','사용자 경험·인터페이스·리서치']]],
 ['디자인대학','뷰티디자인매니지먼트학과','life',[
  ['beautymanagement','뷰티디자인매니지먼트학과','뷰티·디자인·매니지먼트']]],
 ['IT공과대학','컴퓨터공학부','web',[
  ['mobile','모바일소프트웨어트랙','모바일·앱·소프트웨어'],['data','빅데이터트랙','빅데이터·통계·데이터 분석','data'],['vr','디지털콘텐츠·가상현실트랙','실감미디어·게임·가상현실'],['web','웹공학트랙','웹·서비스 개발·소프트웨어']]],
 ['IT공과대학','기계전자공학부','engineering',[
  ['electronics','전자트랙','전자회로·통신·임베디드'],['semiconductor','시스템반도체트랙','반도체·디지털회로·시스템'],['mechanical','기계시스템디자인트랙','기계·설계·시스템'],['robotics','AI로봇융합트랙','로봇·제어·인공지능']]],
 ['IT공과대학','산업시스템공학부','engineering',[
  ['industrial','산업공학트랙','시스템·최적화·생산관리'],['industrialdata','응용산업데이터공학트랙','산업 데이터·분석·스마트제조','data']]],
 ['창의융합대학','문학문화콘텐츠학과','human',[
  ['literature','문학문화콘텐츠학과','문학·문화콘텐츠·스토리텔링']]],
 ['창의융합대학','AI응용학과','ai',[
  ['ai','AI응용학과','인공지능·머신러닝·응용']]],
 ['창의융합대학','융합보안학과','web',[
  ['security','융합보안학과','정보보안·보안기술·융합']]],
 ['창의융합대학','미래모빌리티학과','engineering',[
  ['mobility','미래모빌리티학과','모빌리티·자율주행·시스템']]],
 ['창의융합대학','상상력인재학부','life',[
  ['selfdesigned','자기설계전공트랙','자기설계·융합전공·학업설계']]],
 ['창의융합대학','창업트랙','life',[
  ['entrepreneur','창업트랙','창업·비즈니스모델·사업검증']]],
 ['글로벌인재대학','외국인 유학생 전담 학과','global',[
  ['globalkorean','한국언어문화교육학과','한국어·문화·교육'],['globalkbusiness','글로벌K비즈니스학과','K비즈니스·글로벌 경영','business'],['globalentertain','영상엔터테인먼트학과','영상·엔터테인먼트·콘텐츠','human'],['globalfashion','패션뷰티크리에이션학과','패션·뷰티·크리에이션','design'],['globalsw','SW융합학과','소프트웨어·융합','web'],['globalventure','글로벌벤처창업학과','글로벌·벤처·창업','life']]],
 ['미래플러스대학','성인학습자·재직자 전담 학과','life',[
  ['futurepublic','융합행정학과','융합행정·공공서비스','business'],['futurehotel','호텔외식경영학과','호텔·외식·경영','business'],['futurebeauty','뷰티디자인학과','뷰티·실무·디자인','design'],['futureconsult','비즈니스컨설팅학과','비즈니스·컨설팅','business'],['futureict','ICT융합디자인학과','ICT·융합디자인','design'],['futureai','AI·소프트웨어학과','AI·소프트웨어','ai']]],
 ['미래플러스대학','계약학과','life',[
  ['contractbeauty','뷰티매니지먼트학과','뷰티·경영·계약학과'],['contractcontent','디지털콘텐츠디자인학과','디지털콘텐츠·디자인·계약학과','design'],['contractinterior','인테리어디자인학과','실내공간·디자인·계약학과','design'],['contractmanufacturing','스마트제조혁신컨설팅학과','스마트제조·혁신·컨설팅','engineering']]]
];
export const TRACKS = Object.fromEntries(groups.flatMap(([college,faculty,field,entries])=>entries.map(([id,name,keywords,override])=>{
 const f=override||field,kind=name.endsWith('트랙')?'트랙':name.endsWith('전공')?'전공':'학과';
 const special=college==='글로벌인재대학'?'외국인 유학생 전담':college==='미래플러스대학'?faculty:'';
 const note=id==='entrepreneur'?'2026학년도 신설 · 2트랙으로만 선택 가능':id==='selfdesigned'?'자기설계전공 운영 절차와 승인 기준 확인 필요':special?`${special} · 일반 트랙 교차선택 대상으로 단정할 수 없어요`:'제1트랙은 소속 모집단위, 제2트랙은 교차선택 조건을 확인해 주세요';
 return [id,{name,college,faculty,kind,keywords,field:f,skills:FIELDS[f].skills,icon:FIELDS[f].icon,color:FIELDS[f].color,type:keywords.split('·').slice(0,2).join(' · '),desc:`${keywords} 분야의 배움을 탐색해요.`,note,special,source:college==='미래플러스대학'?CATALOG.future:CATALOG.guide,secondOnly:id==='entrepreneur'}];
})));
for(const [id,t] of Object.entries(OFFICIAL.extraUnits))TRACKS[id]={...t,skills:FIELDS[t.field].skills,color:FIELDS[t.field].color,icon:FIELDS[t.field].icon};
for(const [id,t] of Object.entries(TRACKS)){
 t.data=OFFICIAL.units[id];t.source=t.data?.sources.intro?.[0]?.url||t.data?.sources.curriculum?.[0]?.url||t.source;
}
export const COLLEGES=[...new Set(Object.values(TRACKS).map(t=>t.college))];
export const FACULTIES=[...new Set(Object.values(TRACKS).filter(t=>!t.special).map(t=>t.faculty))];
export function trackOptions(selected,includeAuto=true){return `${includeAuto?`<option value="auto" ${selected==='auto'?'selected':''}>직무에 따라 추천</option>`:''}${COLLEGES.map(college=>`<optgroup label="${college}">${Object.entries(TRACKS).filter(([id,t])=>t.college===college).map(([id,t])=>`<option value="${id}" ${selected===id?'selected':''}>${t.name}${t.special?' · 별도 대상':t.legacy?' · 기존 자료':''}</option>`).join('')}</optgroup>`).join('')}`;}
