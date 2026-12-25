"""python3 city16.py -> city-preview.png: the whole city drawn from layout.json, warns when footprints overlap"""
import json,math,os,random
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/'; G=D+'../../../'; J=json.load(open(D+'buildings.json')); L=json.load(open(D+'layout.json'))
W,H=960,720; cx0,cy0=480,190
P=lambda x,y:(cx0+((x+4)-y)*24-170, cy0+((x+4)+y)*12-60)
im=Image.new('RGB',(W,H),'#648540'); T={}
def tile(k):
    if k not in T: T[k]=Image.open(G+f'assets/pixel/{k}.png').convert('RGBA')
    return T[k]
roads=set()
for x in range(-2,20): roads.add((x,6))
for y in range(2,10): roads.add((5,y))
for y in range(5,9): roads.add((9,y))
for x in range(5,12): roads.add((x,9))
roads|={(8,4),(9,4)}
for y in range(3,23): roads.add((19,y))
wob=lambda x: math.floor(math.sin(x*.16)*.8+math.sin(x*.045+1.3)*.5+.5)
def kind(X,y):
    w=wob(X);n=14+w;s=18+w
    return 'bank-north' if y==n-1 else 'water-north' if y==n else 'water' if n<y<s else 'water-south' if y==s else 'bank-south' if y==s+1 else 'grass'
random.seed(4)
for S in range(-30,75):
    for x in range(-40,60):
        y=S-x; p=P(x,y)
        if not(-60<p[0]<W+60 and -40<p[1]<H+40): continue
        k=kind(x+4,y)
        if (x,y) in roads:
            k='bridge' if k!='grass' else 'road-%d'%(((x+1,y) in roads)|((x-1,y) in roads)<<1|((x,y+1) in roads)<<2|((x,y-1) in roads)<<3)
        else: k=f"{k}-{random.randrange(8 if k=='grass' else 3 if k=='water' else 2)}"
        t=tile(k); im.paste(t,(round(p[0]-24),round(p[1]-12)),t)
res=[(3,5),(4,4),(6,5),(7,4),(3,7),(4,8),(6,8),(7,7),(8,3),(2,5),(2,7),(4,3),(4,5),(4,7),(6,4),(6,7),(4,2),(8,8),(8,5),(8,7),(10,5),(10,8),(6,10),(7,10),(7,8),(10,7),(11,7),(12,7),(13,7),(0,4),(1,3),(0,8),(2,10),(4,10),(7,11),(10,3),(11,3),(12,4),(14,8),(8,10)]
ob=[]; occ={}
def put(n,x,y):
    w,d=J[n]['tiles']; ob.append((x+y-(w+d)/2+1,n,x,y))
    for i in range(w):
        for j in range(d):
            q=(x-i,y-j)
            if (q in roads and 'gate' not in n) or q in occ: print('overlap',n,(x,y),q,occ.get(q,'road'))
            occ[q]=n
for x,y in res:
    d=math.hypot(x-5.5,y-6); put('house-%d'%(7 if d<1.2 else max(0,min(6,math.floor(7-d*1.15+.5)))),x,y)
for n,x,y in L['buildings']+L['walls']: put(n,x,y)
for q in [(20,8),(21,10),(-1,-1),(9,0),(13,1),(12,-1),(15,10),(1,11),(11,10),(24,4),(-7,4),(17,20),(8,21),(15,1),(4,0)]: ob.append((sum(q),'tree',*q))
for q in [(0,1),(3,1),(9,2),(17,4),(14,10),(20,12)]: ob.append((sum(q),'cypress',*q))
for z,n,x,y in sorted(ob):
    if n in('tree','cypress'):
        s=Image.open(D+f'parts/{n}.png'); p=P(x,y); im.paste(s,(round(p[0]-s.width/2),round(p[1]-s.height+2)),s); continue
    s=Image.open(D+f'buildings/{n}.png'); a=J[n]['anchor']; p=P(x,y); im.paste(s,(round(p[0]-a[0]),round(p[1]+12-a[1])),s)
im.resize((W*2,H*2),0).save(D+'city-preview.png')
