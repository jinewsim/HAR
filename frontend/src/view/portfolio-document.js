// 밖으로 보내는 문서. 파일 하나로 열리고, 그대로 인쇄하면 A4가 된다.
const ENTITY = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ENTITY[c]);
/* 쪽 아래에 적는 이름은 CSS 안에 들어간다. 글자와 숫자가 아니면 모두 번호로 바꾼다. */
const cssText = (value) =>
  `"${String(value).replace(/[^\p{L}\p{N} ]/gu, (c) => `\\${c.codePointAt(0).toString(16)} `)}"`;

const CDN = "https://cdn.jsdelivr.net/gh/",
  SUIT = `${CDN}sun-typeface/SUIT@2/fonts/static/woff2/SUIT-`,
  LATIN = `${CDN}orioncactus/pretendard@v1.3.9/packages/pretendard-std/dist/web/static/woff2/PretendardStd-`;
/* 한글은 SUIT, 영문과 숫자는 Pretendard. 화면과 같은 짝이다. */
const FONTS = [
  [500, "Medium", "Medium"],
  [700, "Bold", "SemiBold"],
  [800, "ExtraBold", "Bold"],
]
  .flatMap(([weight, ko, en]) => [
    ["SUIT", ko, SUIT, "U+00B7,U+1100-11FF,U+3000-318F,U+AC00-D7AF", weight],
    ["Pretendard", en, LATIN, "U+0020-007E", weight],
  ])
  .map(
    ([name, style, url, range, weight]) =>
      `@font-face{font-family:HAR;font-weight:${weight};font-display:swap;src:local("${name} ${style}"),local("${name}-${style}"),url("${url}${style}.woff2") format("woff2");unicode-range:${range}}`,
  )
  .join("");

