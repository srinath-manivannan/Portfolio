#!/usr/bin/env python3
"""Evens out the skin tone of an Avaturn body texture.

Avaturn builds the centre of the face (chin to eyebrows) from the selfies and
blends it into a generic, lighter skin for the forehead, scalp, ears, neck, arms
and hands. This script takes the photo-made part of the face as the reference and
brings the generic skin to that tone. It never changes the photo-made part.

usage: match_skin_tone.py <body_base_colour.png> <out.jpg>

The pixel boxes below are for Avaturn's 1024 x 1024 body layout, where the head
is the large oval in the lower-left, lying on its side (chin left, scalp right).
Requires: numpy, Pillow.
"""
import sys

import numpy as np
from PIL import Image

# Head oval in the texture and where the photo-made face ends (x, in pixels).
HEAD_CENTRE = (240.0, 680.0)
HEAD_RADII = (252.0, 262.0)
FACE_EDGE = (300.0, 352.0)  # soft edge between photo face and generic forehead
FOREHEAD_CENTRE = (372.0, 655.0)
FOREHEAD_RADII = (46.0, 150.0)

# Shift applied to the generic skin, in CIE Lab units.
SHIFT_L = -4.5
SHIFT_A = 1.0
SHIFT_B = 2.5
FOREHEAD_EXTRA_L = -2.5


def srgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    c = rgb.astype(np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = (lin @ m.T) / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)


def lab_to_srgb(lab: np.ndarray) -> np.ndarray:
    fy = (lab[..., 0] + 16) / 116
    fx = fy + lab[..., 1] / 500
    fz = fy - lab[..., 2] / 200

    def finv(t: np.ndarray) -> np.ndarray:
        return np.where(t**3 > 0.008856, t**3, (t - 16 / 116) / 7.787)

    xyz = np.stack([finv(fx) * 0.95047, finv(fy), finv(fz) * 1.08883], axis=-1)
    minv = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]])
    lin = np.clip(xyz @ minv.T, 0, 1)
    out = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
    return np.clip(np.round(out * 255), 0, 255).astype(np.uint8)


def smoothstep(x: np.ndarray, e0: float, e1: float) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def main(src: str, dst: str) -> None:
    image = Image.open(src).convert("RGB")
    if image.size != (1024, 1024):
        raise SystemExit(f"expected a 1024 x 1024 Avaturn body texture, got {image.size}")
    lab = srgb_to_lab(np.asarray(image))
    yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float64)

    # Skin-coloured pixels only: leaves the grey-blue patches and the background alone.
    skin = smoothstep(lab[..., 1], 2, 8) * smoothstep(lab[..., 2], 2, 10) * smoothstep(lab[..., 0], 20, 40)
    in_head = ((xx - HEAD_CENTRE[0]) / HEAD_RADII[0]) ** 2 + ((yy - HEAD_CENTRE[1]) / HEAD_RADII[1]) ** 2 < 1.0
    photo_face = in_head.astype(np.float64) * (1 - smoothstep(xx, *FACE_EDGE))
    weight = skin * (1 - photo_face)
    forehead = np.exp(
        -(((xx - FOREHEAD_CENTRE[0]) / FOREHEAD_RADII[0]) ** 2 + ((yy - FOREHEAD_CENTRE[1]) / FOREHEAD_RADII[1]) ** 2)
    )

    lab[..., 0] += SHIFT_L * weight + FOREHEAD_EXTRA_L * weight * forehead
    lab[..., 1] += SHIFT_A * weight
    lab[..., 2] += SHIFT_B * weight
    Image.fromarray(lab_to_srgb(lab)).save(dst, quality=92, subsampling=0)
    print(f"wrote {dst}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
