#!/usr/bin/env python3
"""Generate a pixel-art avatar of Eric from the source photo."""
from PIL import Image, ImageDraw, ImageOps, ImageFilter
import numpy as np

SRC = "assets/eric-photo.jpg"
OUT = "assets/avatar.png"
TW, TH = 32, 36  # target sprite size (head + shoulders)

img = Image.open(SRC).convert("RGB")
W, H = img.size
print(f"source: {W}x{H}")

# Crop full head + shoulders (face is bottom-heavy in this selfie)
cx, cy = W * 0.5, H * 0.5
cw = int(W * 0.84)
ch = int(H * 0.96)
x0, y0 = int(cx - cw / 2), int(cy - ch / 2)
x0 = max(0, x0); y0 = max(0, y0)
crop = img.crop((x0, y0, min(W, x0 + cw), min(H, y0 + ch)))
print(f"crop region: ({x0},{y0}) {crop.size[0]}x{crop.size[1]}")
crop.save("assets/crop_debug.jpg", quality=88)

# --- background removal: flood fill seeded ONLY from top strip (beige wall).
# Left/right/bottom edges touch the face, so they must not seed. ---
arr = np.asarray(crop).astype(np.int16)
h, w = arr.shape[:2]
strip_h = max(2, int(h * 0.06))
bg_median = np.median(arr[0:strip_h, :].reshape(-1, 3), axis=0)
print("top-strip median:", tuple(int(v) for v in bg_median))

seed_thresh = 140
mask = np.zeros((h, w), dtype=bool)
mask[0:strip_h, :] = (np.abs(arr[0:strip_h, :] - bg_median).sum(axis=2) < seed_thresh)

# multi-pass flood fill from the top strip: each pass targets one background
# material (beige wall, grey window, gold lamp) with its own median color.
# A pixel is bg if REACHABLE from an already-bg pixel AND within tolerance
# of that pass's median. Skin/hair differ from every median by >250, so they
# are never eaten even by later passes.
from collections import deque
visited = np.zeros((h, w), dtype=bool)
q = deque()
for j in range(w):
    for i in range(strip_h):
        if mask[i, j]:
            visited[i, j] = True
            q.append((i, j))

passes = [
    (bg_median, 120),                                    # beige wall (main)
    (np.median(arr[0:strip_h*3, 0:max(1, int(w*0.15))].reshape(-1, 3), axis=0), 120),   # top-left window
    (np.median(arr[0:strip_h*3, int(w*0.85):].reshape(-1, 3), axis=0), 120),            # top-right lamp/gold
]
for med, tol_ in passes:
    print("bg pass median:", tuple(int(v) for v in med))
    while q:
        i, j = q.popleft()
        for di, dj in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ni, nj = i + di, j + dj
            if 0 <= ni < h and 0 <= nj < w and not visited[ni, nj]:
                if np.abs(arr[ni, nj] - med).sum() < tol_:
                    visited[ni, nj] = True
                    q.append((ni, nj))

print(f"bg mask coverage: {visited.mean()*100:.1f}%")
if visited.mean() > 0.65:
    print("WARNING: bg mask very large; tolerances may be eating the subject")

# erode the bg mask a little so we don't eat face edges
bgm = visited.copy()
# simple 1px shrink: mark bg only if all 4 neighbors were bg
eroded = np.zeros_like(bgm)
for i in range(1, h - 1):
    for j in range(1, w - 1):
        if bgm[i, j] and bgm[i-1, j] and bgm[i+1, j] and bgm[i, j-1] and bgm[i, j+1]:
            eroded[i, j] = True
bgm = eroded

rgba = np.dstack([arr, np.full((h, w), 255, dtype=np.int16)])
rgba[bgm, 3] = 0
out = Image.fromarray(np.uint8(rgba), "RGBA")

# --- tighten to content bbox ---
alpha = np.asarray(out)[:, :, 3]
ys, xs = np.where(alpha > 8)
if len(xs) > 0:
    l, r, t, b = xs.min(), xs.max(), ys.min(), ys.max()
    out = out.crop((l, t, r + 1, b + 1))
    print(f"content bbox: {out.size[0]}x{out.size[1]}")