const css = (footer) => `${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#05163d;--sub:#4b5a78;--ter:#5e6b87;--brand:#1f4fd1;--line:#d5dce8;--fine:#e6eaf2}
html{-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{background:#fff;color:var(--ink);font:500 14px/24px HAR,SUIT,Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;letter-spacing:-.01em;word-break:keep-all;overflow-wrap:anywhere}
main{width:min(650px,100% - 40px);margin:64px auto 56px}
small{font-size:12px;line-height:18px;letter-spacing:0;color:var(--sub)}
a{color:var(--brand);text-underline-offset:2px}
ul,ol{list-style:none}
.top{display:flex;justify-content:space-between;gap:16px}
h1{margin-top:36px;font-size:44px;font-weight:800;line-height:54px;letter-spacing:-.03em}
.goal{margin-top:8px;font-size:20px;line-height:32px;white-space:pre-line}
.goal.long{font-size:15px;line-height:26px}
.mail{display:inline-block;margin-top:8px;line-height:22px}
.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 20px;margin-top:30px;padding:16px 0 32px;border-top:2px solid var(--ink)}
dt{font-size:12px;line-height:18px;letter-spacing:0;color:var(--sub)}
dd{font-weight:700;line-height:22px}
dt+dd{margin-top:4px}
section{display:grid;grid-template-columns:104px minmax(0,1fr);padding:26px 0 30px;border-top:1px solid var(--line)}
h2{font-size:14px;font-weight:700;line-height:22px}
h3{font-size:15px;font-weight:700;line-height:22px}
.head{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.head>span{flex:none;font-size:13px;line-height:20px;color:var(--sub)}
.text{white-space:pre-line}
.gpa .head>span{font-size:15px;font-weight:700;color:var(--ink)}
.years{display:grid;grid-template-columns:repeat(4,1fr)}
.years li{position:relative;padding:28px 14px 0 0}
.years li::before{position:absolute;z-index:1;top:6px;left:0;width:10px;height:10px;border:1.5px solid var(--brand);border-radius:50%;background:var(--brand);content:""}
.years li::after{position:absolute;top:10px;left:5px;width:100%;border-top:2px solid var(--brand);content:""}
.years .now::before{top:5px;left:-1px;width:12px;height:12px}
.years .now::after,.years .next::after{border-top:1.5px dashed var(--ter)}
.years .next::before{border-color:var(--ter);background:#fff}
.years li:last-child::after{width:calc(100% - 5px)}
.years small{margin-left:6px;color:var(--brand)}
.years p{margin-top:4px;font-size:13px;line-height:20px;color:var(--sub)}
.years b+p,.years small+p{margin-top:6px}
.acts li+li{margin-top:22px}
.acts .text{margin-top:6px}
.acts small{display:block;margin-top:2px;color:var(--ter)}
.acts .link{margin-top:4px;word-break:break-all}
.group+.group{margin-top:24px}
.group ul{columns:2;column-gap:28px;margin-top:8px}
.group li{display:flex;align-items:baseline;gap:8px;padding:3px 0;font-size:13px;line-height:20px;break-inside:avoid}
.group li span{flex:1;min-width:0}
.group li small{flex:none;line-height:20px;color:var(--ter)}
.group li b{flex:none;width:24px;text-align:right}
table{width:100%;margin-top:12px;border-collapse:collapse;font-size:13px;line-height:20px}
td{padding:8px 0;border-bottom:1px solid var(--fine);vertical-align:top}
tr:first-child td{padding-top:0}
tr:last-child td{border:0;padding-bottom:0}
td+td{width:130px;padding-left:12px;text-align:right;white-space:nowrap;color:var(--sub)}
td:last-child{width:92px;font-weight:700;color:var(--ink)}
.note{margin-top:8px;padding-top:16px;border-top:1px solid var(--line);font-size:11px;line-height:16px;letter-spacing:0;color:var(--ter)}
@media screen and (max-width:600px){
main{margin:32px auto}
h1{margin-top:24px;font-size:34px;line-height:44px}
.facts,.years{grid-template-columns:1fr 1fr}
section{display:block}
section>div,section>ul,section>ol,section>p{margin-top:12px}
.years{grid-template-columns:1fr}
.years li{padding:0 0 16px 24px}
.years li::after,.years li:last-child::after{top:11px;left:4px;width:0;height:100%;border:0;border-left:2px solid var(--brand)}
.years .now::after,.years .next::after{border-left:1.5px dashed var(--ter)}
.years li:last-child::after{height:calc(100% - 12px)}
.group ul{columns:1}
td+td{width:auto}
}
@page{size:A4;margin:17mm 19mm 20mm;font:500 11px/16px HAR,SUIT,Pretendard,sans-serif;color:#5e6b87;
@bottom-left{content:${footer};white-space:nowrap}
@bottom-right{content:counter(page) " / " counter(pages)}}
@media print{
main{width:auto;margin:0}
h2,h3,.head{break-after:avoid}
.acts li,.group,.years,.short,tr,.note{break-inside:avoid}
p{orphans:2;widows:2}
.record{break-before:page}
}`;

const section = (name, body, kind = "") =>
  body &&
  `<section${kind ? ` class="${kind}"` : ""}><h2>${name}</h2>${body}</section>`;
const head = (name, value) =>
  `<div class="head"><h3>${esc(name)}</h3><span>${esc(value)}</span></div>`;
const years = (list) =>
  list &&
  `<ol class="years">${list
    .map(
      (y) =>
        `<li class="${y.now ? "now" : y.past ? "" : "next"}"><b>${y.year}학년</b>${y.now ? "<small>재학 중</small>" : ""}${y.goals.map((g) => `<p>${esc(g)}</p>`).join("")}</li>`,
    )
    .join("")}</ol>`;
const activities = (list) =>
  list.length > 0 &&
  `<ul class="acts">${list
    .map(
      (a) =>
        `<li>${head(a.name, a.month)}${a.kind ? `<small>${esc(a.kind)}</small>` : ""}${a.learned ? `<p class="text">${esc(a.learned)}</p>` : ""}${a.link ? `<small class="link">결과물 <a href="${esc(a.link)}">${esc(a.link.replace(/^https:\/\//, "").replace(/\/$/, ""))}</a></small>` : ""}</li>`,
    )
    .join("")}</ul>`;
