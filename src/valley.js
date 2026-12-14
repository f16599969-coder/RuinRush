import {PI,random,smooth,sin,cos,mix} from './race.js';

// The second set of landmarks uses a separate random stream so edits to the route
// never move the opening's photographed trees, rocks or foliage.
export function canyon({add,guardian,gate}){
  const rand=random(106371),R=(a,b)=>mix(a,b,rand());
  const both=[-1,1];
  const ridge=(s,x,y,w,d,scale=1)=>{
    add('cliff',s,x,y,[w,82*scale,d],R(-.24,.24),0,'ridge');
    // The summit has a separate layer of distant, silhouetted trees.
    add('crown',s,x,y+3.17*scale,[w*.74,6.35*scale,d*.72],R(-.25,.25),0,'ridge')
  };
  function planting(s,k,thick=true){
    add('turf',s,k*12.36,-.79,[1.13,1.29,1.28]);
    if(thick){
      add(rand()>.48?'palm':'palm2',s,k*R(10.4,13.4),-.44,R(.72,1.52),R(-3,3));
      if(rand()<.69)add('tree',s,k*R(14.2,17.17),-1.5,R(.95,1.55),R(0,2*PI));
      if(rand()>.48)add('vine',s,k*R(8.3,11.7),R(9,12),R(.81,1.33),R(0,PI))
    }
    add('rubble',s,6.56*k,-.05,.95,k<0?PI:0);
    for(let j=0;j<4;j++){
      const d=s+j*1.933;
      if(thick||j%2)add(rand()<.28?'bush':'plant',d,k*R(7.39,9.4),-.28,R(.68,1.45),R(0,6.2));
      if(j%2)add('fern',d,k*R(6.8,7.72),-.16,R(.73,1.36),R(0,6.2));
      add('grass',d,k*6.43,.079,R(.37,.73),R(0,6.2))
    }
  }

  for(const k of both){
    // A brief shaft of sun interrupts the second apex before the waterfall.
    for(let s=331;s<446;s+=R(6.5,7.78))planting(s,k,!(k===-1&&s<366));
    for(let s=344;s<437;s+=R(15,22))ridge(s,k*R(30,39),R(5,16),R(9,14),R(11,15));
    for(let s of [336,377,391,418,435]){
      add('wall',s,k*10.21,-.71,1.34,-k*PI/2);
      add('vine',s,k*8.71,3.29,1.04,-k*PI/2)
    }
    for(let s=315;s<927;s+=7.35){
      add('post',s,k*6.03,0,[.775,R(.77,1.08),1.23]);
      if(s>471&&s<904&&rand()<.3)add('column',s,k*7.56,-2.4,R(.51,.84),-k*.64);
    }
    for(const s of [447,461,471]){
      ridge(s,k*21.2,R(13,27),8,9);
      add('vine',s,k*9.48,12.36,1.62,-k*PI*.5)
    }
    for(const [s,x,y,w] of [[458,26,19.83,24],[516,46,21.7,20],[647,49,17.46,18]]){
      add('crown',s,k*x,22.55,[8,6.51,w*.81],0,0,'ridge');
      add('palm',s+3,k*x,y+.5,1.28,k*1.71)
    }
    // The canyon is open at road level. Isolated rock stacks carry the sentinels.
    for(let s=479;s<700;s+=R(14,24)){
      if((s>559&&s<627)||(s>493&&s<532))continue;
      ridge(s,k*R(24,31),R(-9,5),R(7.2,10),R(9,11));
    }
    for(let s=480;s<890;s+=R(16,32)){
      const onBend=s>713;
      ridge(s,k*R(onBend?54:66,89),R(4,44),R(10,19),R(12,18),R(1.12,1.49))
    }
    for(const s of [478,507,574,592,633,668,704,873,906,925]){
      add('column',s,k*8.98,-2.06,R(1.38,1.86),-k*.4);
      add('vine',s-1,k*7.39,6.7,R(.7,.99),-.5*k)
    }
    for(const s of [483,490,533,540,554,561,586,652,661,668,676,683,690,699,707,715])
      planting(s,k,s===533||s===561||s>655);
    for(const [s,x,scale,y,angle] of [[496,19.51,2.47,-11.84,.57],[647,20.16,2.69,-12.66,.61]]){
      guardian(s,k,x,scale,y,angle);
      ridge(s+1,k*(x+2.57),y-1.14,10.84,9.95)
    }
    // A rock wall inside a bend, a long open drop beyond the opposite kerb.
    for(let s=722;s<880;s+=R(7.34,8.51)){
      const inland=(s<800?1:-1)===k;
      if(inland||s>852){
        planting(s,k,s>852||rand()>.38);
        if(rand()>.39)ridge(s,k*24.75,R(3,17),R(8,11),R(9,12))
      }else if(rand()<.33)ridge(s,k*R(31,47),R(-17,-7),9,9)
    }
    for(let s of [883,902,921]){
      ridge(s,k*R(22,28),R(-15,2),8.9,11.2);
      add('palm',s,k*12.91,-2.67,1.15,k*.57)
    }

    // Draw the walls of the gorge in the unsplit track frame so the bypass
    // cannot push a hillside, shrub or temple into either driving corridor.
    for(let s=947;s<1094;s+=R(17,26)){
      const x=k===1?R(75,94):R(-78,-53);
      const height=R(-12,27),radius=R(9,16);
      ridge(s,x,height,radius,radius*1.04,1.21);
      ridge(s+6,x+k*32,height+R(13,29),radius*1.11,radius*1.24,1.5)
    }
    for(const s of [963,1007,1037]){
      const x=k===1?56:-32;
      ridge(s,x,-22+7*sin(s),8.52,8.19)
    }
    for(let s=949;s<1087;s+=5.4){
      // These lane markers follow the deck's own cross section. At the fork
      // and merge only its outside edges receive a bollard.
      if(s>958&&s<1059||k>0)add('post',s,k*6.127,0,[.68,.98,.88]);
      if(s>1048&&(s<1063||k<0)){
        add('post',s,k*(4.16+1.88*smooth(1056,1073,s)),0,[.738,1.09,1.08],0,0,'high')
      }
      if(s<959&&k<0)add('post',s,-6.07,0,.859,0,0,'high')
    }
    // Raised landing, framed in gold but clear of both camera and wheels.
    for(const s of [1051,1064])add('column',s,k*5.92,-1.18,.86,-k*.17,0,'high');

    // Last stretch: a ceremonial causeway opens onto the steps of the sun temple.
    for(let s=1100;s<1236;s+=7.35){
      add('post',s,k*6.03,0,[.775,R(.91,1.19),1.23]);
      if(s>1114)planting(s,k,s>1124&&s<1185&&rand()>.58)
    }
    for(let s=1110;s<1278;s+=R(16,24))
      ridge(s,k*R(29,53),R(-8,4),R(9,14),R(11,17));
    for(const s of [1104,1112,1120,1141,1158,1172,1187,1207,1217]){
      add('column',s,k*8.73,-.79,1.22+(s%4)*.051,-k*.25);
      add('fern',s-.94,k*7.98,.37,1.17,s*.91)
    }
    guardian(1131,k,18.94,2.35,-5.36,.33);
    guardian(1210,k,19.19,2.51,-3.27,.42);
    for(const s of [1131,1210])ridge(s,k*21.19,-5.98,10.43,12.96)
  }
  for(const [s,k,x,scale,y,angle] of [[549,-1,19.51,2.42,-8.03,.43],[572,1,22.48,2.88,-12.84,.64],[715,-1,18.93,2.31,-5.49,.46],[849,1,19.92,2.26,-7.1,.88],[926,-1,24.28,2.86,-14.8,.81]]){
    guardian(s,k,x,scale,y,angle);
    ridge(s+2.76,k*(x+1.73),y-.42,11.56,12.15)
  }
  for(const s of [243,396,446,694,888,1199.98])gate(s);
  // Trees grow on both sides of the narrow channels at the falls' crest.
  for(const [s,x,y,w] of [[598,47,21.3,19],[615,-45,19.73,35],[762,-50,14.89,24],[845,51,19.14,20],[932,-65,19.88,26],[994,79,13.3,45],[1056,-65,12.92,27],[1082,81,17.41,29]]){
    for(const k of both){
      add('crown',s+k*w*.31,x,y+2.14,[7.61,6.69,w*.44],0,0,'ridge');
      add(k>0?'palm':'palm2',s+k*w*.27,x,y+.38,k>0?1.09:1.34,k*1.64,0,'ridge')
    }
  }
  // Piers stop under the deck, including the lower valley route.
  for(let s=437;s<1221;s+=22.5){
    // The skewed bypass deck is the steepest part of the track. Bury pier
    // shoulders far enough that their outer corners stay below the roadway.
    const height=s>950&&s<1074?-1.99:-.55;
    add('pier',s,0,height,1)
  }
  for(const s of [958,1049,1067,1083])add('pier',s,0,-.79,s===1049?.66:.87,0,0,'high');
  add('cliff',1267,0,-10.87,[72,92,55]);
  add('shrine',1266,0,1.15,1.83);
  // A second silhouette is visible over the gorge before the bridge fails.
  add('shrine',1146,-44.58,-4.82,.92,.49);
  add('cliff',1148,-44.76,-11.5,[34.11,89,32.2]);
  // Guardians stand apart at the lip of the gorge in silhouette.
  add('shrine',1132,54.86,-7.25,.966,-.44);
  add('cliff',1133,54.86,-13.28,[37,89,34.18]);
  for(const k of both){
    add('column',1105,34.1*k,-6.82,2.83,-k*.39);
    ridge(1105,34.1*k,-7.31,8,9);
    add('palm',1108,32.62*k,-5.07,1.16,k*.44);
    add('palm2',1101,37.27*k,-5.71,1.2,k*.58)
  }
}
