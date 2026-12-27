import {build} from 'esbuild';import fs from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2022',legalComments:'none'});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
fs.writeFileSync('index.html',fs.readFileSync('src/page.html','utf8').replace('/*APP*/',()=>js));
console.log((fs.statSync('index.html').size/1024|0)+' KB');
