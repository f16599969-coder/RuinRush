import * as T from 'three';
import {point,random,split} from './race.js';

// Current and foam are anchored in the gorge. A small repeating noise table
// supplies the eddies, chop and glints without another full-scene render.
export function river(scene){
  const rnd=random(2664),data=Uint8Array.from({length:256*256*4},()=>rnd()*256);
  const field=new T.DataTexture(data,256,256);
  field.minFilter=field.magFilter=T.LinearFilter;field.wrapS=field.wrapT=T.RepeatWrapping;field.needsUpdate=true;
  const q=point(1000),time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{current:{value:field},tm:time,basin:{value:new T.Vector2(q.x-split(1000,false),q.z)}},
    vertexShader:`
      varying vec3 pos;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 pos;
      uniform sampler2D current;
      uniform vec2 basin;
      uniform float tm;
      vec3 eddies(vec2 p){return texture2D(current,(p+.5)/256.).rgb;}
      float plume(vec2 p,vec2 center,vec2 radius){
        return 1.-smoothstep(.32,1.45,length((p-center)/radius));
      }
      void main(){
        vec2 p=pos.xz-basin;
        vec2 coord=p*vec2(.158,.061)+vec2(tm*.06,tm*.42);
        vec3 curl=eddies(coord*.39)-.5;
        vec2 st=coord+curl.xy*.88;
        vec3 flow=eddies(st);
        vec3 riffle=eddies(st*4.+flow.xy*.61-vec2(0.,2.5*tm));
        vec3 fine=eddies(st*vec2(13.,23.)+riffle.xy*1.33+tm*.62);
        float depth=clamp(.47*curl.z+.47*flow.r+.32*riffle.y+.2*fine.b,0.,1.);
        vec3 base=mix(vec3(.002,.039,.061),vec3(.051,.311,.342),depth);
        vec2 spray=p+6.7*(flow.xy-.5)+1.7*(riffle.rg-.5);
        float pool=plume(spray,vec2(-43.,-56.),vec2(21.,27.))+plume(spray,vec2(58.,6.),vec2(20.,33.))
                  +plume(spray,vec2(-43.,67.),vec2(14.,27.))+plume(spray,vec2(62.,-83.),vec2(21.,20.));
        float white=smoothstep(.6,1.16,pool*.57+fine.x*.28+riffle.g*.41);
        float glitter=smoothstep(.825,.96,fine.y*.51+riffle.b*.28+flow.x*.21);
        base+=vec3(.43,.49,.46)*glitter;
        base=mix(base,vec3(.85,.98,.93),clamp(white+pool*.256,0.,1.));
        float fog=smoothstep(104.,277.,length(pos-cameraPosition));
        gl_FragColor=vec4(mix(base,vec3(.43,.678,.687),.042+.958*fog),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const surface=new T.Mesh(new T.PlaneGeometry(2600,2600),mat);
  surface.rotation.x=-Math.PI*.5;surface.position.set(0,-62,-670);scene.add(surface);
  return t=>time.value=t
}
