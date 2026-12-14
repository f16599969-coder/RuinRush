// End card in the original 1920x1080 film typography coordinate system.
export function challenge(c, t, {smooth, white, yellow, condensed, cn, text, fill, gradient, glow, stripes}) {
  if(t<16)return;
  const rise=smooth(16,28,t);
  const score=smooth(20,33,t);
  const invite=smooth(29,42,t);
  c.save();
  c.translate(122,618);c.rotate(-.042);
  c.save();c.globalAlpha=rise;
  c.translate(-40*(1-rise),0);
  glow(.42);stripes(9,-33,30);
  c.transform(1,0,-.125,1,0,0);
  text('1200',80,0,48,yellow,condensed,400,0,1.2);
  text('米挑战',193,-1,38,white,cn,900,.8,4);
  fill(gradient(352,0,644,0,'#ffdd7ec0','#ffda6700'),350,-19,302*rise,2);
  c.restore();
  c.save();c.globalAlpha=score;glow(.82);
  c.translate(-1,137+15*(1-score));c.transform(1,0,-.13,1,0,0);
  const metal=gradient(0,-125,0,3,'#fff2a2','#ffcb26','#ff9e11');
  text('40.54',-6,0,126,metal,condensed,400,0,-2);
  text('秒',285,-5,45,yellow,cn,900,1.2);
  c.restore();
  c.save();c.globalAlpha=invite;glow(.66);
  c.translate(350,137+12*(1-invite));c.transform(1,0,-.115,1,0,0);
  fill('#ffe9ae99',0,-63,2,58);
  text('你能更快吗？',24,-14,36,white,cn,900,1.3,.8);
  c.restore();c.restore()
}
