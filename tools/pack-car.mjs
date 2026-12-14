import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
// Keep only animation pivots named so gltfpack can merge static parts sharing a material.
const src=fs.readFileSync('assets/R63.glb');
const len=src.readUInt32LE(12),g=JSON.parse(src.subarray(20,20+len).toString());
for(const node of g.nodes)if(!/^(Chassis|(?:Spin)?[FR][LR])$/.test(node.name))delete node.name;
let json=Buffer.from(JSON.stringify(g));if(json.length%4)json=Buffer.concat([json,Buffer.alloc(4-json.length%4,32)]);
const out=Buffer.concat([src.subarray(0,20),json,src.subarray(20+len)]);
out.writeUInt32LE(json.length,12);out.writeUInt32LE(out.length,8);
fs.mkdirSync('qa',{recursive:true});
fs.writeFileSync('qa/R63-batch.glb',out);
const r=spawnSync(process.execPath,['node_modules/gltfpack/cli.js','-i','qa/R63-batch.glb','-o','assets/R63-opt.glb','-cc','-ce','ext','-vp','16','-vn','12','-kn','-km','-v'],{stdio:'inherit'});
if(r.status!==0)throw Error('Car packing failed');
console.log(g.materials.map(m=>m.name).join(' / '),fs.statSync('assets/R63-opt.glb').size)
