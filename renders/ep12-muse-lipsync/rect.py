import av,numpy as np
refs={round(t*30):t for t in [7.4,35.6,39.5,42.7,46.3,55.6]}
with av.open('renders/ep12-muse-sync/ep12-v1-video-only.mp4') as c:
 for i,frame in enumerate(c.decode(video=0)):
  if i not in refs:continue
  p=frame.to_ndarray(format='rgb24').astype(np.int16)
  m=np.max(np.abs(p-np.array([44,19,18],dtype=np.int16)),axis=2)<=10
  bands=[(1564,1568)]
  if refs[i]==39.5:bands.insert(0,(1507,1511))
  for a,b in bands:
   x=np.flatnonzero(m[a:b].sum(axis=0)>=(b-a-1))
   blocks=np.split(x,np.flatnonzero(np.diff(x)>5)+1)
   best=max(blocks,key=len)
   print(refs[i],a,int(best[0]),int(best[-1]),len(best),flush=True)
  if i==max(refs):break

