"""python3 openings.py -> expansion/opening-*.png (160x96): the three starts, put together from the game's own pictures"""
import json, random
from PIL import Image
J={k:(v,p) for p,f in (('buildings','buildings.json'),('extras','extras/extras.json'),('expansion','expansion/expansion.json')) for k,v in json.load(open(f)).items()}
G='../../../assets/'; W,H=160,96
def scene(name,origin,ground,things,people=()):
    im=Image.new('RGBA',(W,H),'#2a1c22'); P=lambda x,y:(origin[0]+(x-y)*24,origin[1]+(x+y)*12); random.seed(7)
    for d in range(-24,48):
        for x in range(-24,40):
            y=d-x; p=P(x,y)
            if not(-24<=p[0]<=W+24 and -12<=p[1]<=H+12): continue
            t=Image.open(ground(x,y)).convert('RGBA'); im.paste(t,(round(p[0]-24),round(p[1]-12)),t)
    ob=[]
    for n,x,y in things: w,d=J[n][0]['tiles'] if n in J else (1,1); ob.append((x+y-(w+d)/2+1,n,x,y,None))
    for n,x,y,row in people: ob.append((x+y+.02,n,x,y,row))
    for z,n,x,y,row in sorted(ob,key=lambda q:q[0]):
        p=P(x,y)
        if row is not None:
            s=Image.open(n).convert('RGBA'); w,h=s.width//4,s.height//2; ax,ay=(8,20) if w==17 else (22,22); s=s.crop((0,h*(row%2),w,h*(row%2)+h)); s=s.transpose(0) if row>1 else s; im.paste(s,(round(p[0]-(ax if row<2 else w-ax)),round(p[1]-ay)),s); continue
        if n in('tree','cypress'): s=Image.open(f'parts/{n}.png').convert('RGBA'); im.paste(s,(round(p[0]-s.width/2),round(p[1]-s.height+2)),s); continue
        m,f=J[n]; s=Image.open(f'{f}/{n}.png').convert('RGBA'); im.paste(s,(round(p[0]-m['anchor'][0]),round(p[1]+12-m['anchor'][1])),s)
    im.convert('RGB').save(f'expansion/{name}.png')
grass=lambda:G+f'pixel/grass-{random.randrange(8)}.png'
def roads(cells,other): return lambda x,y:(G+'pixel/road-%d.png'%(((x+1,y) in cells)|((x-1,y) in cells)<<1|((x,y+1) in cells)<<2|((x,y-1) in cells)<<3)) if (x,y) in cells else other(x,y)
man=lambda n:G+f'people/{n}.png'
# 1 the little town on the road to Rome: the east gate, the road, houses and the temple roof
R={(x,2) for x in range(-9,12)}
scene('opening-road',(26,-6),roads(R,lambda x,y:grass()),
  [('wall-gate-y',3,2)]+[('wall-y',3,y) for y in (-3,-2,-1,0,4,5,6)]+[('wall-tower',3,1),('wall-tower',3,3),('house-5',1,0),('house-6',2,1),('house-4',1,1),('house-7',2,-1),('house-4',2,3),('house-3',1,-1),('tree',6,0),('cypress',5,0),('tree',5,4)],
  [(man('cart-amphora'),5.3,2.1,0),(man('man-red'),4.2,2.25,0),(man('soldier'),4,1.3,0),(man('woman-teal'),5.6,1.75,2)])
# 2 the river port: two ships, the dock and its goods
def river(x,y): k='grass' if y<3 or y>9 else 'bank-north' if y==3 else 'water-north' if y==4 else 'water-south' if y==8 else 'bank-south' if y==9 else 'water'; n={'grass':8,'water':3}.get(k,2); return G+f'pixel/{k}-{random.randrange(n)}.png'
scene('opening-port',(58,-69),river,[('dock',3,5),('merchant-in-full',7,6),('goods-crates-3',4,2),('goods-wine-3',5,2),('goods-oil-3',6,2),('warehouse-3',3,2),('warehouse-2',5,1),('tree',7,2)],[(man('man-blue'),4.6,3,0)])
# 3 the village on the frontier: tents, huts and a well on wild ground, no wall
WD={(x,y) for x in range(-3,7) for y in range(-3,7) if abs(x-2)+abs(y-2)<6}; RD={(2,y) for y in range(-6,12)}
def frontier(x,y):
    if (x,y) not in WD: return grass()
    m=((x+1,y) in WD)|((x-1,y) in WD)<<1|((x,y+1) in WD)<<2|((x,y-1) in WD)<<3; return f'expansion/wild-15-{random.randrange(4)}.png' if m==15 else f'expansion/wild-{m}.png'
scene('opening-frontier',(76,6),frontier,[('house-1',0,1),('house-0',3,1),('house-0',4,2),('well',2,3),('house-2',1,3),('house-0',3,4),('site-1x1-2',4,3),('rock-3',2,5),('tree',0,0),('tree',5,0),('dead-tree',0,4),('bramble-1',4,0),('cypress',0,2)],[(man('immigrant'),2,2,0),(man('builder'),3,3,0),(man('child-orange'),2.3,1.6,2)])
