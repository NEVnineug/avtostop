"""Convert downloaded originals into optimised WebP renditions.

Usage: python3 -I tools/images.py <src_dir> <out_dir>
Writes <name>-1280.webp and <name>-640.webp (never upscales) and images-meta.json.
"""
import json, os, sys
from PIL import Image, ImageOps

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
meta = {}
for fn in sorted(os.listdir(src)):
    name = fn.rsplit(".", 1)[0]
    try:
        im = Image.open(os.path.join(src, fn))
        im = ImageOps.exif_transpose(im)
    except Exception as e:  # noqa
        print("skip", fn, e); continue
    if im.mode in ("P", "LA", "RGBA"):
        im = im.convert("RGBA")
    else:
        im = im.convert("RGB")
    w, h = im.size
    for target in (1280, 640):
        tw = min(target, w)
        th = round(h * tw / w)
        r = im.resize((tw, th), Image.LANCZOS) if tw != w else im
        r.save(os.path.join(out, f"{name}-{target}.webp"), "WEBP", quality=70, method=6)
    meta[name] = {"w": w, "h": h, "alpha": im.mode == "RGBA"}
json.dump(meta, open(os.path.join(out, "..", "images-meta.json"), "w"), indent=0)
print(len(meta))
