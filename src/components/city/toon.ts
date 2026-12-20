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
 *  - Comic hatching (the Borderlands note, technique only): fine diagonal
 *    strokes over surfaces in dim light, cross-hatched in the dimmest, faded
 *    out near lamps and with distance. Driven by the light each pixel gets,
 *    so it complements the static strokes baked into the props' textures.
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
  // neutral slate (linear; about sRGB #3a3640), so shadowed walls still read
  // without a purple cast: violet belongs to the sky and the neon.
  #define TOON_FLOOR vec3( 0.042, 0.038, 0.046 )
  // Comic hatching: stroke spacing in buffer pixels (so finer on high-DPI
  // screens), the irradiance below which strokes start, how dark a stroke is,
  // and the distance range over which hatching fades out.
  #define TOON_HATCH_SPACING 7.0
  #define TOON_HATCH_LIGHT 2.2
  #define TOON_HATCH_STRENGTH 0.3
  #define TOON_HATCH_FADE vec2( 22.0, 60.0 )
  // Hard comic-book band edges (a hair of softening against aliasing).
  float toonBand( const in float d ) {
    float mid = smoothstep( -0.345, -0.32, d );
    float lit = smoothstep( 0.32, 0.345, d );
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

  // Hatching, after all the light is in (aomap_fragment runs right after
  // lights_fragment_end in the standard and Lambert shaders; TOON_BAND is only
  // defined in those, so unlit materials skip it).
  C.aomap_fragment += /* glsl */ `
#if defined( TOON_BAND ) && ! defined( NO_TOON )
{
  const vec3 toonLuma = vec3( 0.2126, 0.7152, 0.0722 );
  // Roughly the irradiance reaching this pixel: lit colour over albedo.
  vec3 toonLit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float toonE = dot( toonLit, toonLuma ) * PI / max( dot( diffuseColor.rgb, toonLuma ), 0.02 );
  float toonS = TOON_HATCH_SPACING;
  vec2 toonP = gl_FragCoord.xy;
  // Distance (px) to the nearest stroke, one set leaning each way.
  float toonD1 = abs( fract( ( toonP.x + toonP.y ) / toonS ) - 0.5 ) * toonS * 0.7071;
  float toonD2 = abs( fract( ( toonP.x - toonP.y ) / toonS ) - 0.5 ) * toonS * 0.7071;
  // Broken here and there, like strokes drawn by hand.
  vec2 toonCell = floor( toonP / ( toonS * 1.6 ) );
  float toonB1 = step( 0.28, fract( sin( dot( toonCell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) );
  float toonB2 = step( 0.28, fract( sin( dot( toonCell, vec2( 39.3468, 11.135 ) ) ) * 43758.5453 ) );
  float toonL1 = ( 1.0 - smoothstep( 0.35, 1.0, toonD1 ) ) * toonB1;
  float toonL2 = ( 1.0 - smoothstep( 0.35, 1.0, toonD2 ) ) * toonB2;
  float toonShade1 = 1.0 - smoothstep( TOON_HATCH_LIGHT * 0.75, TOON_HATCH_LIGHT, toonE );
  float toonShade2 = 1.0 - smoothstep( TOON_HATCH_LIGHT * 0.4, TOON_HATCH_LIGHT * 0.55, toonE );
  float toonNear = 1.0 - smoothstep( TOON_HATCH_FADE.x, TOON_HATCH_FADE.y, length( vViewPosition ) );
  float toonHatch = max( toonL1 * toonShade1, toonL2 * toonShade2 ) * toonNear * TOON_HATCH_STRENGTH;
  reflectedLight.directDiffuse *= 1.0 - toonHatch;
  reflectedLight.indirectDiffuse *= 1.0 - toonHatch;
}
#endif
`;

  // Metals read as their colour (painted, not chrome).
  C.metalnessmap_fragment += /* glsl */ `
#ifndef NO_TOON
  metalnessFactor *= 0.3;
#endif
`;
}
