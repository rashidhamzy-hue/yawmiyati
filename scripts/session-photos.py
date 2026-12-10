#!/usr/bin/env python3
# Session mode: downloads a request's photos and lays them out numbered (4 per row) for one look.
import sys, os, subprocess
from PIL import Image, ImageDraw
# grid.py out.jpg url... : downloads and lays out up to 12 photos, 4 per row, numbered from 1.
out=sys.argv[1]; urls=sys.argv[2:]
# Downloads are kept OUTSIDE the repository (9 Dec 2026: 1,160 supplier photos, 36 MB, were committed from ./img by mistake).
cache=os.environ.get('SESSION_PHOTO_CACHE') or os.path.join(os.path.expanduser('~'),'.cache','yawmiyati-session-photos')
os.makedirs(cache,exist_ok=True); tiles=[]
for i,u in enumerate(urls):
    f=os.path.join(cache,u.rsplit('/',1)[1])
    if not os.path.exists(f) or os.path.getsize(f)==0: subprocess.run(['curl','-s','-o',f,'--max-time','20',u])
    try: im=Image.open(f).convert('RGB')
    except Exception: im=Image.new('RGB',(240,240),'grey')
    im.thumbnail((240,240)); c=Image.new('RGB',(240,240),'white'); c.paste(im,((240-im.width)//2,(240-im.height)//2))
    d=ImageDraw.Draw(c); d.rectangle([0,0,26,22],fill='black'); d.text((6,5),str(i+1),fill='white'); tiles.append(c)
cols=4; rows=(len(tiles)+cols-1)//cols
s=Image.new('RGB',(cols*248,rows*248),'white')
for i,t in enumerate(tiles): s.paste(t,((i%cols)*248,(i//cols)*248))
s.save(out,quality=78)
