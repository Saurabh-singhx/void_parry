import * as THREE from 'three';

/** Suppress the pale atlas blemishes and noisy bump bake in HeroPBR. */
export function cleanHeroMaterial(material: THREE.MeshStandardMaterial): void {
  if (material.name !== 'HeroPBR') return;
  material.normalMap = null;
  material.roughnessMap = null;
  material.metalnessMap = null;
  material.roughness = 0.85;
  material.metalness = 0;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.heroClothColor = { value: new THREE.Color('#1c2433') };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeroRestHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeroRestHeight = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 heroClothColor;\nvarying float vHeroRestHeight;')
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  float brightest = max(max(sampledDiffuseColor.r, sampledDiffuseColor.g), sampledDiffuseColor.b);
  float darkest = min(min(sampledDiffuseColor.r, sampledDiffuseColor.g), sampledDiffuseColor.b);
  float saturation = (brightest - darkest) / max(brightest, 0.0001);
  // Preserve saturated cyan piping and the light soles. The shipped hero's
  // rest-pose coordinates are in metres; the sole ends below 0.16 m.
  float blemish = smoothstep(0.035, 0.09, darkest)
    * (1.0 - smoothstep(0.35, 0.65, saturation))
    * smoothstep(0.14, 0.18, vHeroRestHeight);
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, heroClothColor, blemish);
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  material.customProgramCacheKey = () => 'hero-clean-cloth-v1';
}
