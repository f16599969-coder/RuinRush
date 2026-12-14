// 跟渲染帧率无关的比赛规则。位置以赛道中心线里程计，偏移以米计，时间以秒计。
export const clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(l,h,x)=>{let t=clamp((x-l)/(h-l));return t*t*(3-2*t)};
export const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-dt*rate));
export const sin=Math.sin, cos=Math.cos, PI=Math.PI;
export function random(seed) {let n=seed;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
export const FINISH=1200;
export const NITRO={seconds:1.5,speed:5};
export const turns=[
  {d:266,dir:-1,a:.83,len:58},
  {d:341,dir: 1,a:.83,len:57},
  {d:726,dir: 1,a:1.00,len:61},
  {d:814,dir:-1,a:1.00,len:62}
];
export const obstacles=[
  {d:133,lanes:[0],type:'block'}, {d:206,lanes:[-1,1],type:'block'},
  {d:546,lanes:[0],type:'rock'}, {d:614,lanes:[0,1],type:'pillar'},
  {d:679,lanes:[-1],type:'rock'}, {d:1141,lanes:[-1,1],type:'block'}
];
export const stages=[
  [0,'神殿出口'],[100,'原始丛林'],[250,'丛林弯道'],[400,'飞瀑之门'],
  [500,'巨像峡谷'],[700,'悬崖弯道'],[900,'断桥豪赌'],[1100,'黄金神殿']
];
export const JUMP={practice:840,approach:861,choice:881,lock:930,confirm:940,lip:959,end:1047,merge:1100};
// The short hop is a fixed-distance arc so a slow car can still beat the next gate.
// Test the whole underbody, including the instant the nose enters and the tail leaves.
export const HOP={span:28,peak:2.9,margin:2.65,bullseye:3.3};
export const gates=[{d:92,h:.88},{d:423,h:1.19},{d:646,h:1.55},{d:1174,h:1.93}];
export function hopHeight(start,d){
  const t=clamp((d-start)/HOP.span);
  return HOP.peak*4*t*(1-t)
}
export function clearance(gate){
  const earliest=HOP.margin+HOP.span*.5*(1-Math.sqrt(1-gate.h/HOP.peak));
  return [earliest,HOP.span-earliest]
}
export const LANE=3.6;
export function bend(s){
  let a=0;
  for(let t of turns) a+=t.dir*t.a*smooth(t.d-4,t.d+t.len,s);
  return a
}
// A lookup table integrates yaw by arc length. Interpolation keeps scenery and car on the same spline.
const xs=[],zs=[];
for(let i=0,x=0,z=0;i<=1400;i++){
  xs.push(x);zs.push(z);let a=bend(i+.5);x+=sin(a);z-=cos(a)
}
export function ground(s){
  return 1.6*sin(s*.026)+2.1*sin(s*.011)-3*smooth(58,159,s)+4*smooth(196,253,s)
  +4.4*smooth(385,441,s)-8.8*smooth(441,546,s)+3*smooth(611,699,s)
  +6*smooth(750,823,s)-2*smooth(860,927,s)
}
export function split(s,upper){
  if(s<=JUMP.lock || s>=JUMP.merge)return 0;
  return (upper?-7.7:33)*smooth(930,upper?964:995,s)*(1-smooth(upper?1060:1014,1100,s))
}
export function surface(s,upper=false){
  if(s<=950||s>=1073) return ground(s);
  if(!upper) return ground(s)-14.6*smooth(950,997,s)*(1-smooth(1004,1073,s));
  if(s<=959)return ground(s)+1.98*((s-950)/9)**2;
  if(s<1047){
    // Ballistic free flight. Distance is linear in time while airborne.
    const t=(s-959)/88;
    return mix(ground(959)+1.98,ground(1047)+3.4,t)+4*12.4*t*(1-t)
  }
  return ground(s)+3.4*(1-smooth(1047,1073,s))
}
export function point(s,x=0,y=0,upper=false){
  const i=Math.floor(clamp(s,0,1399)),t=s-i, a=bend(s);
  const offset=x+split(s,upper);
  return {x:mix(xs[i],xs[i+1],t)+cos(a)*offset,y:surface(s,upper)+y,z:mix(zs[i],zs[i+1],t)+sin(a)*offset}
}
export function yaw(s,upper=false){
  if(s<929||s>1102)return bend(s);
  let p=point(s-1,0,0,upper),q=point(s+1,0,0,upper);return Math.atan2(q.x-p.x,p.z-q.z)
}
export const slope=(s,u=false)=>Math.atan((surface(s+.25,u)-surface(s-.25,u))/.5);
export const isAir=g=>g.upper&&g.d>959&&g.d<1047;
export function stageAt(d){for(let i=stages.length-1;i>0;i--)if(d>=stages[i][0])return i;return 0}
export function rockX(o,d){
  let t=clamp((d-o.d+42)/42);
  return (o.lanes[0]*LANE)+(o.d<600?-1:1)*8*(1-smooth(0,.87,t))
}
export class Race{
  constructor(emit=()=>{}){
    this.emit=emit;this.reset()
  }
  reset(){
    Object.assign(this,{mode:'ready',startAt:0,d:0,time:0,v:14,odometer:0,lane:0,x:0,vx:0,drift:0,driftDir:0,charge:100,bridgeCharge:0,credits:0,combo:0,
     hopStart:-100,hop:0,hopCount:0,cleared:0,bullseyes:0,gateHits:new Set(),checked:new Set(),
     perfect:0,hits:0,drifts:0,boost:0,boostDuration:NITRO.seconds,boostKind:'nitro',queuedDrift:0,shake:0,brake:0,impact:0,threat:25,upper:false,land:0,crash:0,
     chosen:false,leftArmed:false,jumpUntil:-1,choiceAt:-1,done:new Set(),passed:new Set(),lastVerdict:'',tipTime:0,flash:0,stage:0,slow:1,angle:0,
     eventTime:0,tip:'',why:'',lastTurn:0,driftStart:-50,finalTime:0,airT:0})
  }
  start(practice=false){
    this.reset();
    if(practice){
      // Start before the fork with both tanks empty. Skip past events, not points.
      this.startAt=this.odometer=this.d=JUMP.practice;this.v=30;this.stage=stageAt(this.d);
      this.charge=0;
      for(const [rows,set] of [[turns,this.done],[gates,this.checked],[obstacles,this.passed]])
        for(const row of rows)if(row.d<this.d)set.add(row)
    }
    this.mode='run';this.emit('start')
  }
  pause(){if(this.mode==='run'||this.mode==='paused'){this.mode=this.mode==='run'?'paused':'run';this.emit(this.mode)}}
  message(text,t=1){this.tip=text;this.tipTime=t}
  get score(){return Math.round((this.d-this.startAt)*10)+this.credits}
  get target(){return turns.find(t=>!this.done.has(t)&&this.d>=t.d-37&&this.d<t.d+18)}
  get hazard(){return obstacles.find(o=>!this.passed.has(o)&&this.d>=o.d-51&&this.d<=o.d+2)}
  get gate(){return gates.find(o=>!this.checked.has(o)&&this.d>=o.d-50&&this.d<=o.d+HOP.margin)}
  get canHop(){
    return this.mode==='run'&&this.d>=42&&this.d-this.hopStart>=HOP.span+3
      &&(this.d<=JUMP.choice-HOP.span||this.d>=JUMP.merge&&this.d<=FINISH-HOP.span)
  }
  get choosing(){return this.d>=JUMP.choice&&this.d<JUMP.confirm&&!this.chosen}
  get canNitro(){
    return this.mode==='run'&&this.charge===100&&this.boost===0
      &&(this.d<JUMP.choice||this.d>=JUMP.merge)
  }
  ignite(kind,seconds){
    // Preserve the full manual burn if a drift is timed while the starter can is running.
    if(kind==='drift'&&this.boostKind==='nitro'&&this.boost>0){this.queuedDrift=seconds;return}
    this.boostKind=kind;this.boostDuration=seconds;this.boost=seconds;this.brake=0;
    this.queuedDrift=0
  }
  selectRamp(){
    // Keep the car in the same world position if the player confirms on the widening deck.
    this.x+=split(this.d,false)-split(this.d,true);
    this.choiceAt=this.d;this.upper=this.chosen=true;
    this.leftArmed=false;this.jumpUntil=-1;this.lane=0;
    this.ignite('bridge',1.35+this.bridgeCharge/100);
    this.bridgeCharge=0;this.flash=.7;
    this.message('左线飞跃  ·  对准金色落点',Math.min(1.35,(JUMP.lip-this.d)/40));
    this.emit('nitro')
  }
  input(k){
    if(this.mode!=='run')return;
    const d=this.d;
    const earlySteer=d>=JUMP.approach&&d<JUMP.choice&&(k==='left'||k==='right');
    if(this.choosing||earlySteer){
      // A left tap is latched until the fork. A short reverse-order buffer handles
      // near-simultaneous keys arriving on different frames, without auto-jumping.
      if(k==='left'){
        if(!this.leftArmed)this.emit('lane');
        this.leftArmed=true;this.lane=-1;
        if(this.time<=this.jumpUntil)this.selectRamp()
      }else if(k==='right'){
        if(this.leftArmed)this.emit('lane');
        this.leftArmed=false;this.lane=0;this.jumpUntil=-1
      }else if(k==='jump'||k==='up'){
        if(this.leftArmed)this.selectRamp();
        else this.jumpUntil=this.time+.2
      }
      if(k!=='down')return
    }
    if(k==='nitro'){
      if(this.canNitro){
        this.charge=0;this.ignite('nitro',NITRO.seconds);
        this.shake=Math.max(.11,this.shake);this.emit('nitro')
      }
      return
    }
    if(k==='up'||k==='jump'){
      if(this.canHop){
        this.hopStart=d;this.hopCount++;this.brake=0;this.land=0;
        this.shake=.082;this.emit('hop')
      }
      return
    }
    if(k==='down'){
      if(this.boostKind==='nitro'||this.boostKind==='drift')this.boost=this.queuedDrift=0;
      if(d-this.hopStart>=HOP.span&&!isAir(this)&&(!this.upper||d>1047)){this.brake=.62;this.emit('brake')}
      return
    }
    if(k!=='left'&&k!=='right')return;
    if((d>=JUMP.choice&&d<JUMP.lip)||(d>=JUMP.end&&d<=JUMP.merge))return;
    let dir=k==='left'?-1:1;
    // In the air the left/right input is always a steering input.
    const t=this.hop>0?null:this.target;
    if(t&&dir===t.dir&&d>=t.d-18){
      const diff=Math.abs(d-t.d),quality=diff<=6?2:diff<=13?1:0;
      let gain=[20,35,50][quality],earned=Math.min(100-this.bridgeCharge,gain);
      this.lastVerdict=['GOOD','GREAT','PERFECT'][quality];this.combo++;
      this.bridgeCharge+=earned;this.perfect+=+(quality===2);
      this.credits+=[120,250,500][quality]*this.combo;this.drifts++;this.done.add(t);
      this.driftDir=dir;this.driftStart=d;this.lastTurn=t.d;this.ignite('drift',.6+quality*.27);
      this.shake=.07;this.message(this.lastVerdict+(earned?'   +'+earned+'%':'   ×'+this.combo),1);this.emit('drift',quality);
      return
    }
    if(t&&d<t.d-18&&dir===t.dir){this.message('稍等，进入金色区再漂移',.5);return}
    if(this.drift>.25&&!this.hop)return;
    let lane=clamp(this.lane+dir,-1,1);
    if(lane!==this.lane){this.lane=lane;this.emit('lane')}
  }
  hit(miss=false,gate=false){
    this.v*=miss?.8:gate?.65:.52;this.shake=miss?.28:.65;this.impact=miss?.42:.73;
    this.combo=0;this.boost=this.queuedDrift=0;this.threat-=miss?4.3:gate?9.95:11.4;
    if(!miss)this.hits++;
    const early=this.d-this.hopStart>HOP.span*.5&&this.d-this.hopStart<HOP.span+7;
    const why=early?'起跳太早':this.hop>0?'起跳太晚':'撞上石栏';
    this.message(miss?'错过漂移':gate?why+'  ·  看准青色区':'撞击  ·  塌方逼近',.85);this.emit(miss?'miss':'hit');
    if(this.threat<=0)this.die('被塌方追上')
  }
  die(reason){
    this.mode='crash';this.boost=this.queuedDrift=0;this.why=reason;this.finalTime=this.time;this.shake=.6;this.emit('crash')
  }
  updateHop(prev,d){
    this.hop=hopHeight(this.hopStart,d);
    if(prev<this.hopStart+HOP.span&&d>=this.hopStart+HOP.span){
      this.land=.57;this.shake=.24;this.emit('touchdown')
    }
    for(const gate of gates){
      const enter=gate.d-HOP.margin,exit=gate.d+HOP.margin;
      if(d<enter||this.checked.has(gate))continue;
      // A parabola is concave. Its minimum over the overlapping distance is at an endpoint.
      const height=Math.min(hopHeight(this.hopStart,Math.max(enter,prev)),hopHeight(this.hopStart,Math.min(exit,d)));
      if(height<gate.h){
        this.checked.add(gate);this.gateHits.add(gate);this.hit(false,true)
      }else if(d>=exit){
        this.checked.add(gate);this.cleared++;
        const perfect=Math.abs(gate.d-this.hopStart-HOP.span*.5)<=HOP.bullseye;
        const points=perfect?500:250;
        this.credits+=points;this.bullseyes+=+perfect;
        this.message((perfect?'完美飞越':'成功越障')+'   +'+points,.77);this.emit('clear',perfect)
      }
    }
  }
  step(dt){
    if(this.mode==='crash'){
      this.crash+=dt;this.shake*=Math.exp(-4*dt);
      if(this.crash>1.15){this.mode='dead';this.emit('dead')}
      return
    }
    if(this.mode!=='run')return;
    this.time+=dt;const air=isAir(this);
    if(air)this.airT+=dt;
    this.slow=air?.46+.54*smooth(.23,1.12,this.airT):1;
    const ds=dt*this.slow;
    this.impact=Math.max(0,this.impact-dt);this.land=Math.max(0,this.land-dt);this.tipTime-=dt;const fraction=clamp(this.boost/ds),speedGain=this.boostKind==='bridge'||this.boostKind==='land'?9:NITRO.speed;
    this.boost=this.boost>ds+1e-9?this.boost-ds:0;
    if(this.boost===0&&this.queuedDrift)this.ignite('drift',this.queuedDrift);
    this.brake=Math.max(0,this.brake-dt);this.shake*=Math.exp(-4*dt);this.flash*=Math.exp(-3*dt);
    const cruise=25+5*smooth(0,730,this.d);
    const wanted=this.brake>0?13:cruise+speedGain*fraction;
    this.v=air?38.5:damp(this.v,wanted,this.brake>0?4.3:this.v<cruise-1?1.55:3.6,ds);
    const prev=this.d;this.d=Math.min(FINISH,this.d+ds*this.v);this.odometer+=this.d-prev;
    let d=this.d;
    this.updateHop(prev,d);if(this.mode!=='run')return;
    if(prev<JUMP.confirm&&d>=JUMP.confirm&&!this.chosen){
      this.chosen=true;this.lane=0;this.leftArmed=false;this.jumpUntil=-1;
      this.message('右线  ·  峡谷绕行',1.1);this.emit('lower')
    }
    if(prev<JUMP.end&&d>=JUMP.end)this.lane=0;
    if(this.upper){
      if(prev<959&&d>=959){this.shake=.25;this.emit('takeoff')}
      if(prev<1047&&d>=1047){
        if(Math.abs(this.x)>2.94){this.die('偏离了落点');return}
        this.land=.65;this.shake=.57;this.credits+=3000;this.flash=1;this.ignite('land',.95);
        this.message('完美着陆   +3000',1.5);this.emit('land')
      }
    }
    let px=this.x;
    if(this.lastTurn>0&&d<this.lastTurn+59){
      this.drift=smooth(this.driftStart,this.driftStart+9,d)*(1-smooth(this.lastTurn+30,this.lastTurn+59,d));
      this.x=damp(this.x,mix(this.lane*LANE,-this.driftDir*2.17,this.drift*(1-clamp(this.hop))),10,ds)
    }else{
      this.drift=0;
      const target=this.upper&&d<JUMP.lip?-LANE*(1-smooth(924,951,d)):this.lane*LANE;
      this.x=damp(this.x,target,air?6:12,ds)
    }
    this.vx=damp(this.vx,(this.x-px)/(ds||.001),13,ds);
    this.angle=damp(this.angle,this.drift*this.driftDir*.485+clamp(this.vx*.01,-.15,.15)*(1-this.drift),9,ds);
    const section=stageAt(d);if(section!==this.stage){this.stage=section;this.emit('section',section)}
    for(const o of obstacles)if(!this.passed.has(o)&&d>=o.d-2.42){
      this.passed.add(o);
      if(o.lanes.some(l=>Math.abs(this.x-l*LANE)<(o.type==='rock'?2.22:2.36)))this.hit();
      else{this.credits+=100;this.emit('pass')}
    }
    if(this.mode!=='run')return;
    for(let t of turns)if(d>=t.d+18&&!this.done.has(t)){this.done.add(t);this.hit(true)}
    if(this.mode!=='run')return;
    if(!air) this.threat=clamp(this.threat+ds*(.14+Math.min(0,this.v-cruise+2)*.55+(this.boost>0?2.2:0)),0,25);
    if(this.threat<=0){this.die('被塌方追上');return}
    if(prev<903&&d>=903)this.emit('collapse');
    if(d>=FINISH){this.finalTime=this.time;this.boost=this.queuedDrift=0;this.mode='win';this.emit('win')}
  }
  tick(dt){for(let t=0;t<dt-1e-9;t+=1/120)this.step(Math.min(1/120,dt-t))}
}
