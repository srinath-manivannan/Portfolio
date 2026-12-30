// Builds the web-ready avatar: replaces the skin texture with the tone-matched one,
// removes redundant animation keys, converts textures to WebP and compresses geometry (Meshopt).
// usage: node build_avatar.mjs <in.glb> <matchedBodyTexture.jpg|-> <out.glb> [webpQuality]
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [input, matched, output, quality = '88'] = process.argv.slice(2);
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
