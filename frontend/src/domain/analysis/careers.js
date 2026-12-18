// HAR exploratory career examples and target weights, not official HSU assessments.
const definitions=[
 ['culture','문화콘텐츠 기획자','Content Planner',['historycontent','englishcontent'],[85,65,70,95,85],'문화와 이야기를 새로운 콘텐츠로 연결하는 사람'],
 ['archive','지식정보·아카이브 전문가','Information Specialist',['knowledge','digitalhuman'],[90,85,80,65,80],'정보의 가치를 발견하고 사람들이 활용하도록 돕는 사람'],
 ['language','언어·교육 전문가','Language Educator',['koreaneducation','englishlanguage'],[95,70,65,80,95],'언어와 문화의 이해로 배움과 소통을 연결하는 사람'],
 ['global','글로벌 비즈니스 담당자','Global Business',['globalbusiness','trade'],[80,80,70,75,95],'시장을 이해하고 세계를 연결하는 비즈니스 파트너'],
 ['finance','금융·재무 분석가','Financial Analyst',['finance','accounting'],[90,95,85,65,75],'숫자와 시장의 흐름으로 합리적인 결정을 돕는 사람'],
 ['management','경영·마케팅 기획자','Business Planner',['management','businessanalytics'],[80,85,75,90,90],'고객과 조직을 이해하고 성장 전략을 설계하는 사람'],
 ['public','행정·정책 전문가','Public Policy',['public','law'],[90,90,65,80,90],'사회의 문제를 읽고 더 나은 공공서비스를 만드는 사람'],
 ['urban','도시·부동산 기획자','Urban Planner',['urban','realestate'],[90,90,85,85,85],'사람의 삶을 이해하고 도시와 공간의 미래를 설계하는 사람'],
 ['fashion','패션 디자이너·MD','Fashion Designer / MD',['fashiondesign','fashionmarketing'],[80,70,90,95,85],'감각과 시장의 이해로 새로운 패션의 가치를 만드는 사람'],
 ['visual','브랜드·영상 디자이너','Visual Designer',['visualdesign','animation'],[80,70,95,95,85],'시각적 언어로 브랜드와 이야기의 경험을 만드는 사람'],
 ['spatial','공간·전시 디자이너','Spatial Designer',['interior','vmd'],[85,80,90,95,85],'사람의 움직임을 읽고 공간의 경험을 설계하는 사람'],
 ['game','게임·실감미디어 개발자','Game / XR Developer',['vr','gamegraphic'],[85,85,95,90,85],'기술과 창의성으로 몰입하는 가상 경험을 만드는 사람'],
 ['electronics','전자·반도체 엔지니어','Electronics Engineer',['electronics','semiconductor'],[95,95,95,65,80],'회로와 시스템으로 기술의 기반을 만드는 사람'],
 ['robot','로봇·기계 설계 엔지니어','Robotics Engineer',['robotics','mechanical'],[95,95,95,80,85],'설계와 제어로 움직이는 기술을 구현하는 사람'],
 ['industrial','산업·스마트제조 전문가','Industrial Engineer',['industrial','industrialdata'],[90,95,90,75,85],'데이터와 시스템의 이해로 산업의 효율을 높이는 사람'],
 ['arts','예술 창작·공연 전문가','Artist / Performer',['westernart','moderndance'],[85,65,95,95,85],'자신만의 표현으로 새로운 작품과 무대를 만드는 사람'],
 ['entrepreneur','창업가·사업개발자','Entrepreneur',['management','entrepreneur'],[80,85,75,95,95],'새로운 문제와 기회를 발견하고 사업의 가능성을 검증하는 사람']
];
export const CAREERS=Object.fromEntries(definitions.map(([id,name,english,tracks,target,description])=>[id,{name,english,tracks,target,description}]));
