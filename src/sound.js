import song from '../assets/Afterdark.mp3';
import {random,clamp,smooth,sin,NITRO,isAir,slope} from './race.js';

// The score already has its own hall. Only the motor and track effects enter the
// interactive room, so the music stays wide and intelligible even in the temple.
const MIX={music:.96,engine:1,effects:.85,room:1};
const BEAT=60/144,TAU=Math.PI*2;

// Render 64 cycles of a four-stroke V8 at 4800 RPM. A circular impulse train
// through two sets of unequal runners gives a seamless, stereo engine sample.
// Only playback speed, throttle envelope and filter change during the race.
function crank(ctx){
  const rate=24000,period=600,count=period*64,rng=random(63275);
  const out=ctx.createBuffer(2,count,rate);
  const order=[0,1,1,0,1,0,0,1],strength=[1.24,.96,.73,.92,1.1,.84,.68,.83];
  for(let k=0;k<2;k++){
    const channel=out.getChannelData(k),response=new Float32Array(840);
    for(let [hz,level,life] of [[104+k*6,1,.008],[223-k*15,.91,.007],[421+k*31,.59,.006],[674+k*41,.35,.0045],[1370+k*131,.21,.002]]){
      for(let i=0;i<response.length;i++){
        let t=i/rate;
        response[i]+=level*sin(TAU*hz*t)*Math.exp(-t/life)
      }
    }
    for(let j=0;j<512;j++){
      const origin=j*period/8+Math.floor(rng()*5),power=strength[j%8]*(order[j%8]===k?1:.40)*(.77+.45*rng());
      for(let i=0;i<response.length;i++)channel[(origin+i)%count]+=response[i]*power
    }
    let grit=0,air=0,dc=0;
    for(let i=0;i<count;i++){
      const p=TAU*(i%period)/period;
      grit+=.49*(rng()-.5-grit);air+=.12*(grit-air);
      const breath=sin(8*p+.26*sin(2*p))*.26+sin(p*4)*.27+sin(p*16)*.085;
      const v=Math.tanh(channel[i]*(.85+.65*(grit-air))+breath+air*.51);
      dc+=.009*(v-dc);channel[i]=v-dc
    }
  }
  return out
}

// Short early stone reflections followed by a dense, dark, decorrelated tail.
// Bake at the audio device rate; convolution is native, not on the render loop.
function chamber(ctx){
  const rate=ctx.sampleRate,ir=ctx.createBuffer(2,Math.round(.76*rate),rate),rng=random(87432);
  for(let k=0;k<2;k++){
    const d=ir.getChannelData(k);
    for(const [delay,amount] of [[.019,.59],[.039,-.38],[.072,.28],[.093,.20]])
      d[Math.round((delay+rng()*.011)*rate)]=amount;
    const gain=.034*Math.sqrt(48000/rate);
    for(let i=Math.floor(.041*rate);i<d.length;i++)d[i]+=gain*(2*rng()-1)*Math.exp(-(i/rate-.041)*8.2)
  }
  return ir
}

