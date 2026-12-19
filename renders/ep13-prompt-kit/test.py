from pathlib import Path
from PIL import Image
import json,soundfile as sf
s=Image.new('RGB',(1100,680))
for j,p in enumerate(sorted(Path('../../output/ep13-prompt-kit/refs').glob('*.png'))+[Path('../ep13-payday/ice.png')]):
 if not p.exists():continue
 im=Image.open(p);print(p.name,im.size);im.thumbnail((265,335));s.paste(im,((j%4)*275,j//4*340))
s.save('test.jpg',quality=96)
for i in [12,13,14,17,18]:
 print(i,sf.info('../ep13-payday/voice-%02d.wav'%i).duration)
