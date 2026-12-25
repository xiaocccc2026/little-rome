"""python3 guests.py -> assets/ui/portrait-architect.png, portrait-engineer.png and their shadows (#114). Drawn from the poet's and the veteran's busts in expansion.py."""
import json
import numpy as np
from PIL import Image
UI='../../../assets/ui/'; PAL={k:tuple(bytes.fromhex(v[1:])) for k,v in json.load(open('../../../assets/palette.json')).items()}
def load(name): return np.array(Image.open(f'{UI}portrait-{name}.png').convert('RGBA'))
def swap(a,pairs,where=None):
    was=a.copy()
    for old,new in pairs:
        m=(was[...,:3]==PAL[old]).all(-1)&(was[...,3]>0)
        if where is not None: m&=where
        a[m,:3]=PAL[new]
def put(a,x,y,rows,colours):
    for j,row in enumerate(rows):
        for i,v in enumerate(row):
            if v!='.': a[y+j,x+i]=(*PAL[colours[v]],255)
yy,xx=np.mgrid[:32,:32]
# The architect: the poet's face, brown hair with a band, a blue sash and a pair of compasses for the harp.
a=load('poet'); swap(a,[('G3','E1'),('G4','E1'),('G1','E0')]); swap(a,[('R','W1')])
harp=(xx>=22)&(yy>=15)&(yy<=25); clothes=(yy>=24)
a[harp&~clothes]=0; a[harp&clothes&(a[...,3]>0),:3]=PAL['S2']
put(a,22,14,['..K..','.KYK.','.KYK.','KYKYK','KYKYK','KY.YK','KY.YK','KY.YK','KY.YK','KS.SK','KS.SK','.K.K.'],dict(K='K',Y='Y1',S='S3'))
# The engineer: the veteran's face without the scar, darker beard, a green cloak, a level across the front.
b=load('veteran'); swap(b,[('T1','T3')],yy<18); swap(b,[('S3','E1'),('S2','E1'),('S1','E0')],yy<26); swap(b,[('R','G2'),('T0','G1'),('E2','P2'),('E1','P1')],yy>=24)
put(b,3,27,['KKKKKKKKKKKKKKKKKKKKKKKKKK','KEEEEEEEEEWWWWWWEEEEEEEEEK','KEEEEEEEEEWCCCCWEEEEEEEEEK','KKKKKKKKKKKKKKKKKKKKKKKKKK'],dict(K='K',E='E2',W='W1',C='W3'))
def shadow(a): # as in expansion.py
    f=a[...,3]>0; e=np.pad(f,1); inn=e[:-2,1:-1]&e[2:,1:-1]&e[1:-1,:-2]&e[1:-1,2:]; s=np.zeros_like(a); s[f]=(*PAL['S0'],255); s[f&~inn]=(*PAL['K'],255); s[31][f[31]]=(*PAL['S0'],255)
    put(s,13,9,[".SSSS.","SS..SS","....SS","...SS.","..SS..","..SS..","......","..SS..","..SS.."],dict(S='S2')); return s
for name,art in (('architect',a),('engineer',b)):
    Image.fromarray(art).save(f'{UI}portrait-{name}.png',optimize=True); Image.fromarray(shadow(art)).save(f'{UI}portrait-{name}-unknown.png',optimize=True)
# The bandits' boat (#115): the old ship nobody uses any more, under a dark sail.
c=np.array(Image.open('../../../assets/buildings/ship.png').convert('RGBA')); sail=np.mgrid[:58,:54][0]<34
swap(c,[('S4','S0'),('S3','S0'),('S2','K'),('R','T1')],sail)
Image.fromarray(c).save('../../../assets/buildings/bandit-boat.png',optimize=True)
json.dump({'bandit-boat':dict(tiles=[1,1],size=[54,58],anchor=[26,51])},open('guests/guests.json','w'),indent=1)
