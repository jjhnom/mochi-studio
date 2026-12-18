import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

src, directory = Path(sys.argv[1]), Path(sys.argv[2])
plan = json.loads((directory / 'alignment.json').read_text(encoding='utf-8-sig'))
rate, pcm = wavfile.read(src)
assert rate == 48_000 and pcm.ndim == 2 and pcm.shape[1] == 2 and pcm.dtype == np.int16
pcm = pcm.astype(np.float32) / 32768
target_size = 60 * rate
ffmpeg = subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"], text=True).strip()

def samples(seconds):
    return round(seconds * rate)

waypoints = [(0, 0)]
for label, a, b, c, d in plan:
    pair = (samples(a), samples(c))
    if pair != waypoints[-1]:
        waypoints.append(pair)
    waypoints.append((samples(b), samples(d)))
waypoints.append((len(pcm), target_size))
assert all(b > a and d > c for (a,c),(b,d) in zip(waypoints,waypoints[1:]))

def tempo_filters(tempo):
    factors = []
    while tempo > 2:
        factors.append(2)
        tempo /= 2
    while tempo < .5:
        factors.append(.5)
        tempo /= .5
    return ','.join(f'atempo={value:.10f}' for value in [*factors, tempo])

def fit_tempo(source, count):
    if len(source) == count:
        return source.copy()
    tempo = len(source) / count
    # Pad the filter input so its internal window never discards a wanted syllable.
    # The result is then trimmed deterministically to the required sample count.
    head = np.pad(source, ((0, 3072), (0, 0)), mode='edge')
    data = subprocess.check_output([
        ffmpeg, '-v','error','-f','f32le','-ar',str(rate),'-ac','2','-i','pipe:0',
        '-af',tempo_filters(tempo),'-f','f32le','pipe:1'
    ], input=head.astype('<f4',copy=False).tobytes())
    result = np.frombuffer(data, dtype='<f4').reshape(-1,2)
    assert len(result) >= count
    return result[:count].copy()

# Process the input continuously, including the original stereo ambience and effects.
# Use overlaps at boundaries to prevent clicks without moving the speech anchors.
overlap = samples(.010)
output = np.zeros((target_size, 2), dtype=np.float32)
weights = np.zeros(target_size,dtype=np.float32)
for (a,c),(b,d) in zip(waypoints, waypoints[1:]):
    ratio=(b-a)/(d-c)
    fade_in=overlap if c else 0
    fade_out=overlap if d < target_size else 0
    pri=max(0,a-round(fade_in * ratio))
    post=min(len(pcm),b+round(fade_out * ratio))
    adjusted=fit_tempo(pcm[pri:post],d-c+fade_in+fade_out)
    window=np.ones(len(adjusted),dtype=np.float32)
    if fade_in:
        window[:fade_in*2]=np.sin(np.linspace(0,math.pi/2,fade_in*2))**2
    if fade_out:
        window[-fade_out*2:]=np.cos(np.linspace(0,math.pi/2,fade_out*2))**2
    span=slice(c-fade_in,d+fade_out)
    output[span]+=adjusted*window[:,None]
    weights[span]+=window

assert np.min(weights)>.99 and np.max(weights)<1.01
output/=weights[:,None]
peak=float(np.max(np.abs(output)))
gain=min(1,.99/peak)
output*=gain
wavfile.write(directory/'retimed.wav', rate, np.round(output*32767).astype('<i2'))
print(f'{target_size/rate:.3f} seconds, peak {20*math.log10(peak*gain):.2f} dBFS, gain {20*math.log10(gain):.2f} dB')

