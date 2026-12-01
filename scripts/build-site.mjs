import {readFile,writeFile,readdir,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dist=new URL('../dist/',import.meta.url);
const parts=[];
for(const name of ['official-data.js','legacy-data.js','catalog.js','careers.js','school-reader.js','engine.js','academic.js','school-import.js','app.js']){
 let code=await readFile(new URL(name,dist),'utf8');
 code=code.replace(/^import .*?;\s*$/gm,'').replace(/^export \{[^\n]+\} from [^\n]+\n?/gm,'').replace(/\bexport (?=(?:const|let|function|class)\b)/g,'');
 parts.push(code);
}
const js=parts.join('\n');
const css=(await readFile(new URL('styles.css',dist),'utf8'))+'\n'+(await readFile(new URL('academic.css',dist),'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const jsName=`har-${hash(js)}.js`,cssName=`har-${hash(css)}.css`;
for(const file of await readdir(dist))if(/^har-[a-f0-9]{12}\.(js|css)$/.test(file)&&![jsName,cssName].includes(file))await unlink(new URL(file,dist));
await writeFile(new URL(jsName,dist),js);await writeFile(new URL(cssName,dist),css);
let html=await readFile(new URL('index.html',dist),'utf8');
html=html.replace(/[ \t]*<link rel="stylesheet"[^>]*>[ \t]*\r?\n?/g,'').replace(/<script type="module" src="[^"]+"><\/script>/,`<link rel="stylesheet" href="${cssName}">\n  <script type="module" src="${jsName}"></script>`);
html=html.replace('%23597661','%230068b5').replace('content="#55677a"','content="#0068b5"');
await writeFile(new URL('index.html',dist),html);
console.log(JSON.stringify({js:jsName,css:cssName}));
