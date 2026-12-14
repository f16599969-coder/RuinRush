// 144 BPM. Entries use a start beat, camera, and start/end distance on the actual run.
// The open stretch at the end of each entry cuts directly to the following lens.
export const edit=[
 [0,'head',0,0], [2,'lamp',0,0], [3,'rim',55,62],
 [4,'hook',943,971], [7,'black',0,0],
 [8,'temple',1,26],[10,'tow',26,42],
 [12,'wheel',43,46],[13,'decal',44,46],[14,'jet',46,67],
 [16,'gate',72,107],[19,'puddle',107,116],[20,'swerve',116,158],
 [23,'apex',245,267],[24,'kick',267,290],[26,'drift',290,324],[28,'back',340,366],[30,'out',366,397],
 [32,'hop',406,439],[34,'veil',439,452],[35,'falls',452,514],
 [37,'rock',517,558],[39,'column',587,618],
 [40,'arc',723,772],[43,'spin',776,788],[44,'cliff',810,856],
 [46,'choose',873,897],[48,'break',897,913],[50,'blaze',906,932],
 [52,'runup',932,959],[54,'flight',959,985],[56,'glide',985,1025],
 [58.5,'dock',1025,1047],[60,'slam',1047,1066],[61,'blast',1066,1097],
 [62,'last',1158,1185],[63.25,'finish',1185,1200],
 [64,'title',0,0]
];
export const cuts=edit.map(([b,id,start,end],i)=>({b,id,start,end,in:Math.round(b*25),out:Math.round((edit[i+1]?.[0]||72)*25)}));
export const locate=f=>cuts.findLast(c=>c.in<=f);
export function meter(c,k){
 // A short pull-away or settling ramp to let the driver and jump apex read.
 const delay=['temple','out','runup','wheel','cliff','blast','choose','swerve'].includes(c.id)?.36:
     ['gate','puddle','hook','kick','glide','falls','last','break'].includes(c.id)?-.30:0;
 const p=k-delay*k*(1-k);
 return c.start+(c.end-c.start)*p
}

