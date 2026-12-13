// Shared measurements for tools/model-report.mjs and tools/compress-models.mjs.
import { getBounds } from '@gltf-transform/functions';

/** A model's largest dimension (m), surface area (m², in world space) and triangle count. */
export function modelStats(doc) {
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const b = getBounds(scene);
  const size = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
  let area = 0;
  let tris = 0;
  scene.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const idx = prim.getIndices();
      const count = idx ? idx.getCount() : pos.getCount();
      tris += Math.floor(count / 3);
      const p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      const el = [0, 0, 0];
      for (let i = 0; i + 2 < count; i += 3) {
        for (let k = 0; k < 3; k++) {
          pos.getElement(idx ? idx.getScalar(i + k) : i + k, el);
          p[k] = transform(m, el);
        }
        area += triangleArea(p[0], p[1], p[2]);
      }
    }
  });
  return { size, area, tris };
}

/**
 * Each texture: resolution, bytes, GPU memory (RGBA8 plus mipmaps) and texel
 * density, assuming it is an atlas spread over the whole surface. Small label
 * textures (under 512 px) report no density: they cover one panel, not the model.
 */
export function textureStats(doc, area) {
  return doc
    .getRoot()
    .listTextures()
    .map((t) => {
      const [width, height] = t.getSize() ?? [0, 0];
      const bytes = t.getImage()?.byteLength ?? 0;
      const slots = [
        ...new Set(
          t
            .listParents()
            .filter((p) => p.propertyType === 'Material')
            .flatMap((mat) => slotsOf(mat, t)),
        ),
      ];
      const atlas = Math.max(width, height) >= 512;
      const density = atlas && area > 0 ? Math.sqrt((width * height) / area) : 0;
      return { texture: t, name: t.getName() || t.getURI(), width, height, bytes, gpu: width * height * 4 * (4 / 3), slots, density, atlas };
    });
}

function slotsOf(mat, tex) {
  const out = [];
  if (mat.getBaseColorTexture() === tex) out.push('color');
  if (mat.getMetallicRoughnessTexture() === tex) out.push('metalRough');
  if (mat.getNormalTexture() === tex) out.push('normal');
  if (mat.getEmissiveTexture() === tex) out.push('emissive');
  if (mat.getOcclusionTexture() === tex) out.push('occlusion');
  return out;
}

function transform(m, [x, y, z]) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}

function triangleArea(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const x = u[1] * v[2] - u[2] * v[1];
  const y = u[2] * v[0] - u[0] * v[2];
  const z = u[0] * v[1] - u[1] * v[0];
  return Math.sqrt(x * x + y * y + z * z) / 2;
}
