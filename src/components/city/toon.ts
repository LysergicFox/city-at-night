import * as THREE from 'three';

/**
 * Cel shading for the whole city (docs/DESIGN.md §12a, style A), done by
 * patching three's shared lighting chunks instead of swapping materials:
 * every standard, physical and Lambert material (baked props, the building
 * kit, merged <Static> meshes, instanced boxes, models that stream in later)
 * lights in three flat bands, like MeshToonMaterial with a 3-tone ramp, while
 * keeping its own maps, glow, onBeforeCompile patches and every reference
 * code holds to it. Nothing recompiles at runtime and no draw calls are added.
 *
 *  - Direct light (moon, point lights) falls off in bands: lit, mid, shadow.
 *    Faces turned away still get the shadow band, as in a cel background,
 *    so nothing goes black. Distance falloff stays smooth (pools of light).
 *  - Specular highlights are toned down and metals read mostly as their
 *    colour: with no environment map, metal would otherwise go black.
 *  - Near-black albedos are lifted to a deep violet (lit materials only;
 *    neon, signs and the sky are unlit and untouched).
 *  - `material.defines.NO_TOON = ''` opts a material out.
 *
 * Patches shared shader chunks, so it must run before any material compiles
 * (CityScene does it with the height fog).
 */

let patched = false;

const BAND = /* glsl */ `
#ifndef TOON_BAND
#define TOON_BAND
#ifdef NO_TOON
  #define TOON_SPECULAR 1.0
#else
  #define TOON_SPECULAR 0.3
  // The ramp from the look samples (src/components/dev/look/lookFx.ts):
  // shadow, mid and lit in the ratio 0.32 : 0.62 : 1, split at N·L = -1/3
  // and +1/3. Scaled by TOON_ENERGY so that, averaged over every direction,
  // a light delivers about what it did with smooth shading: the city's
  // lights were set for that, and the bands would otherwise brighten it ~2.5×.
  #define TOON_ENERGY 0.5
  // No black surfaces in a painted background: the darkest albedo is a deep
  // violet (linear; about sRGB #2c2242), so shadowed walls still read.
  #define TOON_FLOOR vec3( 0.025, 0.016, 0.055 )
  float toonBand( const in float d ) {
    float mid = smoothstep( -0.36, -0.3, d );
    float lit = smoothstep( 0.3, 0.36, d );
    return mix( mix( 0.32, 0.62, mid ), 1.0, lit ) * TOON_ENERGY;
  }
#endif
#endif
`;

const DOT_NL = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
const DOT_NL_TOON = /* glsl */ `
#ifdef NO_TOON
  ${DOT_NL}
#else
  float dotNL = toonBand( dot( geometryNormal, directLight.direction ) );
#endif`;

function replaceOnce(chunk: string, find: string, replace: string, name: string): string {
  if (!chunk.includes(find)) {
    console.warn(`toon: ${name} has changed in this three.js version; left as is`);
    return chunk;
  }
  return chunk.replace(find, replace);
}

export function patchToon() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;

  // Standard and physical materials.
  let phys = C.lights_physical_pars_fragment;
  phys = replaceOnce(phys, DOT_NL, DOT_NL_TOON, 'RE_Direct_Physical');
  // Specular keeps the real N·L: three's GGX term relies on the irradiance
  // being zero for lights behind the surface, and spikes at grazing angles
  // otherwise (super-bright pixels that bloom across the whole screen).
  const SPEC = 'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;';
  phys = replaceOnce(
    phys,
    SPEC,
    /* glsl */ `
#ifdef NO_TOON
  ${SPEC}
#else
  reflectedLight.directSpecular += saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color * specularBRDF * material.multiScatteringCompensation * TOON_SPECULAR;
#endif`,
    'RE_Direct_Physical specular',
  );
  C.lights_physical_pars_fragment = BAND + phys;

  // Lambert materials.
  C.lights_lambert_pars_fragment = BAND + replaceOnce(C.lights_lambert_pars_fragment, DOT_NL, DOT_NL_TOON, 'RE_Direct_Lambert');

  // The albedo floor, where the lit materials set up their diffuse colour.
  const FLOOR = /* glsl */ `
#ifndef NO_TOON
  diffuseColor.rgb = max( diffuseColor.rgb, TOON_FLOOR );
#endif
`;
  C.lights_physical_fragment = FLOOR + C.lights_physical_fragment;
  C.lights_lambert_fragment = FLOOR + C.lights_lambert_fragment;

  // Metals read as their colour (painted, not chrome).
  C.metalnessmap_fragment += /* glsl */ `
#ifndef NO_TOON
  metalnessFactor *= 0.3;
#endif
`;
}
