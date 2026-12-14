import {build} from 'esbuild';
import {launch} from '../tools/browser.mjs';
import fs from 'node:fs';
const b=await launch();try{
let page=await b.newPage({viewport:{width:1250,height:730}});
page.on('pageerror',e=>console.log(e));page.on('console',v=>console.log(v.text().slice(0,333)));
await page.setContent('<style>body{margin:0}</style>');
const src=`
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import data from '../assets/R63.glb';
const scene=new T.Scene();
let r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
document.body.append(r.domElement);r.setSize(innerWidth,innerHeight);r.setPixelRatio(1);
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
const env=new RoomEnvironment(),pm=new T.PMREMGenerator(r);scene.environment=pm.fromScene(env).texture;
scene.environmentIntensity=.91;scene.background=new T.Color(0x66808b);
const sun=new T.DirectionalLight(0xffebd6,3.55);sun.position.set(3.5,5.7,-2.05);sun.castShadow=true;
sun.shadow.mapSize.setScalar(2048);sun.shadow.bias=-.00028;sun.shadow.normalBias=.015;
scene.add(sun,new T.HemisphereLight(0xfeddbb,0x998588,.47));let gr=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:0x575960}));
gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;scene.add(gr);
new GLTFLoader().load(data,gltf=>{
let car=gltf.scene;car.traverse(o=>{if(o.isMesh){o.castShadow=o.material.name!=='Glass';o.receiveShadow=true;}});
scene.add(car);
window.render=([x,y,z,fov=32])=>{let cam=new T.PerspectiveCamera(fov,innerWidth/innerHeight,.1,500);
cam.position.set(x,y,z);cam.lookAt(0,.796,0);r.render(scene,cam)}
})
`
const bundled=await build({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,format:'iife',loader:{'.glb':'dataurl'},write:false,minify:true});
await page.addScriptTag({content:bundled.outputFiles[0].text});await page.waitForFunction(()=>window.render!=null);
const views={rr:[4,2.33,5.85,27],back:[0,1.19,6.55,29],side:[7,.969,.18,27],front:[3,1.773,-6.386,26],chase:[-.42,3.42,7.092,31],lf:[-3.971,1.43,6.53,26],top:[0,8.4,.01,35]};
for(let k of Object.keys(views)){await page.evaluate(v=>window.render(v),views[k]);await page.screenshot({path:'car-'+k+'.jpg',quality:95})}
}finally{await b.close()}
