"""python3 critters.py -> assets/critters/*.png: cats, a dog, pigeons, sheep and smoke from a hearth (#95). Frames side by side, facing right; the feet are in the middle of the bottom edge."""
import json, os
import numpy as np
from PIL import Image
OUT='../../../assets/critters/'; PAL=json.load(open('../../../assets/palette.json'))
def frame(rows,colours,w,h,line=True):
    """rows of letters, put on the bottom edge of a w x h frame, with a dark line round it"""
    a=np.full((h,w),'',dtype=object); wide=max(map(len,rows)); x0=(w-wide)//2; y0=h-len(rows)-1
    for j,row in enumerate(rows):
        for i,v in enumerate(row):
            if v!='.': a[y0+j,x0+i]=colours[v]
    if line:
        full=a!=''; near=np.zeros_like(full)
        near[1:]|=full[:-1]; near[:-1]|=full[1:]; near[:,1:]|=full[:,:-1]; near[:,:-1]|=full[:,1:]
        a[near&~full]='K'
    return a
def sheet(name,frames):
    im=np.zeros((*frames[0].shape,4),np.uint8); im=np.concatenate([im]*len(frames),1); a=np.concatenate(frames,1)
    for (y,x),k in np.ndenumerate(a):
        if k: im[y,x]=[*bytes.fromhex(PAL[k][1:]),255]
    os.makedirs(OUT,exist_ok=True); Image.fromarray(im).save(f'{OUT}{name}.png',optimize=True)
SIT=["....O.O.....","....OOO.....","....EOE.....","....OWO.....","...OOWO.....","...OoWOO....","O..OoOOO....",".OOOOOOO...."]
SIT2=["....O.O.....","....OOO.....","....EOE.....","....OWO.....","...OOWO.....","O..OoWOO....","O..OoOOO....",".OOOOOOO...."]
HEAD=["........O.O.","O.......OOO.","O.......OEOW"]; BODY=[".OOOOOOOOOO.","..OoOoOOO...","..OOOOOOW..."]
WALK=[HEAD+BODY+["..O.O..O.O..",".O...O.O..O."],HEAD+BODY+["..OO...OO...","..OO...OO..."],HEAD+BODY+["..O.O..O.O..","..O..OO...O."],HEAD+BODY+["..OO...OO...","..OO...OO..."]]
for coat,c in dict(orange=dict(O='T3',o='T2',W='P3',E='K'),grey=dict(O='S2',o='S1',W='S4',E='K'),black=dict(O='S0',o='W0',W='S4',E='Y1')).items():
    sheet(f'cat-{coat}',[frame(f,c,14,11) for f in [SIT,SIT2]+WALK])
DH=["..........dd...","O.........dOOd.","OO........OOEO.",".O........OOOOK",".OOOOOOOOOOOO..","..OOOOOOOOOW...","..OOoooOOOW...."]
DOG=[DH+["..OO.....OO....",".O..O...O..O...","O....O.O....O.."],DH+["..OO....OO.....","..O.O...O.O....","..O.O...O.O...."],DH+["..OO.....OO....","..OO....O.O....",".O..O..O...O..."],DH+["..OO....OO.....","..O.O...O.O....","..O.O...O.O...."]]
sheet('dog',[frame(f,dict(O='E2',o='E1',d='E0',W='P3',E='K',K='K'),17,12) for f in DOG])
B=dict(S='S2',s='S1',V='V',Y='T4',R='R',E='K')
sheet('pigeon',[frame(f,B,12,9,l) for f,l in [
 ([".....SS.",".....SEY",".SSSSVS.","SSsssSS.",".SSSSS..","...R.R.."],1),
 ([".SSSSS..","SSsssSS.",".SSSSVSS","...R.RSY"],1),
 (["...s......","..sss.....","...sss.SS.",".SSSSSSSEY","SS.SSSSS.."],1),
 ([".......SS.",".SSSSSSSEY","SS.SSSSS..","...sss....","..sss....."],1)]])
W=dict(W='S4',w='S3',B='P0',E='K')
UP=["...WWWWWW.....","..WWWWWWWWBB..",".WWwWWWwWWBBB.",".WWWWwWWWWBEB.",".WWwWWWWwWWBB.",".WWWWWwWWWW...","..WwWWWWwW....","...B.B.B.B....","...B.B.B.B...."]
DOWN=["...WWWWWW.....","..WWWWWWWW....",".WWwWWWwWWW...",".WWWWwWWWWWB..",".WWwWWWWwWWBB.",".WWWWWwWWWWBBB","..WwWWWWwW.BEB","...B.B.B.B.BB.","...B.B.B.B...."]
STEP=UP[:7]+["..B..B..B.B...","..B..B..B..B.."]
sheet('sheep',[frame(f,W,16,11) for f in (UP,DOWN,DOWN[:6]+["..WwWWWWwW.BB.","...B.B.B.B.BEB","...B.B.B.B...."],STEP)])
def smoke(t):
    a=np.full((20,12),'',dtype=object)
    for k in range(3):
        rise=(k*6+t*1.5)%18; r=1.2+rise*.13; cx=5.5+np.sin(rise*.45)*1.6; cy=18-rise
        for y in range(20):
            for x in range(12):
                q=((x-cx)**2+(y-cy)**2)**.5
                if q<r and (rise<11 or (x+y)%2==0): a[y,x]='S4' if y<cy else 'S3'
    return a
sheet('hearth',[smoke(t) for t in range(4)])
