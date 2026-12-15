import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Work in linear light up to the final display pass. The camera matrices are
// explicit because FullScreenQuad renders with its own orthographic camera.
const vertexShader = `
varying vec2 st;
void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const blur = `
uniform sampler2D source;
uniform vec2 axis;
uniform bool extractLight;
varying vec2 st;
vec3 tap(float x){
  vec3 c=texture2D(source,st+axis*x).rgb;
  float l=max(c.r,max(c.g,c.b));
  return extractLight ? c*smoothstep(.84,2.2,l) : c;
}
void main(){
  vec3 c=.227027*tap(0.)+.316216*(tap(1.385)+tap(-1.385))
         +.070270*(tap(3.231)+tap(-3.231));
  gl_FragColor=vec4(c,1.);
}`;

const composite = `
uniform mat4 eyeWorld;
uniform sampler2D image, zBuffer, glow;
#if STEPS > 0
uniform highp sampler2DShadow shadowDepth;
uniform mat4 sunMatrix;
uniform float shafts;
float shaftsLit(vec3 ray){
 float dist=min(36.,length(ray));
 vec3 offset=normalize(ray)*(dist/float(STEPS));
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 coord=(sunMatrix*vec4(eyeWorld[3].xyz+offset*jitter,1.)).xyz;
 vec3 stepUV=mat3(sunMatrix)*offset;
 float path=0.;
 for(int i=0;i<STEPS;i++){
   float lit=texture(shadowDepth,coord);
   vec2 edge=min(coord.xy,1.-coord.xy);
   path+=lit*smoothstep(.0,.05,min(edge.x,edge.y))*exp(-.025*float(i)*length(offset));
   coord+=stepUV;
 }
 return path*dist/float(STEPS);
}
#endif
uniform mat4 inverseProjection;
uniform vec3 hazeTint, sun, lightTint;
uniform float density, bloom, saturation, warmth, occlusion, sunPower;
uniform vec2 texel;
varying vec2 st;
vec3 eye(vec2 uv){
  vec4 point=inverseProjection*vec4(2.*uv-1.,texture2D(zBuffer,uv).r*2.-1.,1.);
  return point.xyz/point.w;
}
// Spiral sampling in view space. Reject unrelated surfaces behind silhouettes.
float visibility(vec3 p, vec3 n){
  float sum=0.;
  float r=clamp(.76/max(.001,length(dFdx(p))),2.,36.);
  for(int i=0;i<TAPS;i++){
    float a=float(i)*2.399963;
    vec2 delta=vec2(cos(a),sin(a))*r*(float(i)+.7)/float(TAPS);
    vec3 v=eye(clamp(st+delta*texel,vec2(0.),vec2(1.)))-p;
    float d=length(v);
    sum+=max(0.,(dot(n,v)-.008)/max(d,.001)-.085)*(1.-smoothstep(.18,1.25,d));
  }
  return 1.-min(.54,occlusion*sum*2.7/float(TAPS));
}
void main(){
  vec3 rgb=texture2D(image,st).rgb;
  vec3 p=eye(st);
  vec3 normal=cross(dFdx(p),dFdy(p));
  normal/=max(length(normal),.00000001);
  float ao=visibility(p,normal);
  if(texture2D(zBuffer,st).r < .999999){
    rgb*=ao;
    // Analytic optical depth through exponentially stratified valley mist.
    vec3 ray=mat3(eyeWorld)*p;
    float falloff=clamp(ray.y*.065,-10.,10.);
    float integral=abs(falloff)<.001 ? 1. : (1.-exp(-falloff))/falloff;
    float depth=density*length(ray)*min(2.,integral*exp(clamp(-eyeWorld[3].y*.065,-10.,3.)));
    float mu=dot(normalize(ray),sun);
    float scatter=(.09+.14*mu*mu)+.38*pow(max(mu,0.),12.);
    rgb=mix(rgb,hazeTint+lightTint*scatter*sunPower*.21,1.-exp(-depth*.62));
  }
  #if STEPS > 0
  vec3 viewRay=mat3(eyeWorld)*p;
  float facing=max(0.,dot(normalize(viewRay),sun));
  float phase=.06+.65*pow(facing,5.);
  if(shafts>0.&&density>0.)rgb+=lightTint*sunPower*phase*density*shaftsLit(viewRay)*shafts;
  #endif
  rgb+=texture2D(glow,st).rgb*bloom;
  float l=dot(rgb,vec3(.2126,.7152,.0722));
  rgb=mix(vec3(l),rgb,saturation)*vec3(1.+warmth*.22,1.,1.-warmth*.22);
  gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function film(renderer, settings, light, direction) {
  const ultra = settings.quality === "Ultra";
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const effects = settings.quality !== "Eco" && hdr;
  const target = new T.WebGLRenderTarget(1, 1, {
    type,
    samples: Math.min(renderer.capabilities.maxSamples, ultra ? 4 : 2),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const horizontal = new T.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
  });
  const vertical = horizontal.clone();
  const u = (value) => ({ value });
  const kernel = {
    source: u(target.texture),
    axis: u(new T.Vector2()),
    extractLight: u(true),
  };
  const controls = {
    image: u(target.texture),
    zBuffer: u(target.depthTexture),
    glow: u(vertical.texture),
    inverseProjection: u(null),
    eyeWorld: u(null),
    hazeTint: u(null),
    sun: u(direction),
    density: u(0),
    shadowDepth: u(null),
    sunMatrix: u(light.shadow.matrix),
    shafts: u(0),
    lightTint: u(light.color),
    sunPower: u(0),
    bloom: u(0),
    saturation: u(1),
    warmth: u(0),
    occlusion: u(0),
    texel: u(new T.Vector2()),
  };
  function pass(fragmentShader, uniforms) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      defines: {
        STEPS: effects ? (ultra ? 40 : 20) : 0,
        TAPS: effects ? (ultra ? 12 : 7) : 1,
      },
      depthTest: false,
      depthWrite: false,
    });
  }
  const blurMaterial = pass(blur, kernel),
    output = pass(composite, controls);
  const quad = new FullScreenQuad(output);
  return {
    effects,
    render(scene, camera) {
      const { width: w, height: h } = renderer.domElement;
      target.setSize(w, h);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      controls.shadowDepth.value = light.shadow.map?.depthTexture ?? null;
      controls.shafts.value = settings.shafts;
      const bloom = effects ? settings.bloom : 0;
      if (bloom > 0) {
        const bw = Math.max(1, w >> 2),
          bh = Math.max(1, h >> 2);
        horizontal.setSize(bw, bh);
        vertical.setSize(bw, bh);
        quad.material = blurMaterial;
        kernel.source.value = target.texture;
        kernel.axis.value.set(1 / bw, 0);
        kernel.extractLight.value = true;
        renderer.setRenderTarget(horizontal);
        quad.render(renderer);
        kernel.source.value = horizontal.texture;
        kernel.axis.value.set(0, 1 / bh);
        kernel.extractLight.value = false;
        renderer.setRenderTarget(vertical);
        quad.render(renderer);
      }
      controls.glow.value = bloom > 0 ? vertical.texture : target.texture;
      controls.texel.value.set(1 / w, 1 / h);
      controls.inverseProjection.value = camera.projectionMatrixInverse;
      controls.eyeWorld.value = camera.matrixWorld;
      controls.hazeTint.value = scene.fog.color;
      controls.sunPower.value = light.intensity;
      controls.density.value = camera.isOrthographicCamera
        ? 0
        : scene.fog.density;
      controls.bloom.value = bloom;
      controls.occlusion.value = effects ? settings.occlusion : 0;
      controls.saturation.value = settings.saturation;
      controls.warmth.value = settings.warmth;
      quad.material = output;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      for (const resource of [
        target,
        horizontal,
        vertical,
        blurMaterial,
        output,
        quad,
      ])
        resource.dispose();
    },
  };
}
