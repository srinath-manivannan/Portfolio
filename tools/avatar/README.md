# Avatar tools

The hero character is `frontend/public/avatars/srinath-avatar.glb`. It started as
an export from Avaturn (avaturn.me) and was made web-ready with the two scripts here.
They are not part of the site build. Run them only when the avatar is exported again.

| Step | Command | What it does |
|---|---|---|
| 1 | Export `model.glb` from Avaturn | Body, hair, clothes, 52 bones, idle animation |
| 2 | Save the body base-colour texture of that file as a PNG | Any glTF viewer or `gltf-transform` can extract it |
| 3 | `python3 match_skin_tone.py body.png body_matched.jpg` | Brings forehead, neck, ears and hands to the tone of the photo-made face |
| 4 | `npm install` then `node build_avatar.mjs model.glb body_matched.jpg srinath-avatar.glb` | Swaps the texture, trims animation keys, WebP textures, Meshopt geometry |
| 5 | Copy the result to `frontend/public/avatars/` | 3.9 MB becomes about 1.4 MB |

Pass `-` instead of a texture in step 4 to keep the exported skin tone.

Other settings live in `frontend/src/features/portfolio/avatarConfig.ts`:

- `glbUrl`: set to `null` to fall back to the 2D pictures.
- `hairTint`: colour multiplied into the hair texture (the export had brown hair). `null` keeps the export colour.

The poster (`srinath-3d-poster.webp`) and the small face picture
(`srinath-3d-thumb.webp`) are screenshots of the 3D stage with a transparent
background. Open the site with `?studio=1` for a "Load .GLB" button that previews
any rigged file without rebuilding, and `?studio=face` for a head-and-shoulders camera.
