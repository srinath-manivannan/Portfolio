// Builds the web-ready avatar: replaces the skin texture with the tone-matched one,
// removes redundant animation keys, converts textures to WebP and compresses geometry (Meshopt).
// Optionally attaches the face shapes made by make_face_shapes.py (mouthSmile, browUp).
// usage: node build_avatar.mjs <in.glb> <skinTexture.jpg|-> <out.glb> [webpQuality] [faceShapesDir]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [input, matched, output, quality = '88', shapesDir = ''] = process.argv.slice(2);
const FACE_SHAPES = ['mouthSmile', 'browUp'];
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
const root = doc.getRoot();

if (matched !== '-') {
  const body = root.listMaterials().find((m) => /body/i.test(m.getName()));
  if (!body) throw new Error('body material not found');
  body.getBaseColorTexture().setImage(fs.readFileSync(matched)).setMimeType('image/jpeg');
  console.log('skin texture replaced on', body.getName());
}
if (shapesDir) {
  const mesh = root.listMeshes().find((m) => /body/i.test(m.getName()));
  if (!mesh) throw new Error('body mesh not found');
  const prim = mesh.listPrimitives()[0];
  const count = prim.getAttribute('POSITION').getCount();
  const buffer = root.listBuffers()[0];
  for (const name of FACE_SHAPES) {
    const raw = fs.readFileSync(path.join(shapesDir, `${name}.f32`));
    const deltas = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    if (deltas.length !== count * 3) {
      throw new Error(`${name}: expected ${count * 3} values, got ${deltas.length}`);
    }
    const accessor = doc.createAccessor(`${name}_POSITION`).setType('VEC3').setArray(deltas).setBuffer(buffer);
    prim.addTarget(doc.createPrimitiveTarget(name).setAttribute('POSITION', accessor));
  }
  mesh.setWeights(FACE_SHAPES.map(() => 0));
  mesh.setExtras({ ...mesh.getExtras(), targetNames: FACE_SHAPES });
  console.log('face shapes attached:', FACE_SHAPES.join(', '));
}
root.getAsset().generator = `${root.getAsset().generator ?? ''} | optimised with glTF-Transform`;

await doc.transform(
  dedup(),
  prune(),
  resample(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: Number(quality) }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(output, doc);
const inSize = fs.statSync(input).size;
const outSize = fs.statSync(output).size;
console.log(`in ${(inSize / 1024).toFixed(0)} KB -> out ${(outSize / 1024).toFixed(0)} KB (${((outSize / inSize) * 100).toFixed(0)}%)`);
for (const t of root.listTextures()) {
  console.log('  texture', t.getMimeType(), `${(t.getImage().byteLength / 1024).toFixed(0)} KB`, t.getSize()?.join('x'));
}
console.log('extensions used:', root.listExtensionsUsed().map((e) => e.extensionName).join(', '));
