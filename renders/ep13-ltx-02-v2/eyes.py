"""Composite the ImageGen eyelid edit onto the original desk plate."""
from pathlib import Path
from subprocess import run

from PIL import Image, ImageDraw, ImageFilter


def replace_eyes(original, edited):
    folder = Path(__file__).resolve().parent
    studio = folder.parents[1]
    ffmpeg = studio / "engine/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe"
    with Image.open(edited) as generated:
        assert original.size == generated.size == (948, 1659)
    mag = Image.new("L", original.size)
    draw = ImageDraw.Draw(mag)
    draw.rounded_rectangle((242, 739, 484, 919), radius=37, fill=255)
    draw.rounded_rectangle((543, 739, 745, 916), radius=37, fill=255)
    mag = mag.filter(ImageFilter.GaussianBlur(radius=6)).point(lambda n: 0 if n < 2 else n)
    mag.convert("RGB").save(folder / "eyes-mask.png")
    original.save(folder / "original.png")
    run([
        str(ffmpeg), "-v", "error", "-y", "-i", "original.png", "-i", str(edited),
        "-i", "eyes-mask.png", "-filter_complex_threads", "1", "-filter_complex",
        "[0:v]format=gbrp[o];[1:v]format=gbrp[e];[2:v]format=gbrp[m];[o][e][m]maskedmerge",
        "-frames:v", "1", "desk-eyes.png",
    ], cwd=folder, check=True)
    return Image.open(folder / "desk-eyes.png").convert("RGB")
