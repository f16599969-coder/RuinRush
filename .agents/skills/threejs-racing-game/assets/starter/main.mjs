import * as T from './node_modules/three/build/three.module.js';
import { clamp, DT, makeRoad, newRace, input, step, jumpWindow } from './race.mjs';
import { makeAudio } from './audio.mjs';

const track = await (await fetch('./track.json')).json();
const $ = id => document.getElementById(id);
document.title = track.name;
const point = makeRoad(track);
const renderer = new T.WebGLRenderer({ canvas: $('scene'), antialias: true });
const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 1, 0.08, 340);
scene.fog = new T.FogExp2(0xffeac2, 0.0108);
const hemi = new T.HemisphereLight(0xfff9de, 0x6886ad, 1.7);
const sun = new T.DirectionalLight(0xffdfa4, 2.7);
sun.position.set(-0.6, 0.6, -1);
scene.add(hemi, sun);

// A small procedural sky supplies both the horizon and the specular environment.
const sky = document.createElement('canvas');
sky.width = 512;
sky.height = 256;
const c = sky.getContext('2d');
const gradient = c.createLinearGradient(0, 42, 0, 176);
for (const [p, color] of [[0,'#1164a7'],[0.4,'#62ccdb'],[0.64,'#ffe8b4'],[0.72,'#158f9e'],[1,'#0b3156']])
  gradient.addColorStop(p, color);
c.fillStyle = gradient;
c.fillRect(0, 0, sky.width, sky.height);
c.fillStyle = '#fffbd5';
c.beginPath();
c.arc(101, 110, 7, 0, Math.PI * 2);
c.fill();
const env = new T.CanvasTexture(sky);
env.mapping = T.EquirectangularReflectionMapping;
env.colorSpace = T.SRGBColorSpace;
scene.environment = scene.background = env;

const box = new T.BoxGeometry();
const surface = (color, roughness = 0.72, metalness = 0) =>
  new T.MeshStandardMaterial({color, roughness, metalness});
const asphalt = surface(0x293848, 0.39), paint = surface(0xffd365);
const foam = surface(0xfff6e3), sienna = surface(0xb34c2c), rock = surface(0x27727c);
const signal = surface(0xfa3f17), caution = surface(0xffb31a), tire = surface(0x14191c);
const glass = surface(0x0f2940, 0.14, 0.3);
const batches = new Map(), marker = new T.Object3D();
function place(s, offset, height, w, h, depth, material) {
  const p = point(s, offset);
  marker.position.set(p.x, height, p.z);
  marker.rotation.y = -p.a;
  marker.scale.set(w, h, depth);
  marker.updateMatrix();
  if (!batches.has(material)) batches.set(material, []);
  batches.get(material).push(marker.matrix.clone());
}
const lane = track.laneWidth, edge = 1.6 * lane;
const vertices = [], indices = [];
for (let s = -15; s <= track.length + 55; s += 2) {
  const index = vertices.length / 3;
  if (index) indices.push(index - 2, index - 1, index, index, index - 1, index + 1);
  for (const side of [-1,1]) {
    const shoulder = point(s, side * edge);
    vertices.push(shoulder.x, 0, shoulder.z);
    place(s, edge * side, 0.09, 0.35, 0.18, 2.28, (s + 15) % 4 ? foam : sienna);
    if ((s + 15) % 6 === 0) place(s, lane * 0.5 * side, 0.01, 0.09, 0.02, 2.1, foam);
    if ((s + 15) % 12 === 0) {
      place(s, edge * side, 0.73, 0.21, 1.4, 0.22, rock);
      place(s, edge * side, 1.47, 0.21, 0.18, 0.22, paint);
    }
  }
  if ((s + 15) % 14 === 0) {
    const height = 6 + 4 * Math.sin(s * 0.12);
    place(s, -19, height * 0.5 - 2.5, 14, height + 4, 15, rock);
    place(s, -18, height - 0.3, 12, 0.6, 14, paint);
  }
  if ((s + 15) % 42 === 0) {
    const x = 34 + 9 * Math.cos(s * 3);
    place(s, x, -0.2, 12, 2, 14, rock);
    place(s, x, 5, 2.6, 10, 2.6, foam);
    place(s, x, 7, 2.7, 2.4, 2.7, signal);
    place(s, x, 10.3, 3.4, 0.7, 3.4, tire);
    place(s, x, 11.3, 2, 1.3, 2, paint);
    place(s, x, 12.1, 2.9, 0.5, 2.9, signal);
  }
}
const ribbon = new T.BufferGeometry();
ribbon.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
ribbon.setIndex(indices);
ribbon.computeVertexNormals();
scene.add(new T.Mesh(ribbon, asphalt));
for (const e of track.events) {
  if (e.type === 'block') for (const l of e.lanes) {
    place(e.at, l * lane, 0.86, lane * 0.76, 1.72, 1.2, signal);
    place(e.at, l * lane, 1.12, lane * 0.77, 0.24, 1.23, foam);
  }
  if (e.type === 'barrier') {
    place(e.at, 0, e.height / 2, edge * 2, e.height, 0.32, caution);
    place(e.at, 0, e.height - 0.15, edge * 2, 0.19, 0.34, tire);
    const [min, max] = jumpWindow(track.jump, e.height) ?? [0,0];
    for (const sign of [-1,1]) place(e.at - (min + max) / 2, sign * (edge - 0.46),
      0.03, 0.42, 0.05, max - min, paint);
  }
  if (e.type === 'turn') for (let i = 0; i < 6; i++) {
    const s = e.at + i * e.span / 6;
    place(s, -e.dir * (edge + 0.44), 1.2, 0.46, 2.4, 0.49, caution);
  }
}
place(track.length, 0, 4.72, edge * 2 + 1, 0.8, 0.6, tire);
for (const side of [-1, 1]) place(track.length, side * edge, 2.3, 0.52, 4.6, 0.55, paint);
for (let i = 0; i < 16; i++)
  place(track.length, -edge + edge * (i + 0.5) / 8, 4.72, edge / 8, 0.75, 0.64, i % 2 ? tire : foam);
