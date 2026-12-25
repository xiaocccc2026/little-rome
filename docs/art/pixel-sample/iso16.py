"""Sample parts of the city, drawn with kit.py: ground, road, river, houses, temple, stall, bridge, boat, people."""
import numpy as np
from kit import *
W,H,OX,OY=384,288,192,-6
s=C(W,H,OX,OY)
gx,gy=s.G()
fx,fy=np.floor(gx).astype(int),np.floor(gy).astype(int)
def noise(x,y,sc,seed):
    x=x/sc;y=y/sc;xi=np.floor(x);yi=np.floor(y);u=x-xi;v=y-yi;u=u*u*(3-2*u);v=v*v*(3-2*v)
    f=lambda a,b:hsh(xi+a,yi+b,seed)
    return (f(0,0)*(1-u)+f(1,0)*u)*(1-v)+(f(0,1)*(1-u)+f(1,1)*u)*v
bay=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16.
B=bay[s.yy%4,s.xx%4]
# ---------- ground
n=noise(gx,gy,2.6,1)*.7+noise(gx,gy,1.1,2)*.3
s.a[:]=IX['G2']
s.a[(n>.56)]=IX['G3']; s.a[(n>.53)&(n<=.56)&((s.xx+s.yy)%2==0)]=IX['G3']

