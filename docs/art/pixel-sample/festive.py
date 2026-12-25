"""python3 festive.py -> assets/critters/{plants,garland,lamp,hoop,crier,wares}.png: what the seasons and the festivals put on the ground, a child's hoop and the crier at the market (#102). Frames side by side."""
import numpy as np
from critters import sheet

def empty(w,h): return np.full((h,w),'',dtype=object)
def put(a,x0,y0,rows,c):
    for j,r in enumerate(rows):
        for i,v in enumerate(r):
            if v!='.' and 0<=y0+j<a.shape[0] and 0<=x0+i<a.shape[1]: a[y0+j,x0+i]=c[v]
def lined(a):
    full=a!=''; near=np.zeros_like(full)
    near[1:]|=full[:-1]; near[:-1]|=full[1:]; near[:,1:]|=full[:,:-1]; near[:,:-1]|=full[:,1:]
    a[near&~full]='K'
    return a

# Twelve plants, three for each season, 22 x 16; the ground is at the bottom edge.
def flowers(petal,heart,spots):
    a=empty(22,16)
    for x,y in spots:
        put(a,x-1,y+1,[".g.","gGg",".g."],dict(g='G1',G='G2'))
        put(a,x-1,y-1,[".p.","php",".p."],dict(p=petal,h=heart))
    return a
SPOTS=[[(4,8),(10,4),(16,9),(10,12)],[(5,5),(12,9),(17,4)],[(3,10),(8,6),(13,11),(18,7)]]
spring=[flowers('S4','Y1',SPOTS[0]),flowers('T4','R',SPOTS[1]),flowers('V','Y1',SPOTS[2])]
def tall(poppies,seed):
    a=empty(22,16); rng=np.random.RandomState(seed)
    for cx,y0,n in ((6,14,4),(14,15,5),(11,11,3)):               # tufts that lean outwards
        for i in range(-n+1,n):
            high=int(8-abs(i)*1.2+rng.randint(0,3)); ear=rng.rand()<.55
            for k in range(high):
                x=int(round(cx+i*.8+i*k*k*.022)); y=y0-k
                if 0<=x<22 and 0<=y<16: a[y,x]='E3' if ear and k>=high-2 else 'E2' if ear and k==high-3 else 'G1' if k<2 or i%2 else 'G2'
    for x,y in poppies: put(a,x-1,y-1,["rRr","RKr",".r."],dict(r='R',R='T2',K='K'))
    return a
summer=[tall([(4,6),(11,4),(17,7)],1),tall([],2),tall([(8,5),(15,6)],5)]
def leaves(seed):
    a=empty(22,16); rng=np.random.RandomState(seed)
    for k in range(11):
        r,t=rng.rand()**.6,rng.rand()*6.28; x,y=int(10+r*8*np.cos(t)),int(10+r*4*np.sin(t))
        put(a,x,y,[["ab","b."],["ab"],[".a","ab"]][k%3],dict(a=('T3','R','Y1','T2')[k%4],b=('T1','T0','T2','T0')[k%4]))
    return a
autumn=[leaves(3),leaves(8),leaves(21)]
def bush(w,berries):
    a=empty(22,16); cx=11
    for y in range(16):
        for x in range(22):
            q=((x+.5-cx)/w)**2+((y+.5-10)/5)**2
            if q<1:
                snow=y+.5<8.5+np.sin(x*1.3)*1.2
                a[y,x]=('S4' if x<cx+w*.35 else 'S3') if snow else ('G1' if x<cx else 'G0')
    for x,y in berries: a[y,x]='R'
    return lined(a)
twig=empty(22,16)
put(twig,5,2,["..e......e.","..E.e...E..","s.E.E..sE.e",".sEE..s.E.E","..E.s.E.EE.","...EE.EE...","....EEE....",".....E.....",".....E.....","...sSESs..."],dict(e='S4',E='E0',s='S4',S='S3'))
winter=[bush(8,[(6,11),(10,12),(15,11)]),bush(6,[]),twig]
sheet('plants',spring+summer+autumn+winter)

