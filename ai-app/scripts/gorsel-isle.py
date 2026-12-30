#!/usr/bin/env python3
"""NEYSEK · Aşama 7 — ham fotoğrafları uygulama görsellerine dönüştürür.

    python3 scripts/gorsel-isle.py            (Pillow gerekir: pip install pillow)

- Girdi : gorsel-ham/<ad>.jpg           (scripts/gorsel-indir.mjs ile indirilen, Pexels Lisansı)
- Çıktı : src/assets/food/library/temsili/<ad>.webp
- 4:3 oranında, esnetmeden kırpılır (yemeğin önemli bölümü için ODAK ayarı), 720×540'a küçültülür,
  WebP olarak kaydedilir. Hedef ≤ 90 KB; gerekirse kalite kademeli düşürülür (alt sınır 55).
- Meta veriler (EXIF, konum vb.) yazılmaz.
"""
import json
import pathlib
import sys

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'gorsel-ham'
DST = ROOT / 'src' / 'assets' / 'food' / 'library' / 'temsili'
W, H = 720, 540
TARGET = 90 * 1024

# Kırpma odağı (x, y; 0–1) ve isteğe bağlı yakınlaştırma. Varsayılan merkez. Yalnız yemeğin merkezde olmadığı fotoğraflar için.
ODAK: dict[str, tuple[float, float]] = json.loads((ROOT / 'data-review' / 'gorsel-odak.json').read_text('utf-8')) \
    if (ROOT / 'data-review' / 'gorsel-odak.json').exists() else {}


def crop_43(img: Image.Image, fx: float, fy: float) -> Image.Image:
    w, h = img.size
    if w / h > W / H:  # geniş → yanlardan kırp
        nw = round(h * W / H)
        left = min(max(round(fx * w - nw / 2), 0), w - nw)
        return img.crop((left, 0, left + nw, h))
    nh = round(w * H / W)
    top = min(max(round(fy * h - nh / 2), 0), h - nh)
    return img.crop((0, top, w, top + nh))


def main() -> int:
    items = json.loads((ROOT / 'data-review' / 'gorsel-kaynaklari.json').read_text('utf-8'))['gorseller']
    DST.mkdir(parents=True, exist_ok=True)
    total, missing = 0, []
    for g in items:
        name = g['file'][:-5]
        raw = SRC / f'{name}.jpg'
        if not raw.exists():
            missing.append(name)
            continue
        img = ImageOps.exif_transpose(Image.open(raw)).convert('RGB')
        fx, fy, *rest = ODAK.get(name, (0.5, 0.5))
        zoom = rest[0] if rest else 1.0  # isteğe bağlı 3. değer: yakınlaştırma (ör. marka logosunu kadraj dışında bırakmak için)
        if zoom > 1:
            w, h = img.size
            cw, ch = round(w / zoom), round(h / zoom)
            left = min(max(round(fx * w - cw / 2), 0), w - cw)
            top = min(max(round(fy * h - ch / 2), 0), h - ch)
            img = img.crop((left, top, left + cw, top + ch))
            fx = fy = 0.5
        img = crop_43(img, fx, fy).resize((W, H), Image.LANCZOS)
        out = DST / g['file']
        for q in (74, 68, 62, 55):
            img.save(out, 'WEBP', quality=q, method=6)
            if out.stat().st_size <= TARGET:
                break
        total += out.stat().st_size
        print(f'{g["file"]:32} {out.stat().st_size // 1024:4d} KB  q={q}')
    print(f'\n{len(items) - len(missing)} görsel · toplam {total / 1024 / 1024:.2f} MB')
    if missing:
        print('Eksik ham dosya:', ', '.join(missing))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
