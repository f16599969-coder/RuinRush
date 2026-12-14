import {stages,smooth,clamp,FINISH,NITRO,stageAt,clearance,JUMP,isAir,turns,gates} from './race.js';
const $=s=>document.getElementById(s);
const show=(s,ok)=>{let n=$(s);if(n.hidden===!!ok)n.hidden=!ok};
function content(id,v){let e=$(id);v=String(v);if(e.textContent!==v)e.textContent=v}
const pct=(id,v)=>$(id).style.width=(v*100).toFixed(2)+'%';
function format(t){let h=Math.round(t*100);return (Math.floor(h/6000)+'').padStart(2,0)+':'+(Math.floor(h/100)%60+'').padStart(2,0)+'.'+(h%100+'').padStart(2,0)}
function save(key,val){try{localStorage.setItem('rr1200sun.'+key,val)}catch{}}
function read(key,val){try{return localStorage.getItem('rr1200sun.'+key)??val}catch{return val}}
function icon(id,value,title){
  let o=$(id);o.querySelector('use').setAttribute('href','#'+value);
  o.setAttribute('aria-label',title);o.title=title
}
export function makeUI(g,audio){
  let help=false,touch=matchMedia('(pointer: coarse)').matches,record=Number(read('best',0)),last='',prevTime=-1;
  let practice=new URLSearchParams(location.search).get('practice')==='bridge';
  let recordTime=Number(read('time',0));
  const muted=read('muted','0')==='1';
  audio.muted=muted;
  function soundIcon(){icon('sound',audio.muted?'muted':'snd',audio.muted?'开启声音':'关闭声音')}
  soundIcon();
  function menuBest(){
    content('trackName',practice?'断桥练习':'黄金神殿');
    content('trackLength',practice?FINISH-JUMP.practice:FINISH);
    $('start').querySelector('b').textContent=practice?'试跳断桥':'开始挑战';
    content('bestLabel',practice?'左线飞跃':'最佳成绩');
    $('record').querySelector('b').textContent=practice?(touch?'左滑 + 上滑':'← + 空格'):record?record.toLocaleString('en-US')+' 分':'— —'
  }
  function start(){
    if(help||!['ready','paused','win','dead'].includes(g.mode))return;
    audio.unlock();
    if(g.mode==='paused')g.pause();else g.start(practice);
    prevTime=-1;draw(true)
  }
  function home(){
    if(practice){
      practice=false;
      try{const url=new URL(location.href);url.searchParams.delete('practice');history.replaceState(null,'',url)}catch{}
    }
    drag=null;audio.event('home');g.reset();help=false;draw(true)
  }
  function close(){help=false;draw(true)}
  function pause(){drag=null;g.pause();audio.update(g);draw(true)}
  function toggleSound(){audio.unlock();audio.muted=!audio.muted;save('muted',+audio.muted);soundIcon();audio.event('sound')}
  // A touch ending on a closing dialog can synthesize a click on the newly uncovered button.
  // Share the suppression window across controls, while keeping keyboard activation intact.
  let lastTouch=-1e3;
  function act(id,fn){
    const b=$(id);let press;
    b.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse')lastTouch=-1e3;
      // Allow the other thumb to fire nitro during a steering swipe.
      if(e.pointerType==='touch'&&(e.isPrimary||id==='charge'))press={id:e.pointerId,x:e.clientX,y:e.clientY}
    });
    b.addEventListener('pointercancel',e=>{if(e.pointerId===press?.id)press=null});
    b.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch'||e.pointerId!==press?.id)return;
      const near=Math.hypot(press.x-e.clientX,press.y-e.clientY)<19;press=null;
      if(near){lastTouch=performance.now();e.preventDefault();b.blur();fn()}
    });
    b.addEventListener('click',e=>{
      e.preventDefault();if(performance.now()-lastTouch<450&&e.detail!==0)return;
      e.currentTarget.blur();fn()
    })
  }
  function nitro(){
    if(g.mode!=='run')return;
    g.input('nitro');draw(true)
  }
  act('charge',nitro);
  act('how',()=>{help=true;draw(true)});
  act('start',start);act('again',start);act('home',home);act('pauseBtn',pause);act('sound',toggleSound);
  act('closeHelp',close);act('got',close);
  if(!document.fullscreenEnabled)show('fullscreen',false);
  act('fullscreen',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{show('fullscreen',false)}
  });
  document.addEventListener('fullscreenchange',()=>icon('fullscreen',document.fullscreenElement?'exitfs':'fs',document.fullscreenElement?'退出全屏':'全屏'));
  const mapping={ShiftLeft:'nitro',ShiftRight:'nitro',Space:'jump',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const code=e.code;
    if(!mapping[code]&&!['Enter','Space','Escape','KeyP','KeyR','KeyM'].includes(code))return;
    if((code==='Enter'||code==='Space')&&document.activeElement?.tagName==='BUTTON'&&document.activeElement?.offsetParent)return;
    e.preventDefault();if(e.repeat)return;
    if(help){if(['Escape','Enter','Space'].includes(code))close();return}
    if(code==='KeyM'){toggleSound();return}
    if(code==='Escape'||code==='KeyP'){pause();return}
    if(code==='KeyR'&&g.mode!=='ready'){drag=null;audio.unlock();g.start(practice);draw(true);return}
    if(g.mode!=='run'&&g.mode!=='crash'&&(code==='Enter'||code==='Space')){start();return}
    if(mapping[code]==='nitro')nitro();
    else if(mapping[code])g.input(mapping[code])
  });
  let drag=null;
  function move(e){
    if(!drag||e.pointerId!==drag.id)return;
    let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>=clamp(Math.min(innerWidth,innerHeight)*.052,16,40)){
      g.input(Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down'));drag=null
    }
  }
  window.addEventListener('pointerdown',e=>{
    if(g.mode!=='run'||e.target.closest('button')||!e.isPrimary)return;
    if(e.pointerType==='touch')touch=true;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  });
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',e=>{if(e.pointerId===drag?.id){move(e);drag=null}});
  window.addEventListener('pointercancel',e=>{if(e.pointerId===drag?.id)drag=null});
  window.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&g.mode==='run')pause()
  });
  function summary(){
    if(!['win','dead','paused'].includes(g.mode))return;
    const win=g.mode==='win',paused=g.mode==='paused';
    const high=!practice&&win&&(g.score>record||g.score===record&&(!recordTime||g.time<recordTime));
    if(high){
      record=g.score;recordTime=g.time;
      save('best',record);save('time',recordTime)
    }
    content('status',paused?'RACE PAUSED':win?'STAGE CLEAR':'RUN ENDED');
    content('title',paused?'已暂停':win?'冲过终点！':g.why||'挑战结束');
    const finish=(g.upper?'天空路线':'峡谷路线')+'　·　'+(g.hits?'完成 '+g.drifts+' 次漂移':'零碰撞冲线');
    const failure=g.why==='偏离了落点'?'下次飞跃时，落地前回到中间车道。':'跳过青色石栏，变道避开红色路障。';
    content('summary',paused?stages[stageAt(g.d)][1]+'　·　距终点 '+Math.ceil(FINISH-g.d)+' 米':win?finish:failure);
    content('meters',Math.floor(g.d-g.startAt)+' M');content('elapsed',format(g.time));content('points',g.score);
    $('perfect').parentElement.hidden=practice;
    content('home',practice?'返回完整赛道':'返回看车');
    content('perfect',g.perfect+' / '+turns.length);
    content('hits',g.hits);content('clears',g.cleared+' / '+(practice?1:gates.length));
    content('bestline',practice?'断桥练习　·　不计入最佳成绩':record?(high?'新纪录　':'最佳成绩　')+record+' 分　'+format(recordTime):
      paused?(touch?'轻触下方按钮继续':'按 Esc 继续　·　按 R 重开'):'冲过终点即可记录最佳成绩');
    $('again').querySelector('b').textContent=paused?'继续挑战':practice?'再试一次':'重新挑战'
  }
  function cue(title,text='',kind=''){
    show('cue',!!title);if(!title)return;
    content('cueTitle',title);content('cueText',text);$('cue').dataset.kind=kind;
    show('timing',kind==='jump'||kind==='turn'||kind==='air'&&g.choosing);
    if(kind!=='air')$('timing').querySelector('div').style.transform=''
  }
  function instruct(){
    const s=g.d,o=g.hazard,gate=g.gate,t=g.target;
    if(g.mode==='crash'){cue('');return}
    if(gate&&(!o||gate.d<o.d)){
      const gap=gate.d-s,[min,max]=clearance(gate);
      if(g.hop>0||s===g.hopStart){cue('');return}
      const now=gap>=min&&gap<=max,action=touch?'上滑':'按空格';
      const early=gap>max;
      cue(now?'↑  现在起跳':early?'↑  前方石栏':'错过起跳点',
        now?action+' 越过石栏':early?'指针进入青色区，'+action:'','jump');
      const bar=$('timing');
      bar.style.setProperty('--start',((1-max/40)*100)+'%');
      bar.style.setProperty('--end',((1-min/40)*100)+'%');
      bar.querySelector('i').style.left=clamp(1-gap/40)*100+'%';
      return
    }
    if(t){
      const f=s-t.d,dir=t.dir>0?'右':'左',action=touch?'向'+dir+'滑':t.dir>0?'按 →':'按 ←';
      if(g.hop>0){cue('落地后漂移','准备向'+dir);return}
      cue(dir+'弯  '+(t.dir>0?'❯❯':'❮❮'),f<-18?'进入金色区，'+action+' 漂移':Math.abs(f)<=6?'现在！  '+action:action+' 漂移','turn');
      // The cursor travels throughout the preview and reaches perfect at ±6 metres.
      $('timing').querySelector('i').style.left=clamp((f+37)/55)*100+'%';
      return
    }
    if(o){
      const lanes=o.lanes,safe=!lanes.includes(g.lane);
      const avoid=lanes.length===2?(lanes[0]===-1?'回到中道':'靠左避让'):lanes[0]===0?'向两侧避让':'避开左道';
      const type=o.type==='pillar'?'倒柱':o.type==='rock'?'滚石':'路障';
      cue(type+'  ·  '+(safe?'保持车道':avoid),!safe&&o.d===133?(touch?'左右滑动变道':'←   →　左右变道'):'','avoid');
      return
    }
    if(g.choosing){
      if(g.leftArmed)cue(touch?'↑ 上滑起跳':'空格或 ↑ 起跳',touch?'已靠左，右滑取消':'已靠左，按 → 取消','air');
      else cue(touch?'左滑 + 上滑飞跃':'← + 空格飞跃','不操作走右线','air');
      $('timing').querySelector('div').style.transform='scaleX('+clamp((JUMP.confirm-s)/(JUMP.confirm-JUMP.choice))+')';
      return
    }
    if(isAir(g)){
      const action=g.lane===0?'保持中间车道':g.lane>0?'← 向左回正':'向右回正 →';
      cue(action,g.lane===0?'对准金色落点':'落地前回到中道','landing');return
    }
    if(s>216&&s<229)cue('前方连续弯道');
    else if(s>=JUMP.approach&&s<JUMP.choice)cue('前方断桥','左线飞跃   ·   右线绕行');
    else if(s>1188&&g.canNitro)cue('冲刺终点',touch?'点氮气表加速':'按 Shift 加速','air');
    else cue('')
  }
  function drawCharge(){
    const b=$('charge'),choice=g.choosing,active=!choice&&g.boost>0&&g.boostKind==='nitro';
    const full=g.canNitro;
    const fraction=choice?g.bridgeCharge/100:active?g.boost/NITRO.seconds:g.charge/100;
    const press=touch?'点击':'Shift ';
    const label=choice?'飞跃蓄力':active?'喷射中':full?press+'加速':g.charge?'氮气待命':'已用完';
    content('energy',choice?g.bridgeCharge:Math.ceil(fraction*100));content('nitroLabel',label);
    b.classList.toggle('full',full);b.classList.toggle('active',active);b.classList.toggle('bridge',choice);
    const disabled=!full||g.mode!=='run';
    if(b.disabled!==disabled)b.disabled=disabled;
    const help=choice?'蓄力越多，左线冲刺越久':full?'使用氮气加速':label;
    if(b.getAttribute('aria-label')!==help){b.setAttribute('aria-label',help);b.title=help}
    // The bridge meter only controls sprint duration. Route input stays on the track.
    const meter=g.d>=216&&g.d<JUMP.choice;
    show('bridgeMeter',meter);
    if(meter){
      content('bridgeEnergy',g.bridgeCharge+'%');
      $('bridgeFill').style.transform='scaleX('+(g.bridgeCharge/100)+')';
      $('bridgeMeter').classList.toggle('ready',g.bridgeCharge===100)
    }
    // Keep a fixed-size texture. A sliver of a skewed gradient makes some GPUs
    // compile a costly raster pipeline exactly as the nitro runs out.
    $('nitro').style.transform='translateX('+((fraction-1)*100)+'%)'
  }
  function draw(force=false){
    if(g.mode!==last||force){
      last=g.mode;document.body.dataset.mode=last;
      show('menu',last==='ready');show('hud',['run','crash'].includes(last));
      show('modal',help||['paused','win','dead'].includes(last));show('guide',help);show('results',!help);
      if(last==='ready')menuBest();summary()
    }
    if(g.mode!=='run'&&g.mode!=='crash'){ $('danger').style.opacity=0;$('flash').style.opacity=0;return }
    if(!force&&Math.abs(prevTime-g.time)<1/100&&g.mode!=='crash')return;
    prevTime=g.time;
    content('stage',stages[stageAt(g.d)][1]);content('dist',Math.floor(g.d));
    content('speed',Math.round(g.v*3.6));content('clock',format(g.time));
    drawCharge();
    pct('progress',g.d/FINISH);pct('rev',Math.min(1,g.v/39));
    const risk=1-clamp(g.threat/25);$('gap').style.background='linear-gradient(to right,#f34e23 '+risk*100+'%,#e0ede1 '+risk*100+'%)';
    content('tail','塌方 '+Math.ceil(Math.max(0,g.threat))+' m');
    show('catch',g.threat<8);
    $('danger').style.opacity=clamp(g.impact*1.5+smooth(9,0,g.threat)*(.48+.19*Math.sin(g.time*8)));
    $('flash').style.opacity=g.flash;
    instruct();
    content('notice',g.tipTime>0?g.tip:'');
    $('notice').dataset.kind=g.impact>0?'red':g.d>882&&g.d<1047?'route':/^(完美飞越|成功越障)/.test(g.tip)?'jump':(g.tip.includes('+')||g.tip.includes('×'))?'gold':'';
    $('notice').style.opacity=clamp(g.tipTime*5);
  }
  draw(true);return {draw,start,home,pause}
}