const courses = (groups) =>
  groups.length > 0 &&
  `<div>${groups
    .map(
      (g) =>
        `<div class="group">${head(g.name, `${g.credits}학점`)}<ul>${g.rows
          .map(
            (r) =>
              `<li><span>${esc(r.name)}</span><small>${esc(r.when)}</small>${r.grade ? `<b>${esc(r.grade)}</b>` : ""}</li>`,
          )
          .join("")}</ul></div>`,
    )
    .join("")}</div>`;
const table = (name, value, rows) =>
  `<div>${head(name, value)}<table>${rows
    .map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`)
    .join("")}</table></div>`;

export const portfolioTitle = (doc) => `${doc.name} 학업·진로 포트폴리오`;
export function portfolioHtml(doc) {
  // 1쪽에는 사람을, 2쪽부터는 이수 기록을 둔다. 앞쪽이 거의 비었으면 이어서 적는다.
  const person = [
      section("학년별 목표", years(doc.years)),
      section("활동", activities(doc.activities)),
      section(
        "돌아보기",
        doc.reflection && `<p class="text">${esc(doc.reflection)}</p>`,
      ),
    ].filter(Boolean),
    record = !doc.first && person.length > 1 ? "record" : "";
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(portfolioTitle(doc))}</title><style>${css(cssText(`${doc.name} · 학업·진로 포트폴리오`))}</style></head><body><main>
<header><div class="top"><small>학업·진로 포트폴리오</small><small>${esc(doc.date)}</small></div>
<h1>${esc(doc.name)}</h1>${doc.goal ? `<p class="goal${doc.goal.length > 90 ? " long" : ""}">${esc(doc.goal)}</p>` : ""}${doc.email ? `<a class="mail" href="mailto:${esc(encodeURIComponent(doc.email).replace("%40", "@"))}">${esc(doc.email)}</a>` : ""}
<dl class="facts">${doc.facts.map((f) => `<div><dt>${esc(f.name)}</dt>${f.values.map((v) => `<dd>${esc(v)}</dd>`).join("")}</div>`).join("")}</dl></header>
${[
  ...person,
  section("교과", courses(doc.courses), record),
  section(
    "성적",
    doc.gpa && head("평균 평점", `${doc.gpa} / 4.5`),
    "short gpa",
  ),
  section(
    "비교과 포인트",
    doc.points && table("인정된 포인트", doc.points.total, doc.points.rows),
  ),
  section(
    "졸업요건",
    doc.graduation &&
      table("이수 현황", doc.graduation.basis, doc.graduation.rows),
    "short",
  ),
]
  .filter(Boolean)
  .join("\n")}
<p class="note">학생이 HAR에 남긴 기록을 정리한 문서입니다. 학교가 발급한 성적증명서나 졸업 판정을 대신하지 않습니다.</p>
</main></body></html>`;
}

/* 보이지 않는 틀에 문서를 그려 인쇄 창을 연다. 앱 화면은 인쇄되지 않는다. */
export async function printPortfolio(doc) {
  document.getElementById("har-print")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "har-print";
  frame.title = "인쇄할 문서";
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // 글꼴과 줄 나눔을 실제 폭으로 계산하도록 크기를 준다.
  frame.style.cssText =
    "position:fixed;top:0;left:-10000px;width:794px;height:1123px;border:0";
  frame.srcdoc = portfolioHtml(doc);
  await new Promise((done) => {
    frame.onload = done;
    document.body.append(frame);
  });
  const page = frame.contentWindow;
  // 글꼴을 받지 못하는 곳에서도 인쇄는 되어야 한다.
  await Promise.race([
    page.document.fonts.ready,
    new Promise((done) => setTimeout(done, 3000)),
  ]);
  // 저장할 파일 이름은 앱의 제목에서 온다.
  const before = document.title;
  document.title = portfolioTitle(doc);
  page.addEventListener(
    "afterprint",
    () => {
      document.title = before;
    },
    { once: true },
  );
  page.focus();
  page.print();
}
