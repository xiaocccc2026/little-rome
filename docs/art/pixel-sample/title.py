"""python3 title.py -> assets/ui/title-city.png, title-lights.png, title-logo.png: the opening screen (#94)"""
import json, math, os, random
import numpy as np
from PIL import Image
G='../../../'; W,H=1280,800
read=lambda p: json.load(open(p))
B,L=read('buildings.json'),read('layout.json'); X={**read('extras/extras.json'),**read('expansion/expansion.json'),**read('grand/grand.json')}
P=lambda x,y:(W//2+((x+4)-y)*24-170,((x+4)+y)*12+196)
city=Image.new('RGB',(W,H),'#648540'); seen={}
def tile(k):
    if k not in seen: seen[k]=Image.open(f'{G}assets/pixel/{k}.png').convert('RGBA')
    return seen[k]
roads={(x,6) for x in range(-2,20)}|{(5,y) for y in range(2,10)}|{(9,y) for y in range(5,9)}|{(x,9) for x in range(5,12)}|{(8,4),(9,4)}|{(19,y) for y in range(3,28)}
wob=lambda x: math.floor(math.sin(x*.16)*.8+math.sin(x*.045+1.3)*.5+.5)
def kind(x,y):
    n=14+wob(x); s=18+wob(x)
    return 'bank-north' if y==n-1 else 'water-north' if y==n else 'water' if n<y<s else 'water-south' if y==s else 'bank-south' if y==s+1 else 'grass'
random.seed(4)
for z in range(-60,110):
    for x in range(-60,80):
        y=z-x; a,b=P(x,y)
        if not(-60<a<W+60 and -40<b<H+40): continue
        k=kind(x+4,y)
        if (x,y) in roads: k='bridge' if k!='grass' else 'road-%d'%(((x+1,y) in roads)|((x-1,y) in roads)<<1|((x,y+1) in roads)<<2|((x,y-1) in roads)<<3)
        else: k=f"{k}-{random.randrange(8 if k=='grass' else 3 if k=='water' else 2)}"
        t=tile(k); city.paste(t,(round(a-24),round(b-12)),t)
homes=[(3,5),(4,4),(6,5),(7,4),(3,7),(4,8),(6,8),(7,7),(8,3),(2,5),(2,7),(4,3),(4,5),(4,7),(6,4),(6,7),(4,2),(8,8),(8,5),(8,7),(10,5),(10,8),(6,10),(7,10),(7,8),(10,7),(11,7),(12,7),(13,7),(0,4),(0,8),(2,10),(4,10),(11,3),(12,4),(12,5),(13,5),(10,2),(11,5)]
things=[]
def put(n,x,y): w,d=(X.get(n) or B[n])['tiles']; things.append((x+y-(w+d)/2+1,n,x,y))
for x,y in homes:
    d=math.hypot(x-5.5,y-6); n=7 if d<1.2 else max(1,min(6,math.floor(8.2-d*.85+.5)))
    put(f'house-{n}'+(['','b','c'][(x*7+y*3)%3] if n>1 else ''),x,y)
taken={(x-i,y-j) for _,n,x,y in things for i in range(1) for j in range(1)}
for n,x,y in [q for q in L['buildings'] if q[0]!='ship']+[['ship',5,17]]+L['walls']: put(n,x,y)
for n,x,y in [('arch',16,6-3),('fountain',10,1),('small-temple',15,10),('statue-poet',7,9-1+3),('farm-olive',24,12)]:
    if n in X or n in B: put(n,x,y)
trees=[(20,8),(21,10),(-1,-1),(13,1),(14,2),(15,12),(1,11),(-7,4),(17,20),(8,21),(-9,-3),(26,0),(29,6),(12,24),(4,23),(-4,20),(-10,9),(30,14),(24,-6),(2,-8),(10,-9),(18,-8),(-16,2),(22,20)]
things+=[(x+y,'tree',x,y) for x,y in trees]+[(x+y,'cypress',x,y) for x,y in [(0,1),(3,1),(17,4),(14,10),(20,13),(20,4),(-3,-2),(23,17)]]
# torches at the gates and crossings, a warm pool under each
things+=[(x+y,'torch',x,y) for x,y in [(18.75,5.4),(18.75,6.6),(13,5.52),(5.45,8.7),(9.4,8.6),(18.5,11),(-2,5.5)]]
def picture(n):
    for p in ('grand','expansion','extras','buildings','parts'):
        if os.path.exists(f'{p}/{n}.png'): return Image.open(f'{p}/{n}.png').convert('RGBA')
lights=Image.new('RGBA',(W,H)); PAL=read(G+'assets/palette.json')
for z,n,x,y in sorted(things):
    s=picture(n); a,b=P(x,y)
    if n=='torch':
        g=picture('torch-light'); lights.alpha_composite(g,(round(a-24),round(b-12))); w=X[n]['frame'][0]
        s=s.crop((0,0,w,s.height)); lights.alpha_composite(s,(round(a-w/2),round(b-s.height))); continue
    m=X.get(n) or B.get(n)
    if n in('tree','cypress'): at=(round(a-s.width/2),round(b-s.height+2))
    else:
        if 'frame' in m: s=s.crop((0,0,m['frame'][0],s.height))
        at=(round(a-m['anchor'][0]),round(b+12-m['anchor'][1]))
    city.paste(s,at,s)
    lights.paste((0,0,0,0),(at[0],at[1],at[0]+s.width,at[1]+s.height),s.getchannel('A').point(lambda v:255 if v else 0))
    if n.startswith('house-') and (x*3+y*5)%11: l=picture('lit-'+n); lights.paste(l,at,l)
# dusk: the sun low on the left, blue coming in from the right and from above
d=np.array(city).astype(float)/255; yy,xx=np.mgrid[0:H,0:W]
far=np.clip((xx/W*.75+(1-yy/H)*.55)-.25,0,1); far=(np.floor(far*7+((xx+yy)%2)*.5)/7)[...,None]
warm=d*np.array([.94,.62,.54])+np.array([.04,.01,.06]); cold=d*np.array([.36,.35,.60])+np.array([.03,.03,.10])
dusk=Image.fromarray((np.clip(warm*(1-far)+cold*far,0,1)*255).astype(np.uint8)).quantize(96,Image.Quantize.MEDIANCUT,dither=0)
dusk.save(G+'assets/ui/title-city.png',optimize=True)
lights.quantize(24,Image.Quantize.FASTOCTREE,dither=0).save(G+'assets/ui/title-lights.png',optimize=True)
# the name, cut in stone capitals and gilded
F=dict(
 L=["####...","##.....","##.....","##.....","##.....","##.....","##.....","##.....","##....#","##...##","#######"],
 I=["####",".##.",".##.",".##.",".##.",".##.",".##.",".##.",".##.",".##.","####"],
 T=["########","#..##..#","...##...","...##...","...##...","...##...","...##...","...##...","...##...","...##...","..####.."],
 E=["#######","##...##","##....#","##.....","##..#..","#####..","##..#..","##.....","##....#","##...##","#######"],
 R=["######..","##...##.","##...##.","##...##.","##...##.","#####...","##.##...","##.##...","##..##..","##..##..","##...###"],
 O=["..#####..",".##...##.","##.....##","##.....##","##.....##","##.....##","##.....##","##.....##","##.....##",".##...##.","..#####.."],
 M=["##......##","###....###","####..####","##.####.##","##..##..##","##..##..##","##......##","##......##","##......##","##......##","##......##"])
words=['LITTLE','ROME']; wide=max(sum(len(F[c][0])+2 for c in w)-2 for w in words); S=2; LW,LH=wide*S+8,(11*2+5)*S+10
a=np.full((LH,LW),'',dtype=object)
def stamp(col,dx,dy,face=False):
    for r,w in enumerate(words):
        width=(sum(len(F[c][0])+2 for c in w)-2)*S; x0=(LW-width)//2
        for c in w:
            for j,row in enumerate(F[c]):
                for i,v in enumerate(row):
                    if v=='#':
                        for q in range(S*S):
                            y=3+r*16*S+j*S+q//S+dy; x=x0+i*S+q%S+dx
                            a[y,x]=(('Y1' if j<4 else 'Y0' if j<8 else 'T3') if not(j==0 and q<S) else 'P3') if face else col
            x0+=(len(F[c][0])+2)*S
for dx in(-1,0,1):
    for dy in(-1,0,1,2,3): stamp('K',dx,dy)
stamp('T0',0,2); stamp('T1',0,1); stamp(None,0,0,True)
logo=np.zeros((LH,LW,4),np.uint8)
for (y,x),k in np.ndenumerate(a):
    if k: logo[y,x]=[*bytes.fromhex(PAL[k][1:]),255]
im=Image.fromarray(logo); im.crop(im.getbbox()).save(G+'assets/ui/title-logo.png',optimize=True)
if __name__=='__main__':
    show=dusk.convert('RGBA'); show.alpha_composite(lights); l=Image.open(G+'assets/ui/title-logo.png'); l=l.resize((l.width*4,l.height*4),0); show.alpha_composite(l,((W-l.width)//2,70)); show.save('/tmp/title.png'); print(l.size,[os.path.getsize(G+f'assets/ui/title-{n}.png') for n in('city','lights','logo')])