# roads
R1=(gy>=6)&(gy<7); R2=(gx>=5)&(gx<6)
road=(R1|R2)&~((gx>=9.95)&(gx<12.6)&~R1)
road&=~(R2&(gx>9))
RV0,RV1=10.0,12.3
wob=.13*np.sin(gy*2.1)+.07*np.sin(gy*5.3+1)
wob2=.13*np.sin(gy*1.7+2)+.07*np.sin(gy*4.7)
river=(gx>RV0+wob)&(gx<RV1+wob2)
def slab(gx,gy):
    U=gx*3;V=gy*3;h=hsh(np.floor(U),np.floor(V),8);j=((U%1)<.12)|((V%1)<.12)
    k=hsh(s.xx//2,s.yy,12)
    return np.where(j,IX['S1'],np.where((h<.13)|(k>.96),IX['S3'],IX['S2']))
s.a[road]=slab(gx,gy)[road]
edge=road&(((gy<6.09)|(gy>=6.91))&R1&~R2|((gx<5.09)|(gx>=5.91))&R2&~R1)
s.a[edge]=IX['S3']
# dark lip of the kerb on grass
rp=np.pad(road,1); near=(rp[:-2,1:-1]|rp[1:-1,:-2]|rp[1:-1,2:]|rp[2:,1:-1])&~road
s.a[near]=IX['G1']
# river bank
bank=((gx>RV0+wob-.42)&(gx<RV1+wob2+.42))
b1=hsh(s.xx//2,s.yy,3)
fr=((gx>RV0+wob-.55-.2*noise(gx,gy,.3,9))&(gx<RV1+wob2+.55+.2*noise(gx,gy,.3,4)))
s.a[fr&~road]=IX['E3']; s.a[fr&~road&(b1>.93)]=IX['E2']
s.a[bank&~road&((gx>RV0+wob-.17)&(gx<RV0+wob+.0))]=IX['E2']
s.a[river]=IX['W2']
d=np.minimum(gx-(RV0+wob),(RV1+wob2)-gx)
s.a[river&(d>.30)]=IX['W1']; s.a[river&(d>.24)&(d<=.30)&((s.xx+s.yy)%2==0)]=IX['W1']
# cliff on near (left) side seen from front: dark lip; foam on far side
s.a[river&((gx-(RV0+wob))<.09)]=IX['E1']; s.a[river&((gx-(RV0+wob))>=.09)&((gx-(RV0+wob))<.15)]=IX['W3']
s.a[river&(((RV1+wob2)-gx)<.07)]=IX['W3']
def ripple(x,y,l,c='W3'):
    for i in range(l): 
        if 0<=x+i<W and 0<=y<H and river[y,x+i] and d[y,x+i]>.25: s.a[y,x+i]=IX[c]
rng=np.random.RandomState(4)
for _ in range(150):
    x,y,l=rng.randint(0,W),rng.randint(0,H),rng.randint(4,13); ripple(x,y,l,'W2'); 
    if rng.rand()<.35: ripple(x+2,y+1,l-4,'W3')
# tufts
for _ in range(330):
    x,y=rng.randint(3,W-4),rng.randint(3,H-4)
    if (road|fr|near)[max(0,y-3):y+3,max(0,x-3):x+4].any(): continue
    k=rng.rand()
    if k<.6: s.px(x,y,'G1');s.px(x+2,y,'G1');s.px(x+1,y+1,'G1'); s.px(x+1,y-1,'G4')
    elif k<.8: s.px(x,y,'G4');s.px(x+1,y,'G4')
    elif k<.9: s.px(x,y,'S4');s.px(x+1,y+1,'G1')
    else: s.px(x,y,'Y1');s.px(x,y+1,'G1')
objs=[]
def add(depth,fn): objs.append((depth,fn))
def gshadow(x,y,w,d,h,k=.028):
    # light from the left: shadow slides to +gx,-gy
    L=h*k; m=np.zeros(s.a.shape,bool)
    for t in np.linspace(0,1,16):
        m|=(gx>=x+L*t)&(gx<x+w+L*t)&(gy>=y-L*t*.3)&(gy<y+d-L*t*.3)
    s.shadow(m&~river)
# ---------- wall / roof textures
def plaster(L,h,lit,door=None,win=(),base=True,band=None,awn=None,seed=0,st=('P3','P2','P1')):
    a,b,c=st if lit else (st[1],st[2],'P0')
    def f(u,v):
        U=np.floor(u*L);Vv=np.floor(v*h)
        r=np.full(u.shape,IX[a]); r[(hsh(U//3,Vv//2,seed)>.86)]=IX[b]
        r[Vv>=h-2]=IX[b]
        if base: r[Vv<3]=IX['S2' if lit else 'S1']; r[(Vv<3)&((U+3*Vv)%6==0)]=IX['S1' if lit else 'S0']
        if band is not None: r[(Vv>=band)&(Vv<band+1)]=IX['T2' if lit else 'T1']
        for (wx,wy,ww,wh) in win:
            m=(U>=wx)&(U<wx+ww)&(Vv>=wy)&(Vv<wy+wh); r[m]=IX['K']
            r[(U>=wx)&(U<wx+ww)&(Vv==wy-1)]=IX['E1' if lit else 'E0']
            r[(U==wx)&(Vv>=wy)&(Vv<wy+wh)]=IX['E1']
        if door:
            dx,dw,dh=door; m=(U>=dx-1)&(U<dx+dw+1)&(Vv<dh+1); r[m]=IX['E0']
            m=(U>=dx)&(U<dx+dw)&(Vv<dh); r[m]=IX['E1' if lit else 'E0']; r[m&((U-dx)%2==1)]=IX['E0' if lit else 'K']
        return r
    return f
def tiles(L,D,lit,seed=0,cols=('T4','T3','T2','T1')):
    hi,a,b,c=cols if lit else (cols[1],cols[2],cols[3],'T0')
    def f(u,v):
        U=np.floor(u*L);V=np.floor(v*D)
        row=V//3; r=np.full(u.shape,IX[a])
        r[U%3==0]=IX[b]; r[(V%3==0)&(U%3!=1)]=IX[b]
        h=hsh(U//3,row,seed); r[(h>.86)&(U%3==1)]=IX[hi]; r[(h<.12)&(U%3!=0)]=IX[b]
        r[V<1]=IX[c]; r[V>=D-1]=IX[hi]
        return r
    return f
def thatch(L,D,lit,seed=0):
    a,b,c=('E3','E2','E1') if lit else ('E2','E1','E0')
    def f(u,v):
        U=np.floor(u*L);V=np.floor(v*D);r=np.full(u.shape,IX[a]);h=hsh(U,V//4,seed)
        r[h<.45]=IX[b];r[(h<.12)]=IX[c];r[(V%5==0)&(h<.7)]=IX[c];r[V<1]=IX[c];return r
    return f
def box(o,x,y,z,w,d,h,left,right,top=None):
    o.face((x,y+d,z),(w,0,0),(0,0,h),left); o.face((x+w,y+d,z),(0,-d,0),(0,0,h),right)
    if top is not None: o.face((x,y,z+h),(w,0,0),(0,d,0),top)
def gable(o,x,y,z,w,d,rise,axis='x',ov=.09,rf=tiles,endL='P3',endR='P2',seed=0,drop=1):
    """roof on box top. axis x: ridge along gx"""
    if axis=='x':
        o.face((x-ov,y-ov,z-drop),(w+2*ov,0,0),(0,d/2+ov,rise+drop),rf(w*24,d*8,False,seed))
        o.face((x+w,y+d,z),(0,-d,0),(0,0,rise),endR,tri=lambda u,v:v<=1-abs(2*u-1))
        L=(w+2*ov)*24
        o.face((x-ov,y+d+ov,z-drop),(w+2*ov,0,0),(0,-(d/2+ov),rise+drop),rf(L,(d/2+ov)*12+rise,True,seed))
    else:
        o.face((x-ov,y-ov,z-drop),(0,d+2*ov,0),(w/2+ov,0,rise+drop),rf(d*24,w*8,True,seed))
        o.face((x,y+d,z),(w,0,0),(0,0,rise),endL,tri=lambda u,v:v<=1-abs(2*u-1))
        L=(d+2*ov)*24
        o.face((x+w+ov,y+d+ov,z-drop),(0,-(d+2*ov),0),(-(w/2+ov),0,rise+drop),rf(L,(w/2+ov)*12+rise,False,seed))
def hip(o,x,y,z,w,d,rise,ov=.09,seed=0,rf=tiles):
    x-=ov;y-=ov;w+=2*ov;d+=2*ov;z-=1
    # pyramid / hip: left (+gy) and right (+gx) faces
    r=min(w,d)/2
    if w>=d:
        k=r/w; o.face((x,y,z),(w,0,0),(0,r,rise),rf(w*24,8,False,seed),tri=lambda u,v:(u>=k*v)&(u<=1-k*v))
        o.face((x,y,z),(0,d,0),(r,0,rise),rf(d*24,8,True,seed),tri=lambda u,v:(u>=v/2)&(u<=1-v/2))
    else:
        k=r/d; o.face((x,y,z),(w,0,0),(0,r,rise),rf(w*24,8,False,seed),tri=lambda u,v:(u>=v/2)&(u<=1-v/2))
        o.face((x,y,z),(0,d,0),(r,0,rise),rf(d*24,8,True,seed),tri=lambda u,v:(u>=k*v)&(u<=1-k*v))
    if w>=d:
        k=r/w; o.face((x,y+d,z),(w,0,0),(0,-r,rise),rf(w*24,r*12+rise,True,seed),tri=lambda u,v:(u>=k*v)&(u<=1-k*v))
        o.face((x+w,y+d,z),(0,-d,0),(-r,0,rise),rf(d*24,r*12+rise,False,seed),tri=lambda u,v:(u>=v/2)&(u<=1-v/2))
    else:
        k=r/d; o.face((x,y+d,z),(w,0,0),(0,-r,rise),rf(w*24,r*12+rise,True,seed),tri=lambda u,v:(u>=v/2)&(u<=1-v/2))
        o.face((x+w,y+d,z),(0,-d,0),(-r,0,rise),rf(d*24,r*12+rise,False,seed),tri=lambda u,v:(u>=k*v)&(u<=1-k*v))
def finish(o): o.outline(); s.over(o)
def house(x,y,w=1.5,d=1.3,h=17,rise=11,axis='x',seed=0,kind='tile',floors=1,st=('P3','P2','P1'),door='L',awn=None):
    gshadow(x,y,w,d,h+rise*.6)
    def f():
        o=s.new(); Lw,Ld=w*24,d*24
        wl=[(i,h-9,3,4) for i in range(4,int(Lw)-6,9)]; wr=[(i,h-9,3,4) for i in range(5,int(Ld)-6,9)]
        if floors==1:
            wl=[q for q in wl if not(door=='L' and abs(q[0]-Lw/2+2)<6)] 
        dl=(int(Lw/2)-3,6,11) if door=='L' else None; dr=(int(Ld/2)-3,6,11) if door=='R' else None
        if floors==1 and door=='R': wr=[q for q in wr if abs(q[0]-Ld/2+2)>=6]
        band=h//2+1 if floors==2 else None
        box(o,x,y,0,w,d,h,plaster(Lw,h,True,dl,wl,band=band,seed=seed,st=st),plaster(Ld,h,False,dr,wr,band=band,seed=seed+1,st=st),'P1')
        rf=tiles if kind=='tile' else thatch
        if axis=='hip': hip(o,x,y,h,w,d,rise,seed=seed,rf=rf)
        else: gable(o,x,y,h,w,d,rise,axis,rf=rf,seed=seed,endL=st[0],endR=st[1])
        if awn:
            q=(0,.32,-4); o.face((x+w*.22,y+d,13),(w*.56,0,0),q,lambda u,v:np.where(np.floor(u*w*.56*24/3)%2==0,IX[awn],IX['S4']))
        finish(o)
    add(x+w/2+y+d/2,f)
def tree(x,y,r=11,h=20,seed=0,kind='pine'):
    px_,py_=s.P(x,y)
    m=((s.xx-px_-7)/ (r*1.15))**2+((s.yy-py_+2)/(r*.5))**2<1; s.shadow(m&~river)
    def f():
        o=s.new()
        if kind=='cypress':
            X=s.xx+.5-px_;Y=py_-s.yy-.5; wd=np.where(Y>5,r*np.clip((h-Y)/(h-8),0,1)**.55,r*(Y/6+.2))
            jag=(hsh(0,Y.astype(int)//2,seed)-.5)*1.4
            m=(np.abs(X-jag)<wd)&(Y>3)&(Y<h); o.a[m]=IX['G1']
            o.a[m&(X-jag<-wd*.15)]=IX['G2']; k=hsh(s.xx,s.yy//3,seed)
            o.a[m&(X-jag<-wd*.3)&(k>.72)]=IX['G3']; o.a[m&(X>wd*.35)]=IX['G0']; o.a[m&(k<.12)]=IX['G0']
            o.rect(px_-1,py_-4,2,5,'E0')
        else:
            o.rect(px_-1,py_-h+4,3,h-3,'E1'); o.rect(px_+1,py_-h+4,1,h-3,'E0')
            rg=np.random.RandomState(seed); bl=[(0,-h-r*.35,r*.75)]+[(np.cos(t)*r*.55,-h+np.sin(t)*r*.28,r*.55) for t in np.linspace(0,6.28,7)[:-1]]
            zb=np.full(s.a.shape,-9.)
            for (bx,by,br) in bl:
                X=(s.xx+.5-px_-bx)/br;Y=(s.yy+.5-py_-by)/br;q=X*X+Y*Y;m=q<1;z=np.sqrt(np.clip(1-q,0,1))*br-by*.2
                lum=(-X*.55-Y*.75+np.sqrt(np.clip(1-q,0,1))*.35)+(hsh(s.xx//2,s.yy//2,seed)-.5)*.5
                m&=z>zb; zb[m]=z[m]
                c=np.where(lum>.72,IX['G4'],np.where(lum>.3,IX['G3'],np.where(lum>-.25,IX['G2'],IX['G1'])))
                o.a[m]=c[m]
        o.outline('G0'); s.over(o)
    add(x+y,f)
MAN=["..hh..",".hhhh.",".hsss.","..ss..",".cccc.","cCccCc","scCcCs",".cccc.",".bbbb.",".cCcc.",".cccc.",".s..s.",".e..e."]
WOM=["..hh..",".hhhh.",".hsssh","..ss.h",".cccc.","cCcCcc","scccCs",".bbbb.",".cCcc.",".cCcC.","ccCccC","cCccCc",".e..e."]
def person(x,y,col='R',dark='T0',rows=MAN,belt='Y0',carry=None,flip=False,hair='E0'):
    a,b=s.P(x,y); m=((s.xx-a-2)/5.)**2+((s.yy-b)/2.)**2<1; s.shadow(m)
    def f():
        o=s.new(); o.sprite(a-3,b-13,rows,dict(h=hair,s='T4',c=col,C=dark,b=belt,e='E0'),flip)
        if carry=='amph': o.sprite(a+3,b-12,[".T.","TTT","TTT","TTT",".T."],dict(T='T2'))
        if carry=='basket': o.sprite(a-3,b-17,[".YyY.y","EEEEEE",".eeee."],dict(Y='Y1',y='Y0',E='E2',e='E1'))
        finish(o)
    add(x+y+.02,f)
def temple(x,y,w,d):
    ph=9; ch=27; gshadow(x,y,w,d,46,.022)
    def st(lit): 
        def f(u,v):
            V=np.floor(v*ph);return np.where(V%3==2,IX['S4' if lit else 'S2'],IX['S3' if lit else 'S1'])
        return f
    def f():
        o=s.new()
        # stair (front is +gy) and podium
        for i in range(4,0,-1):
            z=ph-2*i; e=.17*i; box(o,x+.25,y+d,0,w-.5,e,max(z,1),'S3','S2','S4')
        box(o,x,y,0,w,d,ph,st(1),st(0),'S3')
        # cella
        cx,cy,cw,cd=x+.38,y+.35,w-.76,d-1.15
        box(o,cx,cy,ph,cw,cd,ch,plaster(cw*24,ch,True,(int(cw*12)-5,10,20),base=False,st=('P2','P1','P0')),plaster(cd*24,ch,False,base=False,st=('P2','P1','P0')),'P1')
        def col(a,b):
            X,Y=o.P(a,b,ph); X=int(round(X));Y=int(round(Y))
            o.rect(X-2,Y-ch,5,ch,'S4'); o.rect(X+1,Y-ch,2,ch,'S2'); o.rect(X-1,Y-ch+3,1,ch-5,'S3')
            o.rect(X-3,Y-1,7,2,'S3'); o.rect(X-3,Y-ch,7,2,'S4'); o.rect(X+2,Y-ch,2,2,'S2'); o.rect(X-2,Y-ch+2,5,1,'S1')
        n=5; m=int(round(d/.62))
        for j in range(m-1,0,-1): col(x+w-.17,y+d-.17-j*(d-.34)/m)
        for i in range(n): col(x+.17+i*(w-.34)/(n-1),y+d-.17)
        # entablature
        z=ph+ch
        def ent(L,lit):
            return lambda u,v:np.where(np.floor(v*6)>=4,IX['S4' if lit else 'S3'],np.where((np.floor(u*L)%6<2)&(np.floor(v*6)>=1),IX['T2' if lit else 'T1'],IX['S3' if lit else 'S2']))
        box(o,x-.03,y-.03,z,w+.06,d+.06,6,ent(w*24,1),ent(d*24,0),'S2')
        # roof ridge along gy, pediment on +gy
        rise=17; gable(o,x,y,z+6,w,d,rise,'y',ov=.08,seed=7,endL='S4')
        o.face((x+.28,y+d,z+7.5),(w-.56,0,0),(0,0,rise-5),lambda u,v:np.where(hsh(np.floor(u*22),np.floor(v*7),4)>.5,IX['R'],IX['T1']),tri=lambda u,v:v<=1-abs(2*u-1))
        # sun disc in pediment
        a,b=o.P(x+w/2,y+d,z+11); 
        for dx,dy in [(-1,0),(0,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(1,-1),(-1,1)]: o.px(a+dx,b+dy,'Y1')
        for (qx,qz) in [(x-.02,z+7),(x+w/2,z+6+rise),(x+w,z+7)]:
            a,b=o.P(qx,y+d+.06,qz); o.rect(a-1,b-5,3,4,'Y1'); o.rect(a+1,b-5,1,4,'Y0')
        finish(o)
    add(x+w/2+y+d/2+.3,f)
def market(x,y,w,d,cloth='R',goods=0):
    gshadow(x,y,w,d,15)
    def f():
        o=s.new()
        for a,b in [(x+.06,y+.06),(x+w-.06,y+.06),(x+.06,y+d-.06),(x+w-.06,y+d-.06)]:
            X,Y=o.P(a,b); o.rect(X-1,Y-19,2,19,'E1')
        box(o,x+.12,y+d*.55,0,w-.24,d*.35,7,lambda u,v:np.where(np.floor(u*w*24)%4==0,IX['E0'],IX['E2']),'E1','E2')
        rg=np.random.RandomState(goods)
        for i in range(int(w*24/4)-1):
            a,b=o.P(x+.2+i*4/24.,y+d*.78,7); c=[('T3','T2'),('G3','G2'),('Y1','Y0'),('T2','T1')][rg.randint(4)]; o.rect(a-1,b-3,3,3,c[0]); o.rect(a+1,b-2,1,2,c[1])
        L=w*24
        o.face((x,y,18),(w,0,0),(0,d/2+.02,6),lambda u,v:np.where(np.floor(u*L/4)%2==0,IX['T1'],IX['S2']))
        o.face((x,y+d+.12,16),(w,0,0),(0,-d/2-.12,8),lambda u,v:np.where(np.floor(u*L/4)%2==0,IX[cloth],IX['S4']))
        finish(o)
    add(x+w/2+y+d/2,f)
def wheat(x,y,w,d,vine=False):
    m=(gx>=x)&(gx<x+w)&(gy>=y)&(gy<y+d); s.a[m]=IX['E1']; s.a[m&(np.floor(gy*8)%2==0)]=IX['E2']
    rows=int(d/.25)
    for i in range(rows):
        yy=y+.12+i*.25
        def f(yy=yy,i=i):
            o=s.new(); L=(w-.2)*24
            o.face((x+.1,yy,0),(w-.2,0,0),(0,0,8),lambda u,v:np.where(v*8>=4+3*hsh(np.floor(u*L),i,2),np.where(v*8<7+hsh(np.floor(u*L),i,3)*1.0,np.where(hsh(np.floor(u*L),i,6)>.3,IX['Y1'],IX['Y0']),-1),np.where(np.floor(u*L)%2==0,IX['Y0'],IX['E2'])))
            s.over(o)
        add(x+w/2+yy,f)
def amph(x,y,n=3):
    def f():
        for i in range(n):
            o=s.new(); a,b=s.P(x+i*.17,y); o.sprite(a-2,b-7,[".cc.","c..c",".TT.","TTTt","TTTt",".Tt.",".tt."],dict(c='T1',T='T3',t='T2')); finish(o)
    add(x+y,f)
def bridge():
    y0,y1=6.0,7.0; xa,xb=RV0-.35,RV1+.4; L=(xb-xa)*24
    m=(gx>xa)&(gx<xb)&(gy>y0-.55)&(gy<y0+.1); s.shadow(m&river)
    def f():
        o=s.new(); hh=9
        arch=lambda u,v:(lambda U,V:np.where((((U-L*.3)/10.5)**2+((V+3)/10.)**2<1)|(((U-L*.7)/10.5)**2+((V+3)/10.)**2<1),-1,
             np.where(((U-L*.3)/12.5)**2+((V+3)/12.)**2<1,IX['S4'],np.where(((U-L*.7)/12.5)**2+((V+3)/12.)**2<1,IX['S4'],np.where((np.floor(V)%4==0)|((np.floor(U)+3*(np.floor(V)//4))%8==0),IX['S1'],IX['S3'])))))(u*L,v*(hh+3)-3)
        # deck
        o.face((xa,y0,hh),(xb-xa,0,0),(0,y1-y0,0),lambda u,v:np.where((np.floor(u*L)%8==0),IX['S1'],np.where(hsh(np.floor(u*L)//8,np.floor(v*3),3)>.5,IX['S2'],IX['S3'])))
        o.face((xa,y0+.08,hh),(xb-xa,0,0),(0,0,4),'S1'); 
        o.face((xa,y1,-3),(xb-xa,0,0),(0,0,hh+3),arch)
        o.face((xa,y1,hh),(xb-xa,0,0),(0,0,4),lambda u,v:np.where(np.floor(u*L)%8==0,IX['S1'],np.where(v>.7,IX['S4'],IX['S3'])))
        o.face((xb,y1,-1),(0,-(y1-y0),0),(0,0,hh+1),'S2')
        o.outline(); s.over(o)
    add(xa+(xb-xa)/2+6.3,f)
def boat(x,y):
    a,b=s.P(x,y); a=int(a);b=int(b)
    m=((s.xx-a-6)/30.)**2+((s.yy-b-3)/6.)**2<1; m2=m&river; s.a[m2]=IX['W0']
    def f():
        o=s.new()
        for i in range(-25,27):
            top=-5-int(max(0,(abs(i)-10))**1.55/9); bot=5-int((abs(i)/26.)**2.6*9)
            for j in range(top,bot+1):
                c='E3' if j==top else 'E2' if j<top+4 else 'R' if j==top+4 and abs(i)<21 else 'E1' if j<bot-1 else 'E0'
                if i>19 and c in('E2','E3'): c='E1'
                o.px(a+i,b+j,c)
        for i in range(-13,14): o.px(a+i,b-5,'K'); o.px(a+i,b-4,'E0')
        for i,c in [(-10,'T3'),(-6,'T3'),(8,'Y1'),(12,'T3')]: o.rect(a+i-1,b-8,3,4,c); o.rect(a+i+1,b-7,1,3,'T1')
        o.rect(a,b-50,2,46,'E1')
        for j in range(27):
            w=15+int(round(3*np.sin(j/26*3.1)))
            for i in range(-w,w+1):
                k=(i+18)//5%2==0
                sh=i>w-5
                o.px(a+i+2,b-44+j,('T0' if sh else 'R') if k else ('S2' if sh else 'S4'))
        for i in range(-17,20): o.px(a+i+1,b-45,'E1'); o.px(a+i+1,b-46,'E2')
        for i in range(5): o.px(a+2+i,b-50,'R'); 
        for i in range(4): o.px(a+2+i,b-49,'R')
        finish(o)
        for i in range(-22,22):
            y0=b+7-int((abs(i)/26.)**2.6*9)
            if river[y0,a+i] and hsh(i//2,3,1)>.3: s.px(a+i,y0,'W3')
    add(x+y,f)
