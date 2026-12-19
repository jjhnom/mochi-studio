from pathlib import Path
import json, zipfile, wave
from PIL import Image
out=Path('../../output/ep13-ltx')
for img in out.rglob('*.png'):
 with Image.open(img) as im:im.verify()
with Image.open(out/'input/ep13-desk-mask.png') as m:
 m.load()
 assert m.size==(576,1024) and m.getextrema()==(0,255)
 for x,y in [(0.5,.1),(.5,.5),(.5,.85),(.20,.77),(.28,.21),(.78,.2),(.87,.5)]:assert m.getpixel((round(x*576),round(y*1024)))==0
for f in out.glob('sync/*.wav'):
 with wave.open(str(f)) as a:assert abs(a.getnframes()/a.getframerate()-5)<.01
seen=set(); count=0; edges=0;inps=set()
for f in sorted(out.glob('*/*.json')):
 j=json.loads(f.read_text('utf8'));n={x['id']:x for x in j['nodes']}; l={x[0]:x for x in j['links']}
 assert len(n)==len(j['nodes']) and len(l)==len(j['links']) and j['version']==.4 and max(l)==j['last_link_id'] and max(n)==j['last_node_id']
 id=f.stem[-2:];desk=int(id) in [2,3,4,5,6,7,8,10,11];guided=int(id) in [5,6,7]
 for k,a,b,c,d,t in l.values():
  origin=n[a]['outputs'][b];dest=n[c]['inputs'][d]
  assert n[a]['order']<n[c]['order'] and k in origin['links'] and k==dest['link'] and t==origin['type']==dest['type']
 for i,node in n.items():
  assert node['mode']==0
  for k,x in enumerate(node['inputs']):
   if x['link'] is None:assert x['name']=='audio'
   else:assert l[x['link']][3:5]==[i,k]
  for k,x in enumerate(node['outputs']):
   for y in x['links'] or []:assert l[y][1:3]==[i,k]
  if node['type'] in ('LoadImage','LoadImageMask'):
   pic=node['widgets_values'][0]
   assert (out/'input'/pic).is_file()
   inps.add(pic)
 def val(i):return n[i]['widgets_values']
 assert val(6)[0]==(out/'prompts'/(id+'.txt')).read_text('utf8').strip()
 assert val(38)==['t5xxl_fp16.safetensors','ltxv','default'] and val(44)==['ltx-video-2b-v0.9.5.safetensors']
 w,h,frames,batch=val(81 if guided else 95)[:4]
 assert (w,h)==((288,512) if f.parent.name=='preview' else (576,1024))
 assert w%32==h%32==(frames-1)%8==0 and batch==1
 assert val(69)==val(105)==[24] and val(107)==[frames-1,1]
 if desk:assert val(102)[1:3]==[w,h] and val(103)[1]=='red' and val(101)[0]=='ep13-desk.png'
 if guided:assert val(84)==[-1,.92] and val(85)[0]==json.loads((f.parent/('EP13_%02d.json'%(int(id)+1))).read_text('utf8'))['nodes'][next(i for i,x in enumerate(json.loads((f.parent/('EP13_%02d.json'%(int(id)+1))).read_text('utf8'))['nodes']) if x['id']==78)]['widgets_values'][0]
 assert val(106)[0] not in seen; seen.add(val(106)[0])
 for i in [105,107]:assert l[n[i]['inputs'][0]['link']][1]==(104 if desk else 8)
 assert n[106]['type']=='SaveVideo' and n[108]['type']=='SaveImage'
 count+=1;edges+=len(l)
assert count==26 and len(inps)==7
print(count, 'graphs,',edges,'links,',len(inps),'image inputs, 2 sync WAVs checked')
archive=out.parent/'EP13-ComfyUI-LTX-095.zip'
files=[p for p in out.rglob('*') if p.is_file()]
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
 for p in sorted(files):z.write(p,'EP13-LTX/'+p.relative_to(out).as_posix())
with zipfile.ZipFile(archive) as z:
 assert z.testzip()==None and len(z.namelist())==len(files)
 for p in files:assert z.read('EP13-LTX/'+p.relative_to(out).as_posix())==p.read_bytes()
print(len(files),'files',archive.stat().st_size,'bytes')
