import {copyFile} from 'node:fs/promises';
await copyFile(new URL('../dist/school-reader.js',import.meta.url),new URL('../extension/school-reader.js',import.meta.url));
console.log('Copied the shared screen reader to the browser helper.');
