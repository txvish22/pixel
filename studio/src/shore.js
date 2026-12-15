import * as T from "three";

// One byte per grid vertex is sufficient for the first four metres of water.
// Map exact terrain vertices onto texel centres, including after brush strokes.
export function shoreline(water, land, settings, climate) {
  const side = settings.resolution + 1,
    pixels = new Uint8Array(side * side);
  const texture = new T.DataTexture(pixels, side, side, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  function refresh() {
    const pos = land.g.attributes.position;
    for (let i = 0; i < pixels.length; i++)
      pixels[i] = Math.round(
        T.MathUtils.clamp(0.5 - pos.getY(i) / 8, 0, 1) * 255,
      );
    texture.needsUpdate = true;
  }
  refresh();
  const m = water.material;
  m.uniforms.bed = { value: texture };
  m.uniforms.rain = climate.rain;
  m.uniforms.grid = { value: side };
  m.uniforms.size.value = 6;
  m.fragmentShader =
    `uniform sampler2D bed; uniform float grid,rain;\n` +
    m.fragmentShader
      .replace(
        "vec3 diffuseLight = vec3(0.0);",
        `
   vec2 uvBed=((worldPosition.xz/320.+.5)*(grid-1.)+.5)/grid;
   float depth=max(0.,(texture2D(bed,uvBed).r-.5)*8.);
   float shallow=exp(-depth*1.62);
   vec2 wave=vec2(sin(worldPosition.z*2.7+time*2.),cos(worldPosition.x*1.27+time*1.27));
   surfaceNormal.xz+=wave*.019+rain*getNoise(worldPosition.zx*64.).xy*.42;
   surfaceNormal=normalize(surfaceNormal);
   vec3 diffuseLight = vec3(0.0);`,
      )
      .replace(
        "vec3 outgoingLight = albedo;",
        `
   float edge=(1.-smoothstep(.02,.27,depth))*(.34+.27*sin(depth*25.+time*3.+noise.x*4.));
   vec3 shelf=vec3(.12,.24,.17)*(.24+sunColor);
   vec3 outgoingLight=mix(albedo*vec3(.52,.94,1.01),shelf,shallow*(1.-reflectance)*.79)
                     +edge*sunColor*.21;`,
      );
  return { refresh, dispose: () => texture.dispose() };
}
