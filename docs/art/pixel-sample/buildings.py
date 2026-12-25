"""python3 buildings.py -> buildings/*.png + buildings.json (1:1, transparent, whole-tile footprints)"""
import json, os
import iso16 as c
from iso16 import *
from PIL import Image
s=c.s; s.shadow=lambda m:None
X0=Y0=5
META={}
def hts(o,x,y,w,d,h,top,side,n=44):
    """height field: h(u,v) px, painted back to front; side(u,v,z,h) and top(u,v,h) give colour names"""
    pts=[(i+j,i,j) for i in range(int(w*n)) for j in range(int(d*n))]; pts.sort()
    for _,i,j in pts:
        u,v=(i+.5)/n,(j+.5)/n; H=h(u,v)
        if H is None: continue
        a,b=o.P(x+u,y+v); a=int(a); b=int(b)
        for z in range(0,H):
            q=side(u,v,z,H)
            if q: o.px(a,b-z,q)
        o.px(a,b-H,top(u,v,H))
def part(depth):
    def deco(fn):
        def f(): o=s.new(); fn(o); finish(o)
        add(depth,f); return fn
    return deco
def sack(x,y,z=0,col=('E3','E2','E1')):
    a,b=s.P(x,y,z); o=s.new(); o.sprite(a-3,b-6,[".aab.","aaabb","aabbb","abbbc",".bbc."],dict(a=col[0],b=col[1],c=col[2])); finish(o)
def crate(x,y,z=0,n=5,w=.27):
    o=s.new(); box(o,x-w/2,y-w/2,z,w,w,n,lambda u,v:np.where((np.floor(v*n)%n==0)|(np.floor(v*n)==n-1),IX['E1'],IX['E3']),lambda u,v:np.where((np.floor(v*n)==0)|(np.floor(v*n)==n-1),IX['E0'],IX['E2']),'E3'); finish(o)
def jar(x,y,z=0,c0='T3',c1='T2'):
    a,b=s.P(x,y,z); o=s.new(); o.sprite(a-2,b-7,[".cc.","c..c",".TT.","TTTt","TTTt",".Tt.",".tt."],dict(c='T1',T=c0,t=c1)); finish(o)
def goods(x,y,k,z=0): (sack,crate,jar)[k%3](x,y,z)
def flag(x,y,z,col='R'):
    a,b=s.P(x,y,z); o=s.new(); o.rect(a,b-12,1,12,'E0'); o.sprite(a+1,b-12,["rrrr","rrr.","rrrr"],dict(r=col)); s.over(o)
def shrub(x,y,r=4,seed=0):
    a,b=s.P(x,y); o=s.new(); X=(s.xx+.5-a)/r; Y=(s.yy+.5-b+r*.6)/(r*.8); m=X*X+Y*Y<1; l=-X*.6-Y*.8+(hsh(s.xx,s.yy,seed)-.5)*.6
    o.a[m]=np.where(l>.45,IX['G3'],np.where(l>-.25,IX['G2'],IX['G1']))[m]; o.outline('G0'); s.over(o)
def column(o,x,y,z,h):
    a,b=o.P(x,y,z); a=int(round(a));b=int(round(b)); o.rect(a-1,b-h,3,h,'S4'); o.rect(a+1,b-h,1,h,'S2'); o.rect(a-2,b-h,5,1,'S4'); o.rect(a-2,b-1,5,1,'S3')