# --- frame into target canvas with padding, preserving aspect ---
cw_, ch_ = out.size
scale = min((TW - 4) / cw_, (TH - 4) / ch_)   # 2px margin each side
nw, nh = max(1, int(cw_ * scale)), max(1, int(ch_ * scale))
small = out.resize((nw, nh), Image.LANCZOS)
canvas = Image.new("RGBA", (TW, TH), (0, 0, 0, 0))
canvas.paste(small, ((TW - nw) // 2, (TH - nh) // 2), small)

# kill single-pixel noise
small2 = canvas.filter(ImageFilter.MedianFilter(3))

# quantize
rgb = ImageOps.posterize(small2.convert("RGB"), 3)
pal = rgb.convert("P", palette=Image.ADAPTIVE, colors=24).convert("RGBA")
pal_arr = np.asarray(pal).copy()
alpha2 = np.asarray(small2)[:, :, 3]
alpha_mask = alpha2 > 40

# keep only the largest connected component (kills background slivers)
from collections import deque as _dq
labeled = np.zeros((TH, TW), dtype=np.int32)
comp_sizes = []
next_label = 1
for i in range(TH):
    for j in range(TW):
        if alpha_mask[i, j] and labeled[i, j] == 0:
            q = _dq([(i, j)])
            labeled[i, j] = next_label
            size = 0
            while q:
                ci, cj = q.popleft()
                size += 1
                for di, dj in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ni, nj = ci + di, cj + dj
                    if 0 <= ni < TH and 0 <= nj < TW and alpha_mask[ni, nj] and labeled[ni, nj] == 0:
                        labeled[ni, nj] = next_label
                        q.append((ni, nj))
            comp_sizes.append(size)
            next_label += 1
if comp_sizes:
    keep = int(np.argmax(comp_sizes)) + 1
    alpha_mask = labeled == keep
    print(f"components: {len(comp_sizes)}, kept largest of {max(comp_sizes)}px")

pal_arr[:, :, 3] = np.where(alpha_mask, 255, 0)
final = Image.fromarray(pal_arr, "RGBA")

# --- surgical cleanup of surviving bg slivers (warm-bright = gold column,
# neutral-bright = window); dark hair/skin never matches these ---
px = np.asarray(final).copy()
ar = px[:, :, 0].astype(int); ag = px[:, :, 1].astype(int)
ab = px[:, :, 2].astype(int); aa = px[:, :, 3]
rows = np.arange(TH)[:, None]
cols = np.arange(TW)[None, :]
gold = (rows < 9) & (cols > TW - 7) & (ar > 90) & (ag > 70) & (ab < 90) & (ar - ag > 8)
win = (rows < 11) & (cols < 6) & (np.abs(ar - ag) < 25) & (np.abs(ag - ab) < 25) & (ar > 90) & (aa > 0)
aa[gold | win] = 0
px[:, :, 3] = aa
final = Image.fromarray(px)

# --- hand-drawn square glasses over the eyes (keyhole bridge) ---
eye_y = int(TH * 0.42)
gl = ImageDraw.Draw(final)
frame = (35, 30, 28)
for cx in (int(TW * 0.36), int(TW * 0.64)):
    lx, ly = cx - 5, eye_y - 3
    gl.rectangle([lx, ly, lx + 10, ly + 7], outline=frame)
    gl.line([lx + 1, ly + 1, lx + 9, ly + 1], fill=(80, 68, 56))
gl.line([int(TW * 0.5) - 2, eye_y - 1, int(TW * 0.5) + 2, eye_y - 1], fill=frame)
gl.line([int(TW * 0.5), eye_y - 1, int(TW * 0.5), eye_y + 1], fill=frame)

final.save(OUT)
print(f"saved {OUT}: {final.size[0]}x{final.size[1]}, unique colors: "
      f"{len(set(final.get_flattened_data()))}")

# debug: also save 4x upscale preview
final.resize((TW * 4, TH * 4), Image.NEAREST).save("assets/avatar_preview.png")
print("preview saved: assets/avatar_preview.png")
