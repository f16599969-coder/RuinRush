import {launch} from './browser.mjs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const args=process.argv.slice(2),list=args.slice(2);
const cols=+args[0],w=+args[1];
const b=await launch();
try{
 const p=await b.newPage({viewport:{width:w*cols,height:50}});
 await p.setContent('<style>*{margin:0}body{background:#15383c;display:grid;grid-template-columns:repeat('+cols+',1fr)}img{width:100%;display:block}article{position:relative}b{position:absolute;top:0;left:0;color:white;background:#000a;font:16px monospace}</style>'+list.map(f=>'<article><img src="data:image/jpeg;base64,'+fs.readFileSync('qa/'+f+'.jpg').toString('base64')+'"><b>'+f+'</b></article>').join(''));
 await p.screenshot({path:'qa/sheet.jpg',quality:91,fullPage:true})
}finally{await b.close()}
