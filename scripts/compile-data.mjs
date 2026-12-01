import {readFile,writeFile} from 'node:fs/promises';
const data=JSON.parse(await readFile(new URL('../data/hansung-official.json',import.meta.url),'utf8'));
await writeFile(new URL('../dist/official-data.js',import.meta.url),`export const OFFICIAL = ${JSON.stringify(data)};\n`);
console.log(`Compiled ${Object.keys(data.units).length} units and ${data.courses.length} official courses.`);
