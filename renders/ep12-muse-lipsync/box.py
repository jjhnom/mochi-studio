import av,numpy as np
tms=[7.4,35.6,39.5,42.7,46.3,55.6]
refs={round(t*30):t for t in tms}
with av.open('renders/ep12-muse-sync/ep12-v1-video-only.mp4') as cont:
 for i,frame in enumerate(cont.decode(video=0)):
  if i not in refs: continue
  rgb=frame.to_ndarray(format='rgb24')
  print(refs[i],[(y,tuple(rgb[y,540]), int(np.sum(np.max(rgb[y,190:890,:],axis=1)<40))) for y in [1490,1498,1502,1506,1511,1552,1556,1560,1562,1564,1568,1572,1590,1602,1608,1612,1616,1620,1624]])

