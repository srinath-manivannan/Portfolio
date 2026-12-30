# Avatar tools

The hero character is `frontend/public/avatars/srinath-avatar.glb`. It started as
an export from Avaturn (avaturn.me) and was made web-ready with the two scripts here.
They are not part of the site build. Run them only when the avatar is exported again.

| Step | Command | What it does |
|---|---|---|
| 1 | Export `model.glb` from Avaturn | Body, hair, clothes, 52 bones, idle animation |
| 2 | Save the body base-colour texture of that file as a PNG | Any glTF viewer or `gltf-transform` can extract it |
| 3 | `python3 retouch_skin.py body.png skin.jpg` | Opens the eyes (repaints the lowered upper lids), lifts the photo's shadows and dark eye rings, brightens the eye whites, adds lip colour. Only brightens. |
| 4 | `python3 make_face_shapes.py model.glb skin.jpg shapes/` | Builds two face shapes on the head mesh (`mouthSmile`, `browUp`) and adds a point of light to each iris. Writes `shapes/skin_with_catchlights.jpg`. |
| 5 | `npm install` then `node build_avatar.mjs model.glb shapes/skin_with_catchlights.jpg srinath-avatar.glb 88 shapes` | Swaps the texture, attaches the face shapes, trims animation keys, WebP textures, Meshopt geometry |
| 6 | Copy the result to `frontend/public/avatars/` | 3.9 MB becomes about 1.4 MB |

Pass `-` instead of a texture in step 5 to keep the exported skin, and leave out the last argument to skip the face shapes.
If Avaturn is asked to export with its own face shapes (ARKit blendshapes), skip step 4: the runtime drives `mouthSmileLeft/Right`, `browInnerUp`, `eyeBlinkLeft/Right` and `jawOpen` when they exist.

Other settings live in `frontend/src/features/portfolio/avatarConfig.ts`:

- `glbUrl`: set to `null` to fall back to the 2D pictures.
- `hairTint`: colour multiplied into the hair texture (the export had brown hair). `null` keeps the export colour.
- `expression`: resting smile and brow lift, 0 to 1.

The poster (`srinath-3d-poster.webp`) and the small face picture
(`srinath-3d-thumb.webp`) are screenshots of the 3D stage with a transparent
background. Open the site with `?studio=1` for a "Load .GLB" button that previews
any rigged file without rebuilding, and `?studio=face` for a head-and-shoulders camera.