planks=lambda L,h,lit,p=4:(lambda u,v:np.where(np.floor(u*L)%p==0,IX['E0'],np.where(hsh(np.floor(u*L)//p,0,3)>.5,IX['E2' if lit else 'E1'],IX['E1' if lit else 'E0'])))
def cloth(a,b,p=4): return lambda L:(lambda u,v:np.where(np.floor(u*L/p)%2==0,IX[a],IX[b]))
def tiling(z,m=.06): # paved base
    pass
M=.06
# ------------------------------------------------ houses, level 0..7, all 1x1
def h0():
    x,y=X0+.1,Y0+.1
    @part(1)
    def f(o):
        o.face((x,y,0),(.8,0,0),(0,.4,15),'P1')
        o.face((x+.8,y+.8,0),(0,-.8,0),(0,0,15),'P1',tri=lambda u,v:v<=1-abs(2*u-1))
        o.face((x+.8,y+.58,0),(0,-.36,0),(0,0,10),'K',tri=lambda u,v:v<=1-abs(2*u-1))
        o.face((x,y+.8,0),(.8,0,0),(0,-.4,15),lambda u,v:np.where(np.floor(v*19)<2,IX['P1'],np.where(np.floor(u*19)%7==0,IX['P2'],np.where((np.floor(v*19)>=5)&(np.floor(v*19)<8),IX['R'],IX['P3']))))
    add(2,lambda:jar(x+.88,y+.86))
def h1():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        box(o,x,y,0,.84,.84,9,planks(20,9,True),planks(20,9,False),'E0')
        o.face((x+.3,y+.84,0),(.25,0,0),(0,0,7),'K')
        o.face((x-.05,y-.05,14),(.94,0,0),(0,.94,-7),thatch(22,20,True,3)); o.face((x+.89,y+.89,5),(0,-.94,0),(0,0,2),'E1')
    add(2,lambda:crate(x+.8,y+.86,0,4,.2))
def h2(): house(X0+M,Y0+M,.88,.88,10,9,'x',32,kind='thatch',st=('E3','E2','E1'))
def h3(): house(X0+M,Y0+M,.88,.88,12,9,'x',12)
def h4():
    house(X0+M,Y0+M,.88,.88,16,10,'y',14,awn='R')
    @part(9e3)
    def f(o): a,b=o.P(X0+.72,Y0+.3,24); o.rect(a-1,b-5,4,6,'T2'); o.rect(a+2,b-5,1,6,'T1'); o.rect(a-1,b-6,4,1,'S1')
def h5(): house(X0+M,Y0+M,.88,.88,25,9,'hip',16,floors=2,awn='R')
def h6():
    x,y,w=X0+M,Y0+M,.88; h=35
    @part(1)
    def f(o):
        L=int(w*24); wl=[(i,zz,2,4) for zz in (13,24) for i in (3,9,15)]; wr=[(i,zz,2,4) for zz in (4,13,24) for i in (4,10,16)]
        def lvl(fn): 
            def g(u,v): r=fn(u,v); V=np.floor(v*h); r=r.copy(); r[(V==11)|(V==22)]=IX['T2']; return r
            return g
        box(o,x,y,0,w,w,h,lvl(plaster(L,h,True,(7,6,9),wl,seed=3)),lvl(plaster(L,h,False,None,wr,seed=4)),'P1')
        o.face((x+w,y+w-.06,22),(.13,0,0),(0,0,0.01),'E1'); box(o,x+w,y+.12,20,.14,w-.24,1,'E2','E1','E2'); o.face((x+w+.14,y+w-.12,21),(0,-(w-.24),0),(0,0,4),lambda u,v:np.where((np.floor(u*18)%3==0)|(v>.75),IX['E0'],-1))
        hip(o,x,y,h,w,w,10,seed=6)
        for i,cl in ((0,'R'),(1,'S4')): pass
        o.face((x+.08,y+w,11),(w-.16,0,0),(0,.2,-3),lambda u,v:np.where(np.floor(u*18/3)%2==0,IX['R'],IX['S4']))
def h7():
    x,y,w=X0+M,Y0+M,.88; h=31
    @part(1)
    def f(o):
        L=int(w*24); mar=('S4','S3','S2')
        def lvl(fn,lit):
            def g(u,v): r=fn(u,v).copy(); V=np.floor(v*h); r[(V==16)|(V==17)]=IX['R' if lit else 'T0']; r[V==18]=IX['Y1' if lit else 'Y0']; return r
            return g
        box(o,x,y,3,w,w,h,lvl(plaster(L,h,True,(8,5,10),[(3,21,2,6),(9,21,3,6),(16,21,2,6)],seed=3,st=mar),1),lvl(plaster(L,h,False,None,[(4,21,2,6),(10,21,2,6),(16,21,2,6),(4,6,2,6),(10,6,2,6),(16,6,2,6)],seed=4,st=mar),0),'S3')
        box(o,x-.02,y-.02,0,w+.06,w+.06,3,'S3','S1',None)
        gable(o,x,y,h+3,w,w,12,'y',seed=9,endL='S4')
        o.face((x+.2,y+w,h+4.5),(w-.4,0,0),(0,0,7),'R',tri=lambda u,v:v<=1-abs(2*u-1))
        for i in range(4): column(o,x+.09+i*(w-.18)/3,y+w+.03,2,16)
        for q,z in ((x,h+3),(x+w/2,h+15),(x+w,h+3)): a,b=o.P(q,y+w+.05,z); o.rect(a-1,b-3,3,3,'Y1'); o.rect(a+1,b-3,1,3,'Y0')
# ------------------------------------------------ temple 3x3, theatre 3x3
def b_temple(): temple(X0+M,Y0+M,2.88,2.16)
def b_theater():
    cx,cy=1.5,1.9; R=1.42; r0=.52
    def H(u,v):
        r=((u-cx)**2+(v-cy)**2)**.5
        if v>cy+.02 or r>R: return None
        if r<r0: return 2
        if r>R-.13: return 34
        return 5+3*int((r-r0)/.095)
    def top(u,v,h):
        r=((u-cx)**2+(v-cy)**2)**.5; th=np.arctan2(v-cy,u-cx)
        if h==2: return 'E3' if hsh(int(u*30),int(v*30),2)>.12 else 'E2'
        if h==34: return 'S4'
        if abs((th*57.3)%36-18)<1.7: return 'S1'
        return 'S4' if ((r-r0)/.095)%1<.5 else 'S3'
    def side(u,v,z,h):
        if h==2: return 'E2'
        if h<34: return 'S2' if z>h-4 else 'S1'
        th=np.arctan2(v-cy,u-cx); outer=((u-cx)**2+(v-cy)**2)**.5>R-.05
        if not outer: return 'S3' if z>28 else 'S2'
        lit=u<cx; seg=(th*57.3)%15
        if z in (16,17,31): return 'S4' if lit else 'S3'
        zz=z%17
        if 4<seg<11 and 1<zz<(12 if 5.5<seg<9.5 else 10): return 'K'
        return 'S3' if lit else 'S2'
    @part(1)
    def f(o): hts(o,X0,Y0,3,3,H,top,side)
    x,y=X0+.14,Y0+1.98
    @part(2)
    def g(o):
        box(o,x,y,0,2.72,.72,6,lambda u,v:np.where(np.floor(v*6)>=4,IX['S4'],np.where(np.floor(u*65)%8<5,IX['R'],IX['Y1'])),'S1',lambda u,v:np.where(np.floor(v*16)%3==0,IX['E1'],IX['E2']))
        for i in (0,1): 
            xx=x+.02+i*2.36; box(o,xx,y+.08,6,.32,.4,17,plaster(8,17,True,base=False,st=('S4','S3','S2')),plaster(10,17,False,base=False,st=('S4','S3','S2')),'S3'); hip(o,xx,y+.08,23,.32,.4,6,seed=i)
        for i in range(4): column(o,x+.62+i*.5,y+.12,6,11)
        box(o,x+.5,y+.06,17,1.72,.12,3,'S4','S2','S3')
    add(3,lambda:(flag(x+.2,y+.3,28),flag(x+2.56,y+.3,28)))
# ------------------------------------------------ supply
def b_granary():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        w,d,h=1.88,1.42,26; L=w*24
        box(o,x,y,0,w,d,5,'S2','S0','S2')
        def wall(fn,L,lit):
            def g(u,v): r=fn(u,v).copy(); U=np.floor(u*L);V=np.floor(v*h); m=(U%11<3)&(V<20); r[m]=IX['P1' if lit else 'P0']; r[(U%11==2)&(V<20)]=IX['P0' if lit else 'E0']; r[V==21]=IX['T2' if lit else 'T1']; return r
            return g
        box(o,x,y,5,w,d,h,wall(plaster(L,h,True,(19,8,14),[(6,13,3,3),(36,13,3,3)],base=False,seed=5),L,1),wall(plaster(d*24,h,False,None,[(6,13,3,3),(17,13,3,3),(28,13,3,3)],base=False,seed=6),d*24,0),'P1')
        gable(o,x,y,h+5,w,d,16,'x',seed=8)
        box(o,x+.7,y+.5,h+16,.45,.42,7,'P3','P1'); gable(o,x+.7,y+.5,h+23,.45,.42,5,'x',seed=9)
        for i in range(3): box(o,x+.74,y+d+.12*i,0,.44,.12,5-2*i if 5-2*i>0 else 1,'S3','S1','S4')
    add(2,lambda:[sack(x+.2+.17*i,y+1.68,0,('Y1','Y0','E1')) for i in range(3)]+[sack(x+.29,y+1.66,4,('Y1','Y0','E1'))])
    add(2.1,lambda:(crate(x+1.45,y+1.62),crate(x+1.72,y+1.66),jar(x+1.6,y+1.8)))
def b_warehouse(n):
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        w,d=1.88,.8; h=24
        box(o,x,y,0,1.88,1.88,2,'S2','S0',lambda u,v:np.where((np.floor(u*45)%9==0)|(np.floor(v*45)%9==0),IX['E1'],IX['E2']))
        o.face((x,y+.04,2),(w,0,0),(0,0,h),'P1'); o.face((x+.04,y+d,2),(0,-d,0),(0,0,h),'P0')
        o.face((x+.1,y+d*.6,2),(w-.2,0,0),(0,0,14),lambda u,v:np.where(np.floor(u*40)%8==0,IX['K'],np.where(np.floor(v*14)%5==0,IX['E1'],IX['E0'])))
        o.face((x+w,y+d,2),(0,-d,0),(0,0,h),plaster(d*24,h,False,None,[(8,12,3,4)],seed=2))
        for i in range(4): a,b=o.P(x+.04+i*(w-.08)/3,y+d,2); o.rect(a-1,b-h,3,h,'E2'); o.rect(a+1,b-h,1,h,'E0')
        gable(o,x,y,h+2,w,d,12,'x',seed=4)
    spots=[(.3,1.1),(.62,1.12),(.95,1.1),(1.28,1.12),(1.6,1.1),(.3,1.42),(.62,1.44),(.95,1.42),(1.28,1.44),(1.6,1.42),(.4,1.72),(.75,1.72),(1.1,1.72),(1.5,1.72)]
    use={1:[1,8,12],2:[0,1,2,4,6,8,11],3:range(14)}[n]
    for i in use:
        a,b=spots[i]; add(2+a+b,lambda a=a,b=b,i=i:(goods(x+a,y+b,i,2),goods(x+a,y+b,1,7) if n==3 and i in(0,2,4,6,8) and i%3==1 else None))
    if n==3: add(2+2.2,lambda:(crate(x+.62,y+1.1,7),crate(x+1.6,y+1.1,7)))
def b_market():
    x,y=X0+M,Y0+M
    @part(0)
    def f(o): box(o,x,y,0,1.88,1.88,1,'S2','S1',lambda u,v:np.where((np.floor(u*45)%8==0)|(np.floor(v*45)%8==0),IX['S1'],np.where(hsh(np.floor(u*45)//8,np.floor(v*45)//8,3)>.75,IX['S3'],IX['S2'])))
    market(x+.08,y+.02,1.7,.78,'R',1); market(x+.08,y+.92,1.7,.78,'V',2)
    add(99,lambda:(jar(x+1.75,y+1.7),jar(x+1.6,y+1.78),sack(x+.2,y+1.8)))
def b_site(n):
    x,y=X0+M,Y0+M
    @part(0)
    def f(o):
        box(o,x,y,0,1.88,1.88,1,'E1','E0',lambda u,v:np.where(hsh(np.floor(u*22),np.floor(v*22),3)>.8,IX['E1'],IX['E2']))
        for a,b,w,d in ((.1,.1,1.68,.14),(.1,.1,.14,1.68),(1.64,.1,.14,1.68),(.1,1.64,1.68,.14)): box(o,x+a,y+b,1,w,d,3 if n==1 else 9,'S3','S1','S4')
        if n==2:
            for a,b in ((.14,.14),(1.7,.14),(.14,1.7),(.92,1.7),(1.7,1.7),(1.7,.92)): q,r=o.P(x+a,y+b,9); o.rect(q-1,r-20,2,20,'E2'); o.rect(q,r-20,1,20,'E0')
            o.face((x+.14,y+1.7,27),(1.56,0,0),(0,0,2),'E2'); o.face((x+1.7,y+1.7,27),(0,-1.56,0),(0,0,2),'E1'); o.face((x+.14,y+1.7,17),(1.56,0,0),(0,0,1.2),'E3'); o.face((x+1.7,y+1.7,17),(0,-1.56,0),(0,0,1.2),'E1')
    add(9,lambda:(crate(x+.7,y+.8,1),crate(x+1.0,y+.8,1),crate(x+.85,y+.8,6)) if n==1 else (crate(x+.5,y+1.84),))
def b_workshop():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        w,d,h=1.88,.86,20
        box(o,x,y,0,1.88,1.88,1,'E1','E0',lambda u,v:np.where(hsh(np.floor(u*30),np.floor(v*30),8)>.86,IX['E2'],IX['E3']))
        o.face((x,y+.04,1),(w,0,0),(0,0,h),'P1'); o.face((x+w,y+d,1),(0,-d,0),(0,0,h),plaster(d*24,h,False,None,[(8,9,3,4)],seed=2))
        for z in (6,12): o.face((x+.78,y+.3,z),(.72,0,0),(0,0,1.2),'E1'); 
        for z in (7,13):
            for i in range(4): a,b=o.P(x+.86+i*.17,y+.32,z); o.rect(a-1,b-3,3,3,'T3' if i%2 else 'T2')
        for i in range(3): a,b=o.P(x+.04+i*(w-.08)/2,y+d,1); o.rect(a-1,b-h,3,h,'E2'); o.rect(a+1,b-h,1,h,'E0')
        gable(o,x,y,h+1,w,d,11,'x',seed=14)
    @part(2)
    def k(o):
        a,b=o.P(x+.5,y+1.25); X=(s.xx+.5-a)/13; Y=(s.yy+.5-b)/18; m=(X*X+Y*Y<1)&(s.yy<b)|((X*X+((s.yy+.5-b)/6)**2)<1)
        l=-X*.7-Y*.4; r=np.where((np.floor(s.yy-b)%4==0),IX['T1'],np.where(l>.45,IX['T3'],np.where(l>-.2,IX['T2'],IX['T1']))); o.a[m]=r[m]
        mo=((s.xx+.5-a+2)/5)**2+((s.yy+.5-b-2)/8)**2<1; mo&=s.yy<b+3; o.a[mo]=IX['K']; mi=((s.xx+.5-a+2)/3.2)**2+((s.yy+.5-b-3)/5)**2<1; mi&=s.yy<b+3; o.a[mi]=IX['T3']; mi2=((s.xx+.5-a+2)/1.8)**2+((s.yy+.5-b-3)/3)**2<1; mi2&=s.yy<b+3; o.a[mi2]=IX['Y1']
        o.rect(a-3,b-23,6,7,'T2'); o.rect(a+1,b-23,2,7,'T1'); o.rect(a-3,b-24,6,1,'T0')
    for i,(p,q) in enumerate([(1.05,1.1),(1.25,1.1),(1.45,1.1),(1.65,1.1),(1.1,1.4),(1.3,1.4),(1.5,1.4),(1.7,1.4),(1.0,1.7),(1.25,1.72),(1.5,1.72)]): add(3+p+q,lambda p=p,q=q,i=i:jar(x+p,y+q,1,*(('T3','T2') if i%3 else ('T4','T3'))))
def b_dock():
    x,y=X0+M,Y0+M
    @part(1)
    def pier(o):
        for a in (.1,.92,1.74):
            for b in (1.3,2.0,2.8): q,r=o.P(x+a,y+b,5); o.rect(q-1,r,3,10,'E1'); o.rect(q+1,r,1,10,'E0')
        box(o,x,y+1,3,1.88,1.88,3,'E1','E0',lambda u,v:np.where(np.floor(v*45)%4==0,IX['E1'],np.where(hsh(np.floor(v*45)//4,np.floor(u*3),3)>.5,IX['E2'],IX['E3'])))
    @part(1.1)
    def quay(o):
        st=lambda L,l:(lambda u,v:np.where((np.floor(v*7)%4==0)|((np.floor(u*L)+4*(np.floor(v*7)//4))%9==0),IX['S1' if l else 'S0'],IX['S3' if l else 'S2']))
        box(o,x,y,0,1.88,1.02,7,st(45,1),st(24,0),lambda u,v:np.where((np.floor(u*45)%9==0)|(np.floor(v*24)%8==0),IX['S2'],IX['S3']))
    @part(1.2)
    def crane(o):
        a,b=o.P(x+.45,y+.45,7); o.rect(a-1,b-34,3,34,'E2'); o.rect(a+1,b-34,1,34,'E0')
        for i in range(26): o.rect(a-4+i,b-24-i//2,1,2,'E2' if i<20 else 'E1')
        o.rect(a+21,b-36,1,16,'E0'); o.rect(a+19,b-21,5,4,'E3'); o.rect(a+19,b-18,5,1,'E1')
        for i in range(9): o.px(a-1-i//2,b-i*1,'E1'); o.px(a+3+i//2,b-i,'E1')
    add(2,lambda:(jar(x+1.2,y+.5,7),jar(x+1.38,y+.5,7),crate(x+1.6,y+.75,7)))
    add(4,lambda:(crate(x+.5,y+1.7,6),crate(x+.8,y+1.7,6),sack(x+.65,y+2.0,6),jar(x+1.5,y+2.4,6)))
def b_ship(): boat(X0+1,Y0+1)
def fieldbase(w,d,a,b,step):
    m=(gx>=X0+.05)&(gx<X0+w-.05)&(gy>=Y0+.05)&(gy<Y0+d-.05); s.a[m]=np.where(np.floor((gy-Y0)*step)%2==0,IX[a],IX[b])[m]
    o=s.new(); o.a[m]=0; e=np.pad(m,1); inn=e[:-2,1:-1]&e[2:,1:-1]&e[1:-1,:-2]&e[1:-1,2:]; s.a[m&~inn]=IX['E0']
def rail(x1,y1,x2,y2):
    @part((x1+x2+y1+y2)/2-10)
    def f(o):
        o.face((x1,y1,3),(x2-x1,y2-y1,0),(0,0,1.2),'E2'); o.face((x1,y1,6),(x2-x1,y2-y1,0),(0,0,1.2),'E3'); n=int(max(abs(x2-x1),abs(y2-y1))/.45)
        for i in range(n+1): a,b=o.P(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n); o.rect(a-1,b-8,2,8,'E1')
def b_wheat():
    fieldbase(4,4,'E2','E1',8)
    def row(x,w,yy,i):
        def f():
            o=s.new(); L=w*24
            o.face((x,yy,0),(w,0,0),(0,0,10),lambda u,v:np.where(v*10<7+3*hsh(np.floor(u*L),i,3),np.where(v*10>5,np.where(hsh(np.floor(u*L),i,6)>.35,IX['Y1'],IX['Y0']),np.where(np.floor(u*L)%2==0,IX['Y0'],IX['E1'])),-1)); s.over(o)
        add(x+w/2+yy-10,f)
    for i in range(15):
        yy=Y0+.35+i*.24
        if i<6: row(X0+1.85,1.95,yy,i)
        else: row(X0+.2,3.6,yy,i)
    house(X0+.2,Y0+.15,1.2,1.0,14,10,'x',41); c.objs[-1]=(-.5,c.objs[-1][1])
    add(-.2,lambda:(sack(X0+1.55,Y0+1.1,0,('Y1','Y0','E1')),sack(X0+1.65,Y0+1.3,0,('Y1','Y0','E1'))))
    rail(X0+.08,Y0+3.93,X0+3.93,Y0+3.93); rail(X0+3.93,Y0+3.93,X0+3.93,Y0+.1); c.objs[-1]=(50,c.objs[-1][1]); c.objs[-2]=(50,c.objs[-2][1])
def b_vineyard():
    fieldbase(4,4,'E2','E2',8)
    def row(x,w,yy,i):
        def f():
            o=s.new(); L=w*24
            for k in range(int(w/.6)+1): a,b=o.P(x+k*w/int(w/.6),yy); o.rect(a-1,b-13,2,13,'E1')
            def sh(u,v):
                U=np.floor(u*L);V=np.floor(v*13);h=hsh(U//2,V//2,i); g=np.where(h>.72,IX['G3'],np.where(h>.25,IX['G2'],IX['G1']))
                b=((U//3+V//3+i)%3==0)&(V<9)&(hsh(U//3,V//3,i+9)>.35); g=np.where(b,np.where((U%3==0)|(V%3==2),IX['V'],IX['K']),g)
                return np.where((V>=4)&(V<11+2*hsh(U//3,1,i)),g,-1)
            o.face((x,yy,0),(w,0,0),(0,0,13),sh); o.outline('G0'); s.over(o)
        add(x+w/2+yy-10,f)
    for i in range(7):
        yy=Y0+.55+i*.5
        if i<3: row(X0+1.9,1.9,yy,i)
        else: row(X0+.2,3.6,yy,i)
    house(X0+.2,Y0+.15,1.2,1.0,14,10,'x',44); c.objs[-1]=(-.5,c.objs[-1][1])
    add(-.2,lambda:(jar(X0+1.55,Y0+1.1,0,'V','K'),jar(X0+1.68,Y0+1.25)))
# ------------------------------------------------ city wall, 1x1 pieces that join without a seam
WH=22
def stones(lit,h,flip=False):
    A,B=('S3','S1') if lit else ('S2','S0')
    def f(u,v):
        U=np.floor(u*24);V=np.floor(v*h);r=np.where((V%5==0)|((U+4*(V//5%2))%8==0),IX[B],IX[A]); k=hsh((U+4*(V//5%2))//8,V//5,3)
        r=np.where((r==IX[A])&(k>.8),IX['S4' if lit else 'S3'],r); return np.where(V>=h-2,IX['S4' if lit else 'S3'],r)
    return f
def merlons(o,x,y,w,d,z,ax):
    for k in range(3):
        for side in (0,1):
            if ax=='x': box(o,x+.05+k/3,y+side*(d-.16),z,.2,.16,5,'S3','S1','S4')
            else: box(o,x+side*(w-.16),y+.05+k/3,z,.16,.2,5,'S3','S1','S4')
def wallrun(o,ks,ax,h=WH,gate=None):
    for k in ks:
        x,y=(X0+k,Y0+.22) if ax=='x' else (X0+.22,Y0+k); w,d=(1,.56) if ax=='x' else (.56,1)
        L=stones(True,h); Rr=stones(False,h)
        box(o,x,y,0,w,d,h,L,Rr,lambda u,v:IX['S2']); merlons(o,x,y,w,d,h,ax)
def seamless(ax):
    L=s.new(); wallrun(L,(-1,0,1),ax); L.outline()
    m=s.new(); wallrun(m,(0,),ax); n=s.new(); wallrun(n,(1,),ax); p=s.new(); wallrun(p,(-1,),ax)
    M=(m.a>=0)&~(n.a>=0); e=np.pad(M,1); dil=e[:-2,1:-1]|e[2:,1:-1]|e[1:-1,:-2]|e[1:-1,2:]
    keep=M|(dil&(n.a<0)&(p.a<0)); s.a[keep]=L.a[keep]
def b_wall(ax): add(1,lambda:seamless(ax))
def b_tower():
    @part(1)
    def f(o):
        x,y,w,h=X0+.06,Y0+.06,.88,36
        def win(fn):
            def g(u,v): r=fn(u,v).copy(); U=np.floor(u*21);V=np.floor(v*h); r[(U>=9)&(U<11)&(V>=18)&(V<25)]=IX['K']; return r
            return g
        box(o,x,y,0,w,w,h,win(stones(True,h)),win(stones(False,h)),'S2')
        for a in (0,.34,.68):
            for b in (0,.68): box(o,x+a,y+b,h,.2,.2,5,'S3','S1','S4'); box(o,x+b,y+a,h,.2,.2,5,'S3','S1','S4')
        for b in (.34,.68): box(o,x+.68,y+b,h,.2,.2,5,'S3','S1','S4')
        for a in (0,.34,.68): box(o,x+a,y+.68,h,.2,.2,5,'S3','S1','S4')
def b_gate(ax):
    """wall runs along ax, the road passes through"""
    @part(1)
    def f(o):
        h=32; x,y,w,d=(X0,Y0+.1,1,.8) if ax=='x' else (X0+.1,Y0,.8,1)
        def arch(fn):
            def g(u,v):
                r=fn(u,v).copy(); U=u*24-12;V=v*h; a=((U/7.5)**2+(np.maximum(V-10,0)/8)**2<1); b=((U/9.5)**2+(np.maximum(V-10,0)/10)**2<1)
                r[b]=IX['S4' if ax=='x' else 'S3']; r[a]=IX['K']; r[a&(np.abs(U)>5)&(V<16)]=IX['E1']; k=(np.floor(V)==22)|(np.floor(V)==23); r[k]=IX['R' if ax=='x' else 'T0']; return r
            return g
        box(o,x,y,0,w,d,h,arch(stones(1,h)) if ax=='x' else stones(1,h),stones(0,h) if ax=='x' else arch(stones(0,h)),'S2'); merlons(o,x,y,w,d,h,ax)
    add(2,lambda:flag(X0+.5,Y0+.5,34))
# ------------------------------------------------ year two: school, bathhouse, library, well, vegetable farm
MAR=('S4','S3','S2')
def patina(L,D,lit,seed=0): return tiles(L,D,lit,seed,cols=('W3','W2','W1','W0'))
def paving(L,a='S2',b='S3',g='S1',n=8): return lambda u,v:np.where((np.floor(u*L)%n==0)|(np.floor(v*L)%n==0),IX[g],np.where(hsh(np.floor(u*L)//n,np.floor(v*L)//n,3)>.7,IX[b],IX[a]))
def dome(o,x,y,z,r,h,cols=('S4','S3','S2','S1'),rib=0):
    a,b=o.P(x,y,z); X=(s.xx+.5-a)/r; Y=(s.yy+.5-b); m=((X*X+(Y/h)**2)<1)&(Y<0)|((X*X+(Y/(r*.5))**2)<1)
    l=-X*.75-np.where(Y<0,Y/h,0)*.45+(hsh(s.xx//2,s.yy//2,7)-.5)*.12
    q=np.where(l>.55,IX[cols[0]],np.where(l>.05,IX[cols[1]],np.where(l>-.5,IX[cols[2]],IX[cols[3]]))); o.a[m]=q[m]
def pupil(x,y,col,z=0,hair='E0'):
    a,b=s.P(x,y,z); o=s.new(); o.sprite(a-2,b-8,[".hh.","hhss",".ss.","cccc","sccs","cccc"],dict(h=hair,s='T4',c=col)); finish(o)
def b_school():
    x,y=X0+M,Y0+M
    @part(0)
    def f(o): box(o,x,y,0,1.88,1.88,2,'S2','S0',paving(45,'P2','P3','P1',9))
    @part(1)
    def g(o):
        w,d,h=1.88,.74,19
        win=[(4,8,3,5),(36,8,3,5)]
        box(o,x,y,2,w,d,h,plaster(45,h,True,(20,6,12),win,seed=5),plaster(18,h,False,None,[(5,8,3,5),(11,8,3,5)],seed=6),'P1')
        gable(o,x,y,h+2,w,d,11,'x',seed=21)
    @part(2)
    def a(o): # blue awning along the front, the school's mark
        for i in range(4): q,r=o.P(x+.06+i*.587,y+1.12,2); o.rect(q-1,r-11,2,11,'E1')
        o.face((x,y+.74,17),(1.88,0,0),(0,.42,-4),lambda u,v:np.where(np.floor(u*45/4)%2==0,IX['W1'],IX['S4'])); o.face((x,y+1.16,13),(1.88,0,0),(0,0,-3),lambda u,v:np.where(np.floor(u*45/4)%2==0,IX['W0'],IX['S3']))
    @part(3.2)
    def bd(o): # writing board on an easel
        q,r=o.P(x+.22,y+1.55,2); o.rect(q-5,r-3,1,4,'E1'); o.rect(q+4,r-1,1,4,'E1'); o.poly([(q-6,r-15),(q+6,r-10),(q+6,r+0),(q-6,r-5)],'E1'); o.poly([(q-5,r-13),(q+5,r-9),(q+5,r-1),(q-5,r-6)],'S4')
        for k in range(3):
            for m in range(7): 
                if hsh(m,k,4)>.25: o.px(q-4+m,r-11+k*3+m//2,'S0')
    for k,(a_,b_,cl,hr) in enumerate([(.78,1.42,'R','E0'),(1.12,1.42,'Y1','E1'),(1.46,1.42,'G2','E0'),(.78,1.72,'W2','E1'),(1.12,1.72,'V','E0')]):
        add(3+a_+b_,lambda a_=a_,b_=b_,cl=cl,hr=hr:pupil(x+a_,y+b_,cl,2,hr))
    @part(3.1+1.62+1.3)
    def sc(o): # scroll basket
        q,r=o.P(x+1.62,y+1.68,2); o.rect(q-4,r-6,8,6,'E2'); o.rect(q+1,r-6,3,6,'E1'); o.rect(q-3,r-11,2,5,'P3'); o.rect(q,r-12,2,6,'P2'); o.rect(q+2,r-10,2,4,'P3'); o.px(q-3,r-11,'R'); o.px(q,r-12,'R')
def b_bathhouse():
    x,y=X0+M,Y0+M
    @part(0)
    def f(o): box(o,x,y,0,1.88,1.88,3,'S3','S1',paving(45,'S3','S4','S2',9))
    @part(1)
    def g(o):
        w,d,h=1.88,.92,19
        def arches(fn,L,lit):
            def q(u,v):
                r=fn(u,v).copy(); U=np.floor(u*L)%15-7; V=np.floor(v*h); m=(np.abs(U)<4)&(V<13)&((U/4.)**2+(np.maximum(V-8,0)/5.)**2<1); e=(np.abs(U)<6)&(V<15)&((U/5.6)**2+(np.maximum(V-8,0)/6.5)**2<1); r[e]=IX['S4' if lit else 'S3']; r[m]=IX['K']; r[m&(V<4)]=IX['W1']; r[V==h-3]=IX['T2' if lit else 'T1']; return r
            return q
        box(o,x,y,3,w,d,h,arches(plaster(45,h,True,base=False,seed=3,st=('P2','P1','P0')),45,1),arches(plaster(22,h,False,base=False,seed=4,st=('P2','P1','P0')),22,0),lambda u,v:IX['S3'])
        o.face((x+.05,y+.05,h+3),(w-.1,0,0),(0,d-.1,0),lambda u,v:np.where(np.floor(v*22)<2,IX['S2'],IX['S3']))
        dome(o,x+.5,y+.46,h+3,16,15,('W3','W2','W1','W0')); dome(o,x+1.34,y+.46,h+3,18,19,('W3','W2','W1','W0'))
        for q_,z in ((.5,18),(1.34,22)): a,b=o.P(x+q_,y+.46,h+z); o.rect(a-1,b-4,3,4,'Y1'); o.rect(a+1,b-4,1,4,'Y0')
    @part(2)
    def p(o): # open pool
        o.face((x+.2,y+1.06,4),(1.5,0,0),(0,.66,0),'S4'); o.face((x+.2,y+1.72,4),(1.5,0,0),(0,0,-2),'S2'); o.face((x+1.7,y+1.72,4),(0,-.66,0),(0,0,-2),'S1')
        o.face((x+.28,y+1.13,4),(1.34,0,0),(0,.51,0),lambda u,v:np.where(v<.16,IX['W0'],np.where(hsh(np.floor(u*32)//4,np.floor(v*12)//2,5)>.72,IX['W3'],np.where(hsh(np.floor(u*32)//3,np.floor(v*12),6)>.6,IX['W1'],IX['W2']))))
    def bather(a_,b_,hr):
        def f(): a,b=s.P(x+a_,y+b_,3); o=s.new(); o.sprite(a-2,b-5,[".hh.","hsss",".ss.","ssss"],dict(h=hr,s='T4')); o.rect(a-3,b-1,6,1,'W3'); m=o.a>=0; s.over(o)
        return f
    add(3,bather(.62,1.32,'E0')); add(3.1,bather(1.08,1.42,'E1'))
    @part(4)
    def st(o): pass
    def steam():
        for a_,b_,z in ((.45,1.3,9),(.9,1.25,13),(1.35,1.4,10)):
            a,b=s.P(x+a_,y+b_,z); a=int(a);b=int(b)
            for dx,dy in ((0,0),(1,-1),(1,-2),(0,-3),(-1,-4),(-1,-5),(0,-6)): s.px(a+dx,b+dy,'S4')
    add(5,steam)
def b_library():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        w,d,h=1.56,1.5,31; X,Y=x+.02,y+.02
        for k in range(3): box(o,x+.0,y+.0,k*2,1.88-k*.1,1.88-k*.1,2,'S3','S1','S4')
        def body(fn,L,lit):
            def g(u,v):
                r=fn(u,v).copy(); U=np.floor(u*L);V=np.floor(v*h); r[(V==16)|(V==17)]=IX['W1' if lit else 'W0']; r[V==18]=IX['Y1' if lit else 'Y0']; return r
            return g
        wl=[(i,20,4,8) for i in (3,11,19,27)]+[(3,4,4,8),(27,4,4,8)]; wr=[(i,zz,4,8) for i in (4,13,22,30) for zz in (4,20)]
        box(o,X,Y,6,w,d,h,body(plaster(37,h,True,(15,7,13),wl,base=False,seed=3,st=MAR),37,1),body(plaster(36,h,False,None,wr,base=False,seed=4,st=MAR),36,0),'S3')
        gable(o,X,Y,h+6,w,d+.18,15,'y',seed=9,rf=patina,endL='S4')
        yy=Y+d+.18
        o.face((X+.12,yy,h+7.5),(w-.24,0,0),(0,0,11),'W0',tri=lambda u,v:v<=1-abs(2*u-1))
        a,b=o.P(X+w/2,yy,h+12); o.rect(a-5,b-3,10,5,'P3'); o.rect(a-5,b+1,10,1,'P1'); o.rect(a-6,b-4,2,7,'Y1'); o.rect(a+4,b-4,2,7,'Y0')
        for k in (0,1): o.rect(a-3,b-2+k*2,6 if k==0 else 4,1,'E1')
        o.face((X,yy,h+4),(w,0,0),(0,0,3),'S4'); o.face((X,yy,h+4),(w,0,0),(0,0,1),'W1')
        for i in range(5): column(o,X+.07+i*(w-.14)/4,yy-.02,6,h-2)
        for q,z in ((X,h+6),(X+w/2,h+21),(X+w,h+6)): a,b=o.P(q,yy+.05,z); o.rect(a-1,b-4,3,4,'Y1'); o.rect(a+1,b-4,1,4,'Y0')
def b_well():
    x,y=X0+.5,Y0+.54
    @part(1)
    def f(o):
        a,b=o.P(x,y); a=int(a); b=int(b); U=s.xx+.5-a; V=s.yy+.5-b
        rng=lambda z,r:((U/r)**2+((V+z)/(r*.5))**2<1)
        body=np.zeros(s.a.shape,bool)
        for z in range(0,11): body|=rng(z,14)
        k=np.where(((s.yy-b)%4==0)|((s.xx-a+4*(((s.yy-b)//4)%2))%7==0),IX['S1'],np.where(U<-3,IX['S4'],np.where(U<6,IX['S3'],IX['S2']))); o.a[body]=k[body]
        o.a[rng(10,14)]=IX['S4']; o.a[rng(10,10.5)]=IX['S0']; o.a[rng(8.5,9.2)&rng(10,10.5)]=IX['W1']; o.a[rng(7.4,6)&rng(10,10.5)]=IX['W2']
    @part(2)
    def r(o):
        a,b=o.P(x,y); a=int(a); b=int(b)
        o.rect(a-13,b-33,3,24,'E2'); o.rect(a-11,b-33,1,24,'E0'); o.rect(a+10,b-33,3,24,'E1'); o.rect(a+12,b-33,1,24,'E0'); o.rect(a-10,b-26,20,2,'E1'); o.rect(a-3,b-27,6,4,'E3'); o.rect(a-3,b-24,6,1,'E1'); o.rect(a,b-23,1,8,'E3')
        o.rect(a-3,b-16,6,5,'E2'); o.rect(a+1,b-16,2,5,'E1'); o.rect(a-3,b-14,6,1,'S1')
        for k in range(9):
            w=17-k; q=[(a-w,b-33-k)]; 
            for i in range(-w,w+1): o.px(a+i,b-32-k,('T3' if (i+k*2)%5 else 'T2') if i<3 else ('T2' if (i+k*2)%5 else 'T1'))
        o.rect(a-8,b-42,17,1,'T4'); o.rect(a-17,b-31,35,1,'T1')
    add(3,lambda:jar(X0+.93,Y0+.66))
CROPS=[('cabbage',),('carrot',),('eggplant',),('lettuce',),('cabbage',),('carrot',),('eggplant',)]
def b_vegetable():
    fieldbase(4,4,'E1','E0',4)
    def plant(x,yy,kind,k):
        def f():
            a,b=s.P(x,yy); a=int(a); b=int(b); o=s.new()
            if kind=='cabbage': o.sprite(a-4,b-7,["..gGg...",".gGLLGg.","gGLLLLGg","gGLLGLGg",".dGGGGd.","..dddd.."],dict(g='G2',G='G3',L='G4',d='G1'))
            elif kind=='carrot': o.sprite(a-3,b-10,["G..G..","G.GG.G",".GgG.G",".gGgG.","..TT..",".TOOT.",".TOOt.","..tt.."],dict(G='G3',g='G2',T='T3',O='T4',t='T2'))
            elif kind=='eggplant': o.sprite(a-4,b-10,["..gGg...",".gGGGGg.","gGGgGGGg","gVGGgVGg",".VvGGVv.",".Vv..vV.","..d..d.."],dict(g='G1',G='G2',V='V',v='K',d='E0'))
            else: o.sprite(a-4,b-6,[".Y.GG.Y.","GYGYYGYG","GYYGGYYG",".gGYYGg.","..gggg.."],dict(Y='G4',G='G3',g='G1'))
            o.outline('G0' if kind!='carrot' else 'G0'); s.over(o)
        add(x+yy-10,f)
    kinds=['cabbage','carrot','eggplant','lettuce','cabbage','carrot','eggplant','lettuce']
    for i in range(7):
        yy=Y0+.62+i*.5; x0=X0+(1.95 if i<2 else .32); n=int((X0+3.8-x0)/.29)
        for k in range(n): plant(x0+k*.29,yy,kinds[i],k)
    house(X0+.2,Y0+.15,1.2,1.0,12,10,'x',47,kind='thatch',st=('E3','E2','E1')); c.objs[-1]=(-.5,c.objs[-1][1])
    add(-.2,lambda:(crate(X0+1.6,Y0+.75),sack(X0+1.6,Y0+1.05,0,('G4','G3','G1'))))
    @part(X0+2.0+Y0+2.38-10)
    def scare(o):
        a,b=o.P(X0+2.0,Y0+2.38); a=int(a); b=int(b); o.rect(a-1,b-22,2,22,'E1'); o.rect(a-8,b-18,17,2,'E2'); o.rect(a-4,b-18,9,9,'R'); o.rect(a+2,b-18,3,9,'T0'); o.rect(a-3,b-24,6,6,'E3'); o.rect(a-6,b-25,12,2,'E2'); o.rect(a-3,b-28,6,3,'E3'); o.px(a-2,b-21,'K'); o.px(a+1,b-21,'K')
    rail(X0+.08,Y0+3.93,X0+3.93,Y0+3.93); rail(X0+3.93,Y0+3.93,X0+3.93,Y0+.1); c.objs[-1]=(50,c.objs[-1][1]); c.objs[-2]=(50,c.objs[-2][1])
def save(name,w,d,fn):
    s.a[:]=-1; c.objs.clear(); fn()
    for _,f in sorted(c.objs,key=lambda q:q[0]): f()
    ys,xs=np.where(s.a>=0); y0,x0=ys.min(),xs.min(); b=s.a[y0:ys.max()+1,x0:xs.max()+1]; m=b>=0
    im=np.zeros(b.shape+(4,),np.uint8); im[m,:3]=RGB[b[m]]; im[m,3]=255
    Image.fromarray(im).save(f'buildings/{name}.png')
    ax,ay=s.P(X0+w,Y0+d); META[name]=dict(tiles=[w,d],size=[b.shape[1],b.shape[0]],anchor=[int(ax-x0),int(ay-y0)])
if __name__=='__main__':
    os.makedirs('buildings',exist_ok=True)
    for i,f in enumerate((h0,h1,h2,h3,h4,h5,h6,h7)): save(f'house-{i}',1,1,f)
    save('temple',3,3,b_temple); save('theater',3,3,b_theater); save('granary',2,2,b_granary)
    for n in (1,2,3): save(f'warehouse-{n}',2,2,lambda n=n:b_warehouse(n))
    save('market',2,2,b_market); save('market-site-1',2,2,lambda:b_site(1)); save('market-site-2',2,2,lambda:b_site(2))
    save('workshop-pottery',2,2,b_workshop); save('dock',2,3,b_dock); save('ship',1,1,b_ship)
    save('farm-wheat',4,4,b_wheat); save('farm-vineyard',4,4,b_vineyard)
    save('wall-x',1,1,lambda:b_wall('x')); save('wall-y',1,1,lambda:b_wall('y')); save('wall-tower',1,1,b_tower); save('wall-gate-x',1,1,lambda:b_gate('x')); save('wall-gate-y',1,1,lambda:b_gate('y'))
    save('school',2,2,b_school); save('bathhouse',2,2,b_bathhouse); save('library',2,2,b_library); save('well',1,1,b_well); save('farm-vegetable',4,4,b_vegetable)
    open('buildings.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
