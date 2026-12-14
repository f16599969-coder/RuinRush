import * as T from 'three';
import {SUN} from './sky.js';
import {smooth} from './race.js';

// Approximate the integral of light scattered toward the eye. Four depth-tested slices
// share the stabilized key light depth map. The leaves and the car really occlude light.
export function atmosphere(group,sun,small){
  const uniforms={atlas:{value:null},worldFromView:{value:new T.Matrix4()},fromNDC:{value:new T.Matrix4()},
    sunMatrix:{value:sun.shadow.matrix},heading:{value:SUN},strength:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform mat4 worldFromView,fromNDC;
      varying vec3 sight;
      varying float depth;
      void main(){
        float layer=float(gl_InstanceID);
        depth=6.3+layer*5.8;
        vec4 v=fromNDC*vec4(position.xy,0.,1.);
        sight=(worldFromView*vec4(v.xyz/(-v.z),0.)).xyz;
        gl_Position=projectionMatrix*vec4(v.xyz/(-v.z)*depth,1.);
      }
    `,
    fragmentShader:`
      uniform highp sampler2DShadow atlas;
      uniform vec3 heading;
      uniform float strength;
      uniform mat4 sunMatrix;
      varying vec3 sight;
      varying float depth;
      void main(){
        vec3 toSun=normalize(sight);
        float mu=max(.0,dot(toSun,heading));
        float jiggle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float light=0.;
        const int count=${small?2:6};
        for(int i=0;i<count;i++){
          float z=depth+(float(i)+jiggle-float(count)*.5)*(5.8/float(count));
          vec3 p=cameraPosition+sight*z;
          vec3 uv=(sunMatrix*vec4(p,1.)).xyz;
          vec2 bound=smoothstep(vec2(.01),vec2(.19),min(uv.xy,1.-uv.xy));
          light+=texture(atlas,uv)*bound.x*bound.y;
        }
        float haze=light/float(count)*(.33+2.5*mu*mu*mu)*strength;
        float gain=smoothstep(-.36,.37,toSun.y);
        gl_FragColor=vec4(vec3(1.,.745,.374),haze*(.42+.74*gain));
      }
    `});
  let planes=new T.InstancedMesh(new T.PlaneGeometry(2,2),material,4);
  planes.frustumCulled=false;planes.renderOrder=10;group.add(planes);
  planes.onBeforeRender=(renderer,scene,camera)=>{
    uniforms.atlas.value=sun.shadow.map.depthTexture;
    uniforms.worldFromView.value.copy(camera.matrixWorld);
    uniforms.fromNDC.value.copy(camera.projectionMatrixInverse)
  };
  return (s,scale)=>{
    uniforms.strength.value=.058+.025*smooth(32,76,s);
    planes.visible=scale>=.74;
  }
}
