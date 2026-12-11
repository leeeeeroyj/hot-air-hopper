"""Hand-drawn sprites the 16 px library doesn't have: the player's balloon (16 x 22) and the patch pickup (10 x 10).

The balloon is the town's taxi: a yellow envelope with a checker band, chrome trim and a black basket. It's shaded
like a sphere lit from the upper left, quantised to four tones per colour, with a 1 px dark outline: the same look as
the library sprites, a size up and with more detail. The patch is a square of the same cloth.

Usage (Pillow):
  python3 tools/draw_sprites.py candidates <out-dir>   # every colourway and its patch, for review
  python3 tools/draw_sprites.py build                   # the chosen ones to assets/sprites/balloon.png and patch.png
"""
import math, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INK = (18, 16, 20)
W, H = 16, 22

# Ramps from dark to highlight.
RAMPS = {
    "yellow": [(168, 104, 18), (230, 164, 26), (252, 204, 44), (255, 238, 140)],
    "amber": [(150, 88, 16), (214, 142, 22), (240, 182, 36), (252, 222, 112)],
    "check": [(14, 12, 16), (24, 22, 28), (34, 32, 40), (52, 50, 60)],
    "white": [(170, 174, 186), (222, 226, 232), (246, 248, 250), (255, 255, 255)],
    "chrome": [(62, 66, 80), (128, 136, 150), (196, 204, 216), (246, 250, 255)],
    "black": [(12, 11, 14), (28, 27, 32), (42, 41, 48), (64, 64, 74)],
    "red": [(87, 19, 22), (167, 32, 27), (196, 43, 33), (223, 104, 55)],
    "orange": [(149, 78, 38), (217, 96, 46), (235, 127, 47), (237, 166, 66)],
    "navy": [(30, 29, 48), (51, 57, 85), (72, 86, 128), (110, 130, 178)],
    "wood": [(56, 22, 21), (89, 44, 26), (149, 78, 38), (214, 160, 96)],
}

# Each colourway: gores left to right (repeating), the crown, bands (top row, bottom row, ramp or "checker"), the
# basket's and its rim's ramps, the ropes' ramp, the mouth's, and the glint's colour. The patch takes the first gore's
# cloth and the band.
STYLES = {
    "taxi": {"gores": ["yellow", "amber"], "crown": "chrome", "bands": [(7, 8, "checker")], "basket": "black",
             "rim": "chrome", "rope": "chrome", "mouth": "black", "glint": (255, 255, 255)},
    "classic": {"gores": ["orange", "red"], "crown": "orange", "bands": [(6, 7, "navy")], "basket": "wood",
                "rim": "wood", "rope": "navy", "mouth": "navy", "glint": (255, 248, 230)},
}
CHOSEN = "taxi"

# The envelope's half-width per row (outline included), rows 0..15: a round crown tapering to the mouth.
HALF = [3, 5, 6, 7, 7, 8, 8, 8, 8, 8, 7, 7, 6, 5, 4, 3]
CX = W / 2


def rgba(c):
    return tuple(c) + (255,)


def shade(x, y, h):
    """Lambert shading of the envelope at pixel (x, y), lit from the upper left: a tone from 0 (dark) to 3."""
    nx = (x + 0.5 - CX) / (h + 0.3)
    ny = (y + 0.5 - 7.0) / 9.0
    nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny))
    lx, ly, lz = -0.55, -0.6, 0.58
    d = (nx * lx + ny * ly + nz * lz) / math.sqrt(lx * lx + ly * ly + lz * lz)
    return 3 if d > 0.86 else 2 if d > 0.5 else 1 if d > 0.12 else 0


def balloon(style):
    s = STYLES[style]
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    mask = {(x, y) for y, h in enumerate(HALF) for x in range(int(CX - h), int(CX + h))}
    for (x, y) in mask:
        h = HALF[y]
        if any((x + dx, y + dy) not in mask for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            px[x, y] = rgba(INK)
            continue
        # Gores by angle round the envelope, so they narrow toward the edges like a real balloon's panels.
        u = max(-0.999, min(0.999, (x + 0.5 - CX) / (h - 0.5)))
        name = s["gores"][int((math.asin(u) / math.pi + 0.5) * 6) % len(s["gores"])]
        if y <= 1:
            name = s["crown"]
        for top, bottom, band in s["bands"]:
            if top <= y <= bottom:
                name = ("check" if (x + y) % 2 else "white") if band == "checker" else band
        px[x, y] = rgba(RAMPS[name][shade(x, y, h)])
    # The mouth: a skirt across the envelope's last full row.
    for x in range(int(CX - 3), int(CX + 3)):
        if px[x, 14][:3] != INK:
            px[x, 14] = rgba(RAMPS[s["mouth"]][1])
    # A glint on the upper left.
    px[4, 3] = px[3, 4] = rgba(s["glint"])
    # Ropes from the mouth's corners down to the basket's rim, the left one a shade lighter.
    rope = RAMPS[s["rope"]]
    for (x, y) in [(5, 16), (5, 17), (10, 16), (10, 17)]:
        px[x, y] = rgba(rope[2] if x < CX else rope[1])
    # The basket: a rim, upright slats in two tones, a highlight on the left and an outline.
    b, rim = RAMPS[s["basket"]], RAMPS[s["rim"]]
    for x in range(4, 12):
        for y in range(18, 22):
            if x in (4, 11) or y == 21:
                c = INK
            elif y == 18:
                c = rim[3] if x == 5 else rim[2] if x < 9 else rim[1]
            elif x == 5:
                c = b[3]
            else:
                c = b[2] if x % 2 else b[1]
            px[x, y] = rgba(c)
    px[4, 21] = px[11, 21] = (0, 0, 0, 0)
    return img


def patch(style):
    """The patch pickup: a square of the balloon's cloth with a strip of its band, lit from the upper left."""
    s, n = STYLES[style], 10
    cloth = RAMPS[s["gores"][0]]
    band = next((b for _, _, b in s["bands"]), None)
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    for y in range(n):
        for x in range(n):
            if x in (0, n - 1) or y in (0, n - 1):
                c = INK
            elif y in (4, 5) and band:
                c = (RAMPS["check"][1] if (x + y) % 2 else RAMPS["white"][2]) if band == "checker" else RAMPS[band][2]
            elif x == 1 or y == 1:
                c = cloth[3]
            elif x == n - 2 or y == n - 2:
                c = cloth[0]
            else:
                c = cloth[2]
            px[x, y] = rgba(c)
    for x, y in ((0, 0), (n - 1, 0), (0, n - 1), (n - 1, n - 1)):
        px[x, y] = (0, 0, 0, 0)
    return img


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "candidates":
        out = sys.argv[2]
        os.makedirs(out, exist_ok=True)
        for style in STYLES:
            balloon(style).save(os.path.join(out, f"balloon-{style}.png"))
            patch(style).save(os.path.join(out, f"patch-{style}.png"))
    else:
        balloon(CHOSEN).save(os.path.join(ROOT, "assets", "sprites", "balloon.png"))
        patch(CHOSEN).save(os.path.join(ROOT, "assets", "sprites", "patch.png"))


if __name__ == "__main__":
    main()
