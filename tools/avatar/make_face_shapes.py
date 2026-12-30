#!/usr/bin/env python3
"""Gives an expressionless Avaturn export a gentle smile and livelier eyes.

Avaturn exports without face shapes have one fixed, neutral face. This script
builds two small face shapes (morph targets) directly on the head mesh and
writes them as raw float32 files that build_avatar.mjs attaches to the model:

  mouthSmile  mouth corners up and out, cheeks lifted, lower eyelids slightly raised
  browUp      brows (and with them the upper lids) lifted a little

It also adds a small point of light to each iris of the skin texture, because
painted eyes without a highlight read as dull.

usage: make_face_shapes.py <model.glb> <skin_texture_in> <out_dir>
Writes: <out_dir>/mouthSmile.f32, <out_dir>/browUp.f32, <out_dir>/skin_with_catchlights.jpg

All sizes are in metres in the model's rest pose (face looks along +Z, up is +Y).
Requires: numpy, Pillow.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from glb_mesh import Glb  # noqa: E402

BODY_MESH = "avaturn_body"
HEAD_UV_CENTRE = (240.0, 680.0)
HEAD_UV_RADII = (252.0, 262.0)
MOUTH_BOX = (60, 200, 540, 760)  # x0, x1, y0, y1 in texture pixels
# Overall size of the smile at full strength. 1.0 lifts the mouth corners about 5 mm.
SMILE_GAIN = 1.35
EYE_BOXES = ((245, 310, 575, 655), (245, 310, 725, 805))


def srgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = (lin @ m.T) / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)


def largest_blob(mask: np.ndarray) -> np.ndarray:
    """Pixels (y, x) of the largest 4-connected region of a boolean mask."""
    height, width = mask.shape
    seen = np.zeros_like(mask)
    best: list[tuple[int, int]] = []
    for sy in range(height):
        for sx in range(width):
            if not mask[sy, sx] or seen[sy, sx]:
                continue
            stack = [(sy, sx)]
            seen[sy, sx] = True
            comp = []
            while stack:
                y, x = stack.pop()
                comp.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < height and 0 <= nx < width and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
            if len(comp) > len(best):
                best = comp
    return np.array(best)


def find_mouth_corners(tex: np.ndarray) -> tuple[tuple[float, float], tuple[float, float]]:
    x0, x1, y0, y1 = MOUTH_BOX
    lab = srgb_to_lab(tex[y0:y1, x0:x1])
    pink = lab[..., 1] - 0.75 * lab[..., 2]  # lips are red without the yellow of skin
    blob = largest_blob((pink > np.percentile(pink, 90)) & (lab[..., 0] > 35))
    ys, xs = blob[:, 0] + y0, blob[:, 1] + x0
    lo = ys <= ys.min() + 3
    hi = ys >= ys.max() - 3
    return (float(xs[lo].mean()), float(ys[lo].mean())), (float(xs[hi].mean()), float(ys[hi].mean()))


def find_iris(tex: np.ndarray, box: tuple[int, int, int, int], radius: float = 9.0) -> tuple[float, float]:
    """Centre of the darkest disc compared with the ring around it."""
    x0, x1, y0, y1 = box
    lum = tex[y0 - 20 : y1 + 20, x0 - 20 : x1 + 20].mean(axis=-1)
    yy, xx = np.mgrid[0 : lum.shape[0], 0 : lum.shape[1]]
    best, centre = -1e9, (0.0, 0.0)
    for cy in range(20, lum.shape[0] - 20):
        for cx in range(20, lum.shape[1] - 20):
            d = np.hypot(xx - cx, yy - cy)
            inner = lum[d <= radius].mean()
            ring = lum[(d > radius + 3) & (d <= radius + 8)].mean()
            score = ring - inner
            if score > best:
                best, centre = score, (cx + x0 - 20.0, cy + y0 - 20.0)
    return centre


def main(glb_path: str, texture_path: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    prim = Glb(glb_path).primitive(BODY_MESH)
    pos = prim["POSITION"]
    px = prim["TEXCOORD_0"] * 1024.0
    in_head = ((px[:, 0] - HEAD_UV_CENTRE[0]) / HEAD_UV_RADII[0]) ** 2 + ((px[:, 1] - HEAD_UV_CENTRE[1]) / HEAD_UV_RADII[1]) ** 2 < 1.0

    image = Image.open(texture_path).convert("RGB")
    if image.size != (1024, 1024):
        raise SystemExit(f"expected a 1024 x 1024 Avaturn body texture, got {image.size}")
    tex = np.asarray(image).astype(np.float64)

    def to_3d(tx: float, ty: float) -> np.ndarray:
        d = np.hypot(px[:, 0] - tx, px[:, 1] - ty)
        idx = np.argsort(d)[:4]
        w = 1.0 / (d[idx] + 1e-3)
        return (pos[idx] * w[:, None]).sum(0) / w.sum()

    def bump(centre: np.ndarray, radius: float, delta: tuple[float, float, float]) -> np.ndarray:
        w = np.exp(-((np.linalg.norm(pos - centre, axis=1) / radius) ** 2)) * in_head
        return w[:, None] * np.array(delta)[None, :]

    corner_a, corner_b = (to_3d(*c) for c in find_mouth_corners(tex))
    irises = [find_iris(tex, box) for box in EYE_BOXES]
    eyes = [to_3d(*c) for c in irises]
    width = float(np.linalg.norm(corner_a - corner_b))
    if not 0.035 < width < 0.065 or abs(corner_a[1] - corner_b[1]) > 0.006:
        raise SystemExit(f"mouth not found reliably (width {width:.3f} m); check the texture layout")

    smile = np.zeros_like(pos)
    brow = np.zeros_like(pos)
    for corner in (corner_a, corner_b):
        side = 1.0 if corner[0] > 0 else -1.0
        centre = corner + np.array([side * 0.003, 0.0, 0.0])
        smile += bump(centre, 0.017, (side * 0.0030, 0.0048, -0.0018))  # corner up, out and back
        smile += bump(centre + np.array([side * 0.018, 0.028, -0.004]), 0.026, (side * 0.0008, 0.0022, 0.0020))  # cheek
    for eye in eyes:
        smile += bump(eye + np.array([0.0, -0.006, 0.001]), 0.012, (0.0, 0.0007, 0.0))  # lower lid
        brow += bump(eye + np.array([0.0, 0.020, 0.004]), 0.022, (0.0, 0.0016, 0.0003))

    smile *= SMILE_GAIN
    smile.astype("<f4").tofile(out / "mouthSmile.f32")
    brow.astype("<f4").tofile(out / "browUp.f32")

    # Point of light in each iris, on the side the key light comes from (the avatar's left, +y in the texture).
    yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float64)
    lit = tex.copy()
    for cx, cy in irises:
        dot = np.exp(-(((xx - (cx + 3.0)) ** 2 + (yy - (cy + 3.0)) ** 2) / (2 * 1.15**2)))[..., None]
        lit = lit * (1 - 0.92 * dot) + 255.0 * 0.92 * dot
    Image.fromarray(np.clip(np.round(lit), 0, 255).astype(np.uint8)).save(out / "skin_with_catchlights.jpg", quality=92, subsampling=0)

    print(f"mouth corners: {corner_a.round(4)} {corner_b.round(4)} (width {width * 1000:.0f} mm)")
    print(f"irises in texture: {[tuple(round(v) for v in c) for c in irises]} -> 3D {[e.round(4).tolist() for e in eyes]}")
    print(f"smile: {int((np.linalg.norm(smile, axis=1) > 1e-4).sum())} vertices move, largest {np.linalg.norm(smile, axis=1).max() * 1000:.1f} mm")
    print(f"brow:  {int((np.linalg.norm(brow, axis=1) > 1e-4).sum())} vertices move, largest {np.linalg.norm(brow, axis=1).max() * 1000:.1f} mm")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3])
