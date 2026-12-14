import fs from 'node:fs';
import {build} from 'esbuild';
const probes=fs.existsSync('assets/reflections')?fs.readdirSync('assets/reflections').filter(n=>n.endsWith('.webp')).sort():[];
const custom={
  name:'sample-resources',
  setup(build){
    build.onResolve({filter:/^race:/},a=>({path:a.path,namespace:'sample'}));
    build.onLoad({filter:/.*/,namespace:'sample'},a=>{
      if(a.path==='race:probes')return {contents:'export default '+JSON.stringify(probes.map(n=>[parseInt(n),'data:image/webp;base64,'+fs.readFileSync('assets/reflections/'+n,'base64'),n.endsWith('h.webp')]))};
      if(a.path==='race:car'){
        const path='assets/R63-opt.glb';
        return fs.existsSync(path)?{contents:fs.readFileSync(path),loader:'binary'}:{contents:'export default null'}
      }
    })
  }
};
const out=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2020',legalComments:'none',plugins:[custom],loader:{'.mp3':'dataurl','.webp':'dataurl','.png':'dataurl','.jpg':'dataurl','.glb':'binary'}});
const code=out.outputFiles[0].text.replaceAll('</script','<\\/script');
const notices=['LICENSE','docs/licenses/three.txt','docs/licenses/meshoptimizer.txt','CREDITS.md','assets/forest/SOURCES.md'];
const license=notices.map(n=>fs.readFileSync(n,'utf8')).join('\n').replaceAll('--','- -');
const file=fs.readFileSync('src/index.html','utf8')
  .replace('</head>',()=>'<\u0021-- '+license+' -->\n</head>')
  .replace('/*STYLE*/',()=>fs.readFileSync('src/style.css','utf8'))
  .replace('/*APP*/',()=>code);
fs.mkdirSync('play',{recursive:true});
fs.writeFileSync('play/index.html',file);
console.log('Reflection stations',probes.length);
console.log('Offline build: play/index.html  '+(Buffer.byteLength(file)/1024/1024).toFixed(2)+' MB');