for (const [material, matrices] of batches) {
  const mesh = new T.InstancedMesh(box, material, matrices.length);
  matrices.forEach((m,i) => mesh.setMatrixAt(i,m));
  scene.add(mesh);
}
batches.clear();
const sea = new T.Mesh(new T.PlaneGeometry(900,900), surface(0x017f92, 0.21, 0.25));
sea.rotation.x = -Math.PI / 2;
sea.position.y = -2;
scene.add(sea);

// Build the chassis separately from the tire pivots. The car origin is on the road.
const root = new T.Group(), body = new T.Group(), wheels = [];
scene.add(root);
root.add(body);
function part(parent, mat, x, y, z, w, h, d) {
  const obj = new T.Mesh(box, mat);
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  parent.add(obj);
  return obj;
}
const coat = new T.MeshPhysicalMaterial({color: 0xbcee35, clearcoat: 1, roughness: 0.26, metalness: 0.28});
part(body, coat, 0, 0.63, 0, 1.94, 0.68, 4.18);
part(body, glass, 0, 1.12, 0.15, 1.68, 0.55, 2.25);
part(body, coat, 0, 1.43, 0.16, 1.68, 0.095, 2.21);
part(body, tire, 0, 0.36, 2, 1.88, 0.24, 0.32);
part(body, tire, 0, 1.25, 1.88, 2.06, 0.085, 0.42);
part(body, tire, 0, 1.48, 0.16, 0.27, 0.02, 2.21);
part(body, tire, 0, 0.76, 2.09, 1.76, 0.21, 0.045);
part(body, foam, 0, 0.68, 2.125, 0.44, 0.14, 0.025);
const glow = new T.MeshBasicMaterial({ color: 0xff3824 });
const spool = new T.CylinderGeometry(0.39, 0.39, 0.31, 18).rotateZ(Math.PI / 2);
for (const side of [-1,1]) {
  part(body, tire, side * 0.64, 1.09, 1.88, 0.075, 0.28, 0.16);
  part(body, glow, side * 0.64, 0.76, 2.1, 0.41, 0.108, 0.06);
  part(body, tire, side * 1.01, 1.05, -0.69, 0.28, 0.15, 0.16);
  part(body, tire, side * 0.68, 0.39, 2.16, 0.21, 0.16, 0.12);
  for (const axle of [-1,1]) {
    const pivot = new T.Group(), spin = new T.Mesh(spool, tire);
    pivot.position.set(side * 0.94, 0.39, axle * 1.36);
    pivot.add(spin);
    root.add(pivot);
    part(spin, foam, side * 0.16, 0, 0, 0.015, 0.48, 0.07);
    wheels.push({ pivot, spin, front: axle < 0 });
  }
}
const shadow = new T.Mesh(new T.PlaneGeometry(2.25,4.42),
  new T.MeshBasicMaterial({color: 0x041318, transparent:true, opacity:0.6, depthWrite:false}));
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);