# A garland between two poles along the back edge of a street tile, from its top corner down to the right one; 34 x 46. It hangs above the awnings.
def garland(kind):
    a=empty(34,46); (x0,y0),(x1,y1)=(4,4),(28,16)
    for x,y in ((x0,y0),(x1,y1)):
        put(a,x,y,["Ee"]*28,dict(E='E2',e='E0')); put(a,x-1,y-2,[".Y..","YYy.",".Yy."],dict(Y='Y1',y='Y0'))
        for k in (6,14,22): put(a,x,y+k,["Rr"],dict(R='R',r='T0'))
    rope=[]
    for i in range(1,23):
        s=i/23; rope.append((x0+1+i,int(round(y0+1+(y1-y0)*s+4*4*s*(1-s)))))
    if kind=='flowers':
        for i,(x,y) in enumerate(rope):
            put(a,x,y-1,["a","b","c"],dict(a='G3' if i%3 else 'G2',b='G2',c='G1' if i%2 else 'G0'))
        for i,p in ((2,'S4'),(7,'Y1'),(12,'T4'),(17,'S4'),(21,'Y1')):
            x,y=rope[i]; put(a,x-1,y-1,[".p.","pRp",".p."],dict(p=p,R='R'))
    else:
        for i,(x,y) in enumerate(rope): a[y,x]='E0'
        for i,(c,d) in zip((1,6,11,16),(('Y1','Y0'),('S4','S2'),('W2','W1'),('Y1','Y0'))):
            x,y=rope[i]; put(a,x,y+1,["cccdd","cccd.",".cc.."[:5],".cd..",".c..."],dict(c=c,d=d))
    return lined(a)
sheet('garland',[garland('flowers'),garland('pennants')])

# An oil lamp on a bronze stand, 12 x 28, then its three flames by themselves.
FLAMES=[["..y..",".yY..",".YSY.","..Y.."],["...y.","..Yy.",".YSY.","..Y.."],["..y..","..Yy.",".YSY.",".YY.."]]
def lamp(t,stand=True):
    a=empty(12,28)
    if stand:
        put(a,3,7,["bBBBBd",".bBBd.","..Bd..","..Bd..","..Yy..","..Bd..","..Bd..","..Bd..","..Bd..","..Yy..","..Bd..","..Bd..","..Bd..","..Bd..","..Bd..",".bBBd.","b.Bd.d","b....d"],dict(b='Y0',B='Y1',d='P0',Y='E3',y='E1'))
        lined(a)
    put(a,3,3,FLAMES[t],dict(y='T3',Y='Y1',S='S4'))
    return a
sheet('lamp',[lamp(t) for t in range(3)]+[lamp(t,False) for t in range(3)])

def hoop(t):
    a=empty(13,13)
    for y in range(13):
        for x in range(13):
            q=((x-6)/(4.6 if t<2 else 2.6))**2+((y-6)/4.6)**2
            if .5<q<1.02: a[y,x]='Y0' if x+y>13 else 'Y1'
    a[(2,6)[t%2],(6,10 if t<2 else 8)[t%2]]='R'
    return lined(a)
sheet('hoop',[hoop(t) for t in range(4)])

# The crier: 14 x 20, feet at the bottom. Quiet, arm half up, arm up and calling.
def crier(arm):
    a=empty(14,20)
    put(a,4,6,[".hhh.","hhhhh","hsssh",".sEs.",".sqs.","WWWWw","WWWWw","AAAAa","AAAAa","AAAAa",".s.q.",".E.E."],dict(h='E1',s='T4',E='E0',q='T3',W='S4',w='S2',A='R',a='T0'))
    if arm==0: put(a,3,11,["W.....w","s.....q","s.....q"],dict(W='S4',w='S2',s='T4',q='T3'))
    if arm==1: put(a,3,9,[".......s","......w.","W.......","s......."],dict(W='S4',w='S2',s='T4'))
    if arm==2: put(a,3,5,[".......s",".......s","......w.","......w.",".......","W......","s......"],dict(W='S4',w='S2',s='T4')); a[10,6]='T0'
    return lined(a)
sheet('crier',[crier(t) for t in range(3)])

# What there is to buy, in a speech bubble, 20 x 20.
WARES=[(["..g......","...Gg....",".VvVvV...",".vVvVv...","..VvV....","...v....."],dict(g='G1',G='G2',V='V',v='W0')),
       ([".eEEEe...","eEYEYEe..","EYEYEYE..","EEEEEEEd.",".dddddd.."],dict(e='E3',E='E2',Y='E3',d='E1')),
       (["...ww....","..wWWwb..",".wWWWWwbb","wEWWWWbb.",".wWWWwbbb","..www..b."],dict(w='W2',W='W3',b='W1',E='K')),
       (["..TtT....",".t.T.t...",".tTTTt...","..TTt....","..TTt....","...t....."],dict(T='T3',t='T1'))]
def bubble(rows,c):
    a=empty(20,20)
    for y in range(1,14):
        for x in range(1,19):
            if (x in (1,18) and y in (1,2,12,13)) or (x in (2,17) and y in (1,13)): continue
            a[y,x]='S4'
    put(a,7,14,["SSS","SS.","S.."],dict(S='S4')); lined(a)
    put(a,(20-max(map(len,rows)))//2+(1 if len(rows[0])==9 else 0),(14-len(rows))//2+1,rows,c)
    return a
sheet('wares',[bubble(*w) for w in WARES])
