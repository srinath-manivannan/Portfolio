#!/usr/bin/env python3
"""Retouches the skin texture of an Avaturn export so the face looks healthy and awake.

Avaturn builds the centre of the face (chin to eyebrows) from selfies. That part
carries the photo's shadows: dark rings around the eyes, a face darker than the
forehead and neck next to it, grey eye whites. This script, in order:

  1. lifts the large-scale shadows of the photo-made face toward the tone of the
     surrounding skin (fine detail such as pores, stubble and brows is kept),
  2. brightens the whites of the eyes a little,
  3. gives the lips a little more colour.

Before that it opens the eyes: selfies are taken looking down at the phone, so the
photo-made eyes have lowered upper lids and the character seems to look at the
floor. The upper half of each eye is repainted as an open eye (white, iris, a new
upper lid line), keeping the lower half from the photo.

The tone steps only brighten; nothing is darkened. Beard, brows, lashes and irises are protected.

usage: retouch_skin.py <body_base_colour.png> <out.jpg>

Pixel positions are for Avaturn's 1024 x 1024 body layout: the head is the large
oval in the lower-left, lying on its side (chin left, scalp right, so "up" on the
face is +x in the texture). Requires: numpy, Pillow.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

HEAD_CENTRE = (240.0, 680.0)
HEAD_RADII = (252.0, 262.0)
FACE_TOP_EDGE = (300.0, 352.0)   # photo-made face fades into generic forehead skin here
BEARD_EDGE = (185.0, 235.0)      # below this (toward the chin) the beard must stay as it is
MOUTH_BOX = (60, 200, 540, 760)  # x0, x1, y0, y1
EYE_CENTRES = ((281.0, 611.0), (265.0, 771.0))

IRIS_RADIUS = 10.5      # texture pixels
EYE_HALF_LENGTH = 22.0  # from the iris centre to each corner of the eye
EYE_LID_COVER = 2.5     # how much of the top of the iris the upper lid covers (a relaxed, straight gaze)

TARGET_L = 73.0       # lightness of the generic skin next to the face (CIE Lab)
SHADOW_LIFT = 0.58    # share of the large-scale shadow that is removed
EYE_WHITE_LIFT = 0.35
LIP_COLOUR = 3.5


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


def blur(values: np.ndarray, sigma: float, scale: float) -> np.ndarray:
    """Gaussian blur of a float image whose useful range is 0..scale."""
    img = Image.fromarray(np.clip(values / scale * 255.0, 0, 255).astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(sigma))).astype(np.float64) / 255.0 * scale


def open_eye(rgb: np.ndarray, cx: float, cy: float) -> np.ndarray:
    """Repaints the upper half of one eye so it is open and looks straight ahead.

    In the texture "up" on the face is +x and the eye runs along y. The lower half
    of the eye (lower lid, lower whites, lower iris) is kept from the photo. Above
    the iris centre the lowered lid is replaced by eye white and iris up to a new
    upper lid line, which is then drawn as a lash line with a soft shadow under it.
    """
    yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float64)
    lab = srgb_to_lab(rgb)
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    dist = np.hypot(xx - cx, yy - cy)
    near = dist < 30

    # Existing eye whites tell us the colour of the white and how the eye is tilted.
    whites = near & (chroma < 19) & (lab[..., 0] > 45) & (dist > IRIS_RADIUS + 1) & (dist < 26)
    if whites.sum() < 20:
        print(f"  eye at ({cx:.0f}, {cy:.0f}): whites not found, left as it is")
        return rgb
    white_rgb = np.percentile(rgb[whites], 70, axis=0)
    side_a = whites & (yy < cy - 8)
    side_b = whites & (yy > cy + 8)
    tilt = 0.0
    if side_a.sum() > 5 and side_b.sum() > 5:
        tilt = np.arctan2(xx[side_b].mean() - xx[side_a].mean(), yy[side_b].mean() - yy[side_a].mean())
    tilt = float(np.clip(tilt, -0.3, 0.3))
    print(f"  eye at ({cx:.0f}, {cy:.0f}): {int(whites.sum())} white pixels, tilt {np.degrees(tilt):.0f} degrees")
    cos_t, sin_t = np.cos(tilt), np.sin(tilt)
    t = (yy - cy) * cos_t + (xx - cx) * sin_t   # along the eye
    v = -(yy - cy) * sin_t + (xx - cx) * cos_t  # up the face

    iris_rgb = np.percentile(rgb[near & (dist < IRIS_RADIUS - 3)], 40, axis=0)
    lid_line = (IRIS_RADIUS - EYE_LID_COVER) - (IRIS_RADIUS - EYE_LID_COVER + 2.0) * (np.abs(t) / EYE_HALF_LENGTH) ** 2
    inside = (np.abs(t) < EYE_HALF_LENGTH) & (v >= -0.5) & (v <= lid_line)
    feather = smoothstep(lid_line - v, 0.0, 1.2) * smoothstep(v + 0.5, 0.0, 1.5) * smoothstep(EYE_HALF_LENGTH - np.abs(t), 0.0, 3.0)
    alpha = (inside * feather)[..., None]

    # Eye white, a little darker toward the lid; iris as a dark disc with a slightly lighter rim.
    shade = 1.0 - 0.22 * np.clip(v / np.maximum(lid_line, 1.0), 0, 1) ** 1.5
    paint = white_rgb[None, None, :] * shade[..., None]
    radial = np.hypot(t, v)
    iris_mix = (1.0 - smoothstep(radial, IRIS_RADIUS - 1.0, IRIS_RADIUS + 0.6))[..., None]
    iris_paint = iris_rgb[None, None, :] * (0.85 + 0.35 * smoothstep(radial, 4.5, IRIS_RADIUS))[..., None]
    paint = paint * (1 - iris_mix) + iris_paint * iris_mix
    out = rgb * (1 - alpha) + paint * alpha

    # Soft shadow under the new lid, then the lash line itself (thicker toward the outer side is not needed at this size).
    shadow = (np.exp(-((lid_line - v) / 2.6) ** 2) * (v <= lid_line) * (np.abs(t) < EYE_HALF_LENGTH) * 0.38)[..., None]
    out = out * (1 - shadow)
    lash = (np.exp(-((v - lid_line) / 1.15) ** 2) * smoothstep(EYE_HALF_LENGTH + 1.0 - np.abs(t), 0.0, 4.0) * 0.9)[..., None]
    out = out * (1 - lash) + np.array([34.0, 24.0, 22.0])[None, None, :] * lash
    return out


def main(src: str, dst: str) -> None:
    image = Image.open(src).convert("RGB")
    if image.size != (1024, 1024):
        raise SystemExit(f"expected a 1024 x 1024 Avaturn body texture, got {image.size}")
    rgb = np.asarray(image).astype(np.float64)
    for cx, cy in EYE_CENTRES:
        rgb = open_eye(rgb, cx, cy)
    eye_centres = EYE_CENTRES
    lab = srgb_to_lab(rgb)
    yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float64)
    lightness = lab[..., 0]

    in_head = ((xx - HEAD_CENTRE[0]) / HEAD_RADII[0]) ** 2 + ((yy - HEAD_CENTRE[1]) / HEAD_RADII[1]) ** 2 < 1.0
    photo_face = in_head * (1 - smoothstep(xx, *FACE_TOP_EDGE))
    above_beard = smoothstep(xx, *BEARD_EDGE)
    not_a_dark_feature = smoothstep(lightness, 30, 52)  # brows, lashes, irises, nostrils stay

    # 1. Large-scale shadows of the photo-made face.
    low = blur(lightness, 10.0, 100.0)
    lift = np.clip(TARGET_L - low, 0, 30) * SHADOW_LIFT * photo_face * above_beard * not_a_dark_feature
    lab[..., 0] += lift
    lab[..., 1] += 0.06 * lift  # shadows are greyer than lit skin: give the warmth back
    lab[..., 2] += 0.10 * lift

    # 2. Whites of the eyes: low-colour, mid-light pixels around each iris, but not the iris itself.
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    for cx, cy in eye_centres:
        dist = np.hypot(xx - cx, yy - cy)
        white = (chroma < 13) * smoothstep(lightness, 36, 46) * (1 - smoothstep(lightness, 78, 88)) * smoothstep(dist, 8, 11) * (1 - smoothstep(dist, 22, 28))
        lab[..., 0] += (86 - lab[..., 0]) * EYE_WHITE_LIFT * white
        lab[..., 1] *= 1 - 0.2 * white
        lab[..., 2] *= 1 - 0.2 * white

    # 3. Lips: the reddest region of the mouth box, with a soft edge.
    x0, x1, y0, y1 = MOUTH_BOX
    box = lab[y0:y1, x0:x1]
    pink = box[..., 1] - 0.75 * box[..., 2]
    lips = np.zeros((1024, 1024))
    lips[y0:y1, x0:x1] = ((pink > np.percentile(pink, 90)) & (box[..., 0] > 35)).astype(np.float64)
    lips = blur(lips, 2.0, 1.0)
    lab[..., 1] += LIP_COLOUR * lips
    lab[..., 0] += 1.5 * lips

    Image.fromarray(lab_to_srgb(lab)).save(dst, quality=92, subsampling=0)
    print(f"wrote {dst} | largest shadow lift {lift.max():.1f} L")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