// Both interactive play and offline replays drive the same sound graph and event envelopes.
export function makeSound(offline=null){
  let ctx,bus,fx,music,master,noise,rolling,engine,wind,rush,scrub,turbo,muted=false;
  let ambience,room,drive,send,thrust,begin=false,shiftAt=-1;
  const spray=[],falls=[],oneshots=new Set();
  let current=0,lastGear=0,playing=false,playhead=0,startAt=0,track,score,decode;
  const rand=random(72343),now=()=>offline?current:ctx.currentTime;
  const target=(param,v,k=.051)=>param.setTargetAtTime(v,now(),k);
  function gain(n,dest){
    let o=ctx.createGain();o.gain.value=n;o.connect(dest);return o
  }
  function init(){
    if(ctx)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio&&!offline)return;
    ctx=offline||new Audio({latencyHint:'interactive'});
    master=gain(muted?0:.88,ctx.destination);
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-7.7;comp.ratio.value=4.4;comp.attack.value=.003;comp.release.value=.135;comp.knee.value=7;
    comp.connect(master);
    bus=gain(1,comp);music=gain(MIX.music,bus);
    ambience=gain(1,bus);fx=gain(MIX.effects,ambience);
    drive=gain(MIX.engine,ambience);
    const hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),hall=ctx.createConvolver();
    hp.type='highpass';hp.frequency.value=148;
    lp.type='lowpass';lp.frequency.value=3740;
    hall.normalize=false;hall.buffer=chamber(ctx);
    room=gain(.26,ambience);hp.connect(hall);hall.connect(lp);lp.connect(room);
    fx.connect(hp);send=gain(.51,hp);drive.connect(send);
    let n=ctx.sampleRate*2;
    noise=ctx.createBuffer(1,n,ctx.sampleRate);let v=noise.getChannelData(0);
    for(let i=0;i<n;i++)v[i]=rand()*2-1;
    function loop(hz,q,type='bandpass',pan=0,dest=fx){
      if(pan&&ctx.createStereoPanner){
        const stereo=ctx.createStereoPanner();stereo.pan.value=pan;stereo.connect(dest);dest=stereo
      }
      let src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),out=gain(0,dest);
      src.loop=true;src.buffer=noise;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;src.connect(filter);filter.connect(out);src.start(0,rand());
      return {out:out.gain,hz:filter.frequency}
    }
    wind=loop(810,.79,'bandpass',-.28);rush=loop(230,.89,'bandpass',.19);scrub=loop(1430,1.97);rolling=loop(132,.4,'lowpass');
    turbo=loop(450,3.7,'bandpass',.17,drive);
    thrust=loop(405,.74,'bandpass',0,drive);
    for(const side of [-1,1]){
      spray.push(loop(2050,1.1,'bandpass',side*.57));
      falls.push(loop(875,.52,'bandpass',side*.68))
    }
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=gain(0,drive);
    src.buffer=crank(ctx);src.loop=true;src.playbackRate.value=.58;
    filter.type='lowpass';filter.frequency.value=1300;filter.Q.value=.47;
    src.connect(filter);filter.connect(level);src.start();
    engine={speed:src.playbackRate,out:level.gain,filter:filter.frequency};
    const raw=atob(song.slice(song.indexOf(',')+1)),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    decode=ctx.decodeAudioData(bytes.buffer).then(buffer=>{
      score=buffer;if(playing&&!begin&&!track)playTrack()
    }).catch(err=>console.warn('Music decoder: '+err.message))
  }
  function unlock(){
    try{init();if(ctx&&!offline&&(ctx.state==='suspended'||ctx.state==='interrupted'))ctx.resume().catch(()=>{})}catch(e){console.warn('Audio: '+e.message)}
  }
  function playTrack(){
    if(!score||!playing||track)return;
    const src=ctx.createBufferSource(),fade=gain(0,music);
    src.loop=true;src.buffer=score;src.loopEnd=Math.min(score.duration,128*BEAT);src.connect(fade);
    startAt=now();fade.gain.setTargetAtTime(1,startAt,.006);
    src.start(startAt,playhead%src.loopEnd);track={src,fade}
  }
  function stopTrack(decay=.009){
    if(!track)return;
    const t=now();
    playhead+=t-startAt;
    track.fade.gain.setTargetAtTime(0,t,decay);
    track.src.stop(t+6*decay);track=null
  }
  function once(src,end){
    oneshots.add(src);src.onended=()=>oneshots.delete(src);src.stop(end)
  }
  function clearShots(){
    for(const src of oneshots)src.stop(now());
    oneshots.clear()
  }
  function tone(f0,f1,len,vol,delay=0,type='sine'){
    let t=now()+delay,o=ctx.createOscillator(),out=gain(0,fx);
    o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);
    out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(vol,t+.008);
    out.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(out);o.start(t);once(o,t+len+.01)
  }
  function scrape(hz,final,vol,life,delay=0,q=.8){
    let t=now()+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),out=gain(0,fx);
    filter.type='bandpass';filter.Q.value=q;src.buffer=noise;src.loop=true;src.connect(filter);filter.connect(out);
    filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(final,t+life);
    out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(vol,t+Math.min(life*.25,.065));
    out.gain.exponentialRampToValueAtTime(.0001,t+life);src.start(t,rand()*.83);once(src,t+life+.02)
  }
  function stamp(base,size,delay=0){
    tone(base,base*.983,.93,.12*size,delay,'triangle');
    tone(base*1.5,base*1.496,.98,.081*size,delay+.013,'triangle');
    tone(base*2.006,base*2,1.61,.073*size,delay+.023)
  }
  function rumble(power=1){
    tone(105,34,.68,.39*power);scrape(390,61,1.09*power,1.26);scrape(3860,331,.32*power,.42);
    for(let i=0;i<10;i++)scrape(260+rand()*2263,88,.25*power,.07+rand()*.2,rand()*.59,1.44)
  }
  function event(e,n){
    if(!ctx)return;
    switch(e){
      case 'start':
        clearShots();target(ambience.gain,1,.011);playing=true;lastGear=0;shiftAt=-1;
        stopTrack();begin=true;
        // The first update supplies the chosen starting distance.
        tone(116,43,.74,.28);scrape(155,2900,.33,.81);
        scrape(456,97,.51,1.57,.31);scrape(118,74,.61,.98,1.08);break;
      case 'run':target(ambience.gain,1,.012);playing=true;if(!begin)playTrack();break;
      case 'paused':case 'home':
        playing=false;stopTrack();target(ambience.gain,0,.009);clearShots();break;
      case 'lane':scrape(614,1438,.136,.36);break;
      case 'hop':scrape(240,2720,.55,.52);tone(65,241,.34,.14);break;
      case 'clear':tone(294,286,.48,.057);if(n)tone(440,437,.61,.046,.028);break;
      case 'touchdown':
        tone(148,41,.387,.31);scrape(409,109,.68,.38);
        tone(89,47,.233,.147,.082);scrape(2430,530,.29,.475,.034);break;
      case 'pass':scrape(830,199,.17,.45);break;
      case 'brake':scrape(782,1865,.28,.441,0,1.54);break;
      case 'hit':rumble(.84);break;
      case 'drift':
        tone(146.83,146.83,.49,.076,0,'triangle');if(n===2)tone(294,292,.56,.052,.054);
        scrape(680,2830,.28,.74,0,2.7);tone(102,61,.218,.123);break;
      case 'miss':scrape(2120,112,.33,.59);tone(141,53,.33,.172);break;
      case 'collapse':rumble(.83);tone(71,33,1.14,.29,.35);break;
      case 'section':
        if(n===3)scrape(1530,3010,.17,1.62);
        if(n===6)stamp(110,.54);break;
      case 'lower':scrape(570,244,.23,1.34);break;
      case 'takeoff':tone(149,37,.8,.31);scrape(2360,430,.45,1.25);break;
      case 'land':
        // Sharp tire contact, then suspension and the low D that carries the drop.
        tone(177,43,.24,.45);tone(63,36.7,1.06,.33,.035);
        scrape(279,63,1.18,.78);scrape(2630,430,.46,.54,.012);
        tone(100,53,.36,.19,.108);scrape(660,110,.56,.27,.117);
        stamp(73.415,.66,.18);break;
      case 'nitro':
        tone(186,44,.196,.33,0,'triangle');scrape(1840,162,.52,.135);
        tone(124,43,.287,.22,.061);scrape(1120,134,.39,.159,.061);break;
      case 'crash':
        playing=false;stopTrack(.095);rumble(.89);scrape(3620,97,.27,1.29);break;
      case 'dead':playing=false;stopTrack();stamp(73.415,.89);stamp(55,.86,.19);break;
      case 'win':
        playing=false;stopTrack(.17);
        tone(96,35,1.23,.32);stamp(73.415,1.42);stamp(146.83,1.06,.23);
        scrape(1800,3640,.149,1.84,.15);tone(220,219,2.47,.102,.39);break;
      case 'sound':tone(441,439,.19,.097);break;
    }
  }
  function update(g){
    if(!ctx)return;
    const fly=isAir(g),air=g.hop>0||fly,s=g.d,v=g.v,t=g.time,run=g.mode==='run',on=run?1:0;
    const contact=run&&!air?1:0;
    const age=g.boostDuration-g.boost;
    const jet=run?smooth(0,.142,age)*smooth(0,.153,g.boost):0;
    const revs=jet*(.68+.32*clamp(age/NITRO.seconds));
    const steer=clamp(Math.abs(g.vx)/13);
    // The air gets quieter at the apex and builds back up before touchdown.
    const gust=fly?.70+.38*(1-smooth(.04,.89,g.airT))+.75*smooth(1008,1047,s):1;
    let load=0;
    if(run){
      if(begin){
        begin=false;playhead=g.startAt?64*BEAT:0;
        playTrack()
      }
      const gear=v<19?1:v<26.5?2:v<32?3:4;
      if(gear!==lastGear&&lastGear&&contact){
        shiftAt=t;tone(98,41,.177,.18);scrape(568,182,.39,.154);
        if(gear>lastGear)scrape(1570,550,.27,.43,.029,1.6)
      }
      lastGear=gear;
      const shift=t-shiftAt,clutch=1-.84*(1-smooth(.031,.13,shift));
      const launch=g.startAt?0:1-smooth(.09,.86,t);
      const incline=clamp(slope(s,g.upper)*4,-1,1);
      const throttle=.57*sin(4.47*t)+.43*sin(1.66*t+.4);
      const rpm=clamp(v*[0,330,235,186,166][gear]-launch*1960+revs*1290+g.drift*489+clamp(g.hop)*394
        -208*incline+173*throttle+48*sin(9.17*t)+22*sin(53*t)-g.brake*780,1600,8170);
      const pitch=(fly?2820:rpm)/4800;
      load=(fly?0:(.124+.015*throttle+.016*incline+.071*jet+.052*g.drift+.047*launch)*(1-.45*g.brake))*clutch;
      target(engine.speed,pitch,fly?.21:.061);
      target(engine.filter,580+rpm*.142+jet*892,.04);
      target(wind.hz,fly?165+gust*516+51*sin(6*t):260+v*12+jet*317+g.hop*58);
      target(turbo.hz,328+revs*740+.042*rpm,.082);
      target(rush.hz,fly?116+gust*94:133+jet*148+v*1.66);
      target(scrub.hz,927+109*sin(20*t)+236*sin(t*6.27));
      const temple=1-smooth(30,79,s)+smooth(1094,1180,s);
      const canyon=smooth(394,455,s)*(1-smooth(750,900,s));
      target(room.gain,MIX.room*(.157+.383*temple+.157*canyon+.21*smooth(1020,1047,s)*(1-smooth(1050,1100,s))),.145);
      target(music.gain,MIX.music*(fly?.035:g.impact>.2?.64:air?.8:1-.061*jet),fly?.069:.054)
    }
    for(let i=0;i<2;i++){
      const near=Math.max(1-smooth(2,36,Math.abs(s-(i?169:79))),
        2.8*(1-smooth(1,23,Math.abs(s-446))),.84*(1-smooth(4,65,Math.abs(s-(i?584:1020)))));
      const wet=.73+.16*sin(.89*s+i)+.106*sin(3.8*s+2*i);
      target(falls[i].out,on*near*(fly?.047:.104));
      target(spray[i].out,contact*wet*(.059*clamp(v/25)+.056*steer+.031*jet+.18*g.land),.024)
    }
    target(wind.out,on*(fly?.172*gust:.041+v*.001+g.hop*.04+.077*jet),.053);
    target(rush.out,on*(fly?.43*gust:.147+g.hop*.066+.283*jet),.044);
    target(turbo.out,contact*jet*.176,.04);
    target(thrust.out,load*(.65+.87*jet),.031);
    target(rolling.out,contact*(.19+g.impact*.29),.022);
    target(scrub.out,contact*(.049*steer+g.brake*.29+.256*g.drift+.006));
    target(engine.out,load,.029);
  }
  return {unlock,event,update,
    async prepare(){init();await decode},
    set clock(t){current=t},
    set muted(v){muted=v;if(ctx)target(master.gain,v?0:.88,.013)},
    get muted(){return muted},get ready(){return !!score},get ctx(){return ctx},get output(){return master}
  }
}
