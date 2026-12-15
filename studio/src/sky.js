import * as T from "three";
export function atmosphere(time, sun, moon, cover) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      moon: { value: moon },
      sun: { value: sun },
      clock: time,
      cover,
    },
    vertexShader: `
 varying vec3 d;
 void main(){d=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}`,
    fragmentShader: `
 varying vec3 d;
 uniform vec3 sun,moon;
 uniform float clock,cover;
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 v=normalize(d);float h=max(0.,v.y),mu=max(0.,dot(v,sun));
 float day=smoothstep(-.21,.29,sun.y),warm=1.-smoothstep(.0,.47,abs(sun.y));
 vec3 haze=mix(vec3(.74,.85,1.),vec3(1.42,.51,.22),warm);
 float night=1.-smoothstep(-.28,.055,sun.y);
 vec3 sky=mix(haze,vec3(.07,.24,.52),pow(h,.47))*day;
 sky+=mix(vec3(.035,.067,.135),vec3(.002,.004,.017),smoothstep(.0,.72,h))*(1.-day);
 // Unit direction mapped into a grid of tiny irregular star clusters.
 vec2 stars=v.xz/(1.+h)*365.;
 vec2 cell=floor(stars);
 float seed=hash(cell);
 vec2 center=vec2(hash(cell+81.),hash(cell+53.))*.7+.15;
 float sparkle=(1.-smoothstep(.0,.27,length(fract(stars)-center)))*step(.989,seed);
 sky+=vec3(.74,.83,1.)*sparkle*night*smoothstep(.06,.38,h)*(.42+.35*hash(cell+193.));
 float md=length(v-moon);
 float detail=noise(v.xy*230.)*.44+noise(v.xy*90.)*.56;
 sky+=night*vec3(.68,.80,1.)*(.095*exp(-9.*md)+.32*exp(-45.*md)+(1.-smoothstep(.019,.022,md))*(.93+detail*2.));
 
 sky+=day*vec3(1.,.56,.23)*(.52*pow(mu,7.)+pow(mu,180.)*2.+smoothstep(.99976,.99988,mu)*14.);
 vec2 p=v.xz/(h+.035)*1.9+clock*.008;
 float cloud=.57*noise(p)+.26*noise(p*2.1)+.12*noise(p*4.7)+.05*noise(p*9.8);
 sky=mix(sky,mix(vec3(.43,.49,.58),vec3(1.41,1.29,1.14),smoothstep(.48,.79,cloud))*day*(1.+mu*mu)+night*vec3(.037,.058,.106)*(.45+.55*cloud),smoothstep(.52,.72,cloud)*smoothstep(.0,.16,h)*(.85-night*.44));
 // Directional blue scattering and a narrow forward aerosol lobe.
 float viewAir=1./(.13+max(v.y,0.));
 float rayleigh=.05968*(1.+mu*mu);
 float mie=.07958*(1.-.76*.76)/pow(1.+.76*.76-1.52*mu,1.5);
 sky+=day*(1.-exp(-.17*viewAir))*(rayleigh*vec3(.21,.44,1.04)+mie*vec3(1.,.75,.45)*.54);
 vec3 blanket=mix(vec3(.018,.028,.048),vec3(.39,.46,.54),day)*(.43+.85*cloud);
 sky=mix(sky,blanket,cover*smoothstep(.04,.43,cloud+.25*cover));
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(1, 24, 12), material);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  return sky;
}
