"""Test the new compositing mask on the supplied 49-frame preview."""
from pathlib import Path
import sys

import av
from PIL import Image, ImageDraw
import numpy as np

from build import INPUT, MASK, START, SIZE, ORIGINAL, fit

folder = Path(__file__).resolve().parent
start = Image.open(INPUT / START).convert("RGB")
mask = Image.open(INPUT / MASK).convert("L")
fixed = np.array(mask) == 255
reference = np.array(start)[fixed]
prior = fit(Image.open(ORIGINAL / "input/ep13-desk.png").convert("RGB"))
# Verify local conditioning edits leave the plate under the lock unchanged.
assert np.array_equal(np.array(prior)[fixed], reference)
with av.open(sys.argv[1]) as video:
    frames = [x.to_image().resize(SIZE, Image.Resampling.BILINEAR) for x in video.decode(video=0)]
assert len(frames) == 49
sims = [Image.composite(start, frame, mask) for frame in frames]
for frame in sims:
    assert np.array_equal(np.array(frame)[fixed], reference)
print("Original background pixels preserved in the start image")
print("49 proxy frames passed exact RGB equality for all locked pixels")
sheet = Image.new("RGB", (240 * 4, 450 * 2), "#182e32")
d = ImageDraw.Draw(sheet)
for column, index in enumerate((0, 28, 32, 35)):
    for row, (group, label) in enumerate(((frames,"Test MP4"),(sims,"Mask applied to test MP4"))):
        frame = group[index].resize((236, 419), Image.Resampling.LANCZOS)
        x, y = 240 * column, 450 * row
        sheet.paste(frame, (x + 2, y))
        d.text((x + 8, y + 424), f"{label}  {index / 24:.2f}s", fill="white")
sheet.save(folder / "mask-comparison.jpg", quality=95)
