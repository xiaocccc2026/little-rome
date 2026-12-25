"""python3 parts.py -> parts/*.png, one sprite each, 1:1, on whole-tile footprints, no ground or shadow inside"""
import os
import iso16 as c
from iso16 import *
from PIL import Image
s=c.s; s.shadow=lambda m:None
def save(name,fn):
    s.a[:]=-1; c.objs.clear(); fn()
    for _,f in sorted(c.objs,key=lambda q:q[0]): f()
    ys,xs=np.where(s.a>=0); b=s.a[ys.min():ys.max()+1,xs.min():xs.max()+1]
    im=np.zeros(b.shape+(4,),np.uint8); m=b>=0; im[m,:3]=RGB[b[m]]; im[m,3]=255
    os.makedirs('parts',exist_ok=True); Image.fromarray(im).save(f'parts/{name}.png'); print(name,b.shape[1],'x',b.shape[0])
save('house-1x1-thatch',lambda:house(5.07,5.07,.86,.86,10,8,'x',32,kind='thatch',st=('E3','E2','E1')))
save('house-1x1',lambda:house(5.07,5.07,.86,.86,13,9,'x',12))
save('house-2x2',lambda:house(5.1,5.1,1.8,1.8,25,11,'hip',11,floors=2,awn='R'))
save('temple-3x4',lambda:temple(4.05,4.05,2.9,3.4))
save('stall-2x1',lambda:market(5.1,5.05,1.7,.85,'R',1))
save('tree',lambda:tree(5.5,5.5,11,14,1))
save('cypress',lambda:tree(5.5,5.5,5,32,1,'cypress'))
save('person',lambda:person(5.5,5.5,'R','T0',belt='Y1'))
save('boat',lambda:boat(5.5,5.5))