let g = newRace(track), mode = 'ready', sound, mute = false, previous, debt = 0;
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(1800000 / (w*h))));
  renderer.setSize(w,h,false);
}
function draw() {
  const p = point(g.d, g.x);
  const drift = g.slideDir * Math.sin(g.slide * Math.PI / 1.15);
  root.position.set(p.x,g.y,p.z);
  root.rotation.y = -p.a - drift * 0.44;
  body.rotation.z = drift * 0.1;
  body.rotation.x = -0.07 * g.impact;
  for (const {pivot, spin, front} of wheels) {
    if (front) pivot.rotation.y = drift * 0.27;
    spin.rotation.x = -g.d / 0.39;
  }
  shadow.position.set(p.x,0.045,p.z);
  shadow.rotation.order = 'YXZ';
  shadow.rotation.y = root.rotation.y;
  shadow.material.opacity = 0.66 / (1 + g.y);
  sea.position.x = p.x;
  sea.position.z = p.z;
  const portrait = camera.aspect < 0.85;
  const eye = point(g.d - (portrait ? 9 : 9.8), g.x * 0.82);
  const aim = point(g.d + (portrait ? 10 : 7), g.x * 0.72);
  camera.position.set(eye.x, (portrait ? 5.2 : 3.64) + g.y * 0.44, eye.z);
  camera.lookAt(aim.x,(portrait ? 1 : 0.4) + g.y * 0.34,aim.z);
  camera.fov = (portrait ? 70 : 55) + clamp((g.v - track.cruise) * 0.85, -4, 6);
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}

function message(title, detail) {
  if ($('title').textContent !== title) $('title').textContent = title;
  if ($('detail').textContent !== detail) $('detail').textContent = detail;
}
function hud() {
  $('speed').textContent = mode === 'ready' ? '00' : Math.round(g.v * 3.6);
  $('time').textContent = g.time.toFixed(2) + ' S　失误 ' + g.hits;
  $('distance').textContent = Math.floor(g.d) + ' / ' + track.length + ' M';
  $('nitro').textContent = '氮气 ' + Math.round(g.tank * 100) + '%';
  if (mode !== 'run') return;
  const e = track.events.find(e => !g.done.has(e) && e.at - g.d < 55);
  if (g.impact > 0) message('失误，减速', '继续冲线');
  else if (e) {
    const d = e.at - g.d, meters = Math.max(0, Math.ceil(d)) + ' M';
    if (e.type === 'barrier') {
      const [min,max] = jumpWindow(track.jump,e.height) ?? [0,0];
      message(g.d - g.hopAt < track.jump.span ? '腾空' : d >= min && d <= max ? '现在跳！' : '准备跳跃', meters);
    } else if (e.type === 'turn') message((e.dir < 0 ? '◀ 左漂' : '右漂 ▶') +
      (Math.abs(d) <= 12 ? '　现在！' : ''), meters);
    else message('避开红色路障', meters);
  } else if (g.slide > 0) message('漂移成功', '氮气 ' + Math.round(g.tank * 100) + '%');
  else if (g.boost > 0) message('氮气加速', '冲刺中');
  else message(track.name, '前方畅通');
}
function setMode(next) {
  mode = next;
  previous = undefined;
  debt = 0;
  $('controls').hidden = $('pause').hidden = mode !== 'run';
  $('start').hidden = mode === 'run';
  $('start').textContent = mode === 'pause' ? '继续　↵' : mode === 'end' ? '再跑一局　↵' : '发车　↵';
  sound?.volume(mode === 'run' && !mute);
  if (mode === 'ready') message(track.name, '左右换道或漂移　空格跳跃　Shift 氮气');
  if (mode === 'pause') message('已暂停', track.name);
  if (mode === 'end') message('冲线　' + g.time.toFixed(2) + ' 秒', '漂移 ' + g.driftCount + ' 次　失误 ' + g.hits + ' 次');
  hud();
}
function start() {
  if (mode === 'run') return;
  if (mode !== 'pause') g = newRace(track);
  if (typeof AudioContext !== 'undefined') {
    sound ??= makeAudio();
    sound.resume().catch(console.warn);
  }
  setMode('run');
}
$('start').onclick = start;
$('pause').onclick = () => setMode('pause');
$('music').onclick = () => {
  mute = !mute;
  sound?.volume(mode === 'run' && !mute);
  $('music').textContent = mute ? '声音关' : '声音开';
};
for (const el of document.querySelectorAll('[data-action]')) {
  el.onpointerdown = e => { e.preventDefault(); if (mode === 'run') input(g, el.dataset.action); };
}
addEventListener('keydown', e => {
  const key = {ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right', Space:'jump',
    ArrowUp:'jump', ShiftLeft:'nitro', ShiftRight:'nitro'}[e.code];
  if (key || ['Escape','Enter','KeyR'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Enter') start();
  if (e.code === 'KeyR') { g = newRace(track); setMode('ready'); draw(); }
  if (e.code === 'Escape' && mode === 'run') setMode('pause');
  if (key && mode === 'run') input(g, key);
});
function frame(now) {
  if (mode === 'run') {
    debt += previous === undefined ? 0 : Math.min(0.1,(now - previous) / 1000);
    previous = now;
    while (debt >= DT && !g.finished) { step(g); debt -= DT; }
    if (g.finished) setMode('end');
    sound?.update(g);
    draw();
    hud();
  }
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'run') setMode('pause');
});
addEventListener('resize', () => { resize(); draw(); });
resize();
draw();
setMode('ready');
requestAnimationFrame(frame);
