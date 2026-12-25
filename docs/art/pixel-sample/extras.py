"""python3 extras.py -> extras/*.png + extras/extras.json: building sites, rubble, merchant ship, goods, fire, damage, festivals"""
import json, os
from buildings import *
META={}; DEST='extras'
def grab(fn):
    s.a[:]=-1; c.objs.clear(); fn()
    for _,f in sorted(c.objs,key=lambda q:q[0]): f()
    return s.a
def write(name,a,**meta):
    m=a>=0; im=np.zeros(a.shape+(4,),np.uint8); im[m,:3]=RGB[a[m]]; im[m,3]=255
    Image.fromarray(im).save(f'{DEST}/{name}.png'); META[name]=dict(size=[a.shape[1],a.shape[0]],**meta)
def crop(a): ys,xs=np.where(a>=0); return a[ys.min():ys.max()+1,xs.min():xs.max()+1].copy(),xs.min(),ys.min()
def save(name,w,d,fn):
    b,x0,y0=crop(grab(fn)); ax,ay=s.P(X0+w,Y0+d); write(name,b,tiles=[w,d],anchor=[int(ax-x0),int(ay-y0)])
def frames(name,n,w,h,fn):
    """n frames side by side, same size; the anchor is the middle of the bottom edge"""
    sheet=np.full((h,w*n),-1)
    for i in range(n):
        o=s.new(); a,b=100,150; fn(o,a,b,i); sheet[:,i*w:(i+1)*w]=o.a[b-h:b,a-w//2:a-w//2+w]
    write(name,sheet,frames=n,frame=[w,h],anchor=[w//2,h])
# ------------------------------------------------ choosing a spot, building sites, rubble
def mark(ok):
    def f():
        # The free mark wears a pale rim so it stands out on summer grass; the X runs along the tile's own axes.
        U,V=gx-X0,gy-Y0; m=(U>=0)&(U<1)&(V>=0)&(V<1); u=np.minimum(np.minimum(U,1-U),np.minimum(V,1-V)); A,Bc=('S4','G1') if ok else ('T3','R')
        s.a[m&(u<(.09 if ok else .07))]=IX[A]; s.a[m&(u>=(.09 if ok else .07))&(u<(.16 if ok else .12))]=IX[Bc]
        if ok: s.a[m&(u>=.16)&((s.xx+s.yy)%2==0)]=IX['G4']
        if not ok: s.a[m&(u>=.12)&((np.abs(U-.5)<.07)|(np.abs(V-.5)<.07))]=IX['R']
    return f
def stake(o,x,y,h=9): a,b=o.P(x,y); o.rect(a-1,b-h,2,h,'E2'); o.rect(a,b-h,1,h,'E1')
def rope(o,x1,y1,x2,y2,z=7): o.face((x1,y1,z),(x2-x1,y2-y1,0),(0,0,1),'P3')
def site1(n):
    x,y=X0+M,Y0+M
    @part(0)
    def f(o):
        box(o,x,y,0,.88,.88,1,'E1','E0',lambda u,v:np.where(hsh(np.floor(u*21),np.floor(v*21),3)>.8,IX['E1'],IX['E2']))
        h=3 if n==1 else 11
        for a,b,w,d in ((0,0,.88,.1),(0,0,.1,.88),(.78,0,.1,.88),(0,.78,.88,.1)): box(o,x+a,y+b,1,w,d,h,'S3','S1','S4')
        if n==2:
            for a,b in ((.05,.83),(.83,.83),(.83,.05)): q,r=o.P(x+a,y+b,12); o.rect(q-1,r-13,2,13,'E2'); o.rect(q,r-13,1,13,'E0')
            o.face((x+.05,y+.83,22),(.78,0,0),(0,0,2),'E2'); o.face((x+.83,y+.83,22),(0,-.78,0),(0,0,2),'E1')
    add(5,lambda:crate(x+.42,y+.5,1,4,.22) if n==1 else crate(x+.2,y+.98-.1,0,4,.2))
def site4(n):
    fieldbase(4,4,'E2','E1' if n==2 else 'E2',5)
    def clods():
        for i in range(60 if n==1 else 24):
            u,v=.3+3.4*hsh(i,1,5),.3+3.4*hsh(i,2,5); a,b=s.P(X0+u,Y0+v); q=['G2','G3','E1','S2'][i%4] if n==1 else 'E3'; s.px(a,b,q); s.px(a+1,b,q)
            if n==1: s.px(a,b-1,'G3' if i%4<2 else q)
    add(-9,clods)
    @part(-8 if n==1 else 50)
    def f(o):
        P=[(.1,.1),(2,.1),(3.9,.1),(3.9,2),(3.9,3.9),(2,3.9),(.1,3.9),(.1,2)]
        for (a,b),(e,g) in zip(P,P[1:]+P[:1]):
            if n==1 or (b>=3.9 and g>=3.9) or (a>=3.9 and e>=3.9): rope(o,X0+a,Y0+b,X0+e,Y0+g)
        for a,b in P:
            if n==1 or a>=3.9 or b>=3.9: stake(o,X0+a,Y0+b,11)
    if n==2:
        def frame_(o):
            x,y=X0+.25,Y0+.2; w,d,h=1.1,.9,12
            for a,b in ((0,0),(w,0),(0,d),(w,d)): q,r=o.P(x+a,y+b); o.rect(q-1,r-h,2,h,'E2'); o.rect(q,r-h,1,h,'E0')
            for a,b,e,g in ((0,d,w,0),(w,d,0,-d),(0,0,w,0),(0,0,0,d)): o.face((x+a,y+b,h-1),(e,g,0),(0,0,2),'E2' if e else 'E1')
            q0=o.P(x,y+d/2,h+9); q1=o.P(x+w,y+d/2,h+9)
            for t in np.linspace(0,1,60): o.rect(q0[0]+(q1[0]-q0[0])*t,q0[1]+(q1[1]-q0[1])*t,1,2,'E2')
            for a in (0,w):
                for e in (0,d):
                    p,q=o.P(x+a,y+e,h),o.P(x+a,y+d/2,h+9)
                    for t in np.linspace(0,1,24): o.rect(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,1,2,'E1')
        part(3)(frame_)
    add(9,lambda:(crate(X0+2.2,Y0+.6),crate(X0+2.5,Y0+.62),sack(X0+2.3,Y0+.95),sack(X0+2.55,Y0+1.0)))
def rubble(w,d,seed,n):
    def f():
        def dust():
            q=(((gx-X0-w/2)/(w*.47))**2+((gy-Y0-d/2)/(d*.47))**2)+(hsh(s.xx//2,s.yy//2,seed)-.5)*.55<1
            s.a[q]=np.where(hsh(s.xx//2,s.yy,seed+1)>.7,IX['E3'],np.where(hsh(s.xx//3,s.yy//2,seed+2)>.5,IX['E2'],IX['E1']))[q]
        add(-99,dust)
        for i in range(n):
            u,v=w*(.16+.68*hsh(i,1,seed)),d*(.16+.68*hsh(i,2,seed)); k=i%5; z=int(5*max(0,1-abs(u/w-.5)*2.4-abs(v/d-.5)*2.4))
            def g(u=u,v=v,k=k,z=z,i=i):
                a,b=s.P(X0+u,Y0+v,z); o=s.new()
                if k in(0,1): o.sprite(a-4,b-6,["..aaa..",".aaabb.","aaabbcc","abbbccc",".bbccc.","..cc..."],dict(a='S4',b='S3',c='S1') if k else dict(a='P3',b='P2',c='P0'))
                elif k==2: o.sprite(a-3,b-4,["aaab..",".aabbb","..bbcc","...cc."],dict(a='T3',b='T2',c='T1'))
                elif k==3: o.sprite(a-6,b-7,["aa.........","aabb.......",".cabbb.....","...cabbb...",".....cabbb.",".......cab.","........cc."] if i%2 else [".........aa",".......bbaa",".....bbbac.","...bbbac...",".bbbac.....",".bac.......",".cc........"],dict(a='E3',b='E2',c='E0'))
                else: o.sprite(a-2,b-4,[".aa.","aabb","abbb",".bb."],dict(a='S3',b='S1'))
                finish(o)
            add(u+v,g)
    return f
# ------------------------------------------------ merchant ship: 3x1 tiles, sails along +x ("in") or back along -x ("out")
def merchant(way,laden):
    cy=Y0+.5; L=3.0; hw=.43
    def shape(u):
        t=u/L*2-1; return hw*(1-abs(t)**3.2)**.5 if abs(t)<1 else 0,t
    def H(u,v):
        w,t=shape(u); q=abs(v-.5)
        if q>=w or w<=0: return None
        rim=12+int(9*abs(t)**2.6)
        return rim if q>w-.075 or abs(t)>.93 else 7
    def top(u,v,h):
        if h==7: return 'E1' if int(v*44)%5==0 else ('E2' if hsh(int(u*14),int(v*44)//5,3)>.4 else 'E3')
        return 'E3'
    def side(u,v,z,h):
        if h==7: return 'E0'
        lit=v>.5 and shape(u+.02)[0]<=shape(u)[0]+.02 or v>.5
        if z<2: return 'E0'
        if z in(h-4,h-3): return ('Y1' if lit else 'Y0')
        if z>=h-1: return 'E3' if lit else 'E2'
        return ('W1' if lit else 'W0') if z>=h-7 else ('E2' if lit else 'E1')
    @part(0)
    def hull(o): hts(o,X0,Y0,L,1,H,top,side)
    f=(lambda q:q) if way=='in' else (lambda q:L-q)
    def cabin(o): x=X0+f(.55)-.24; box(o,x,cy-.24,7,.48,.48,11,plaster(12,11,True,base=False),plaster(12,11,False,None,[(4,4,4,4)],base=False),'P1'); hip(o,x,cy-.24,18,.48,.48,5,ov=.05,seed=3)
    part(1+f(.55))(cabin)
    if laden:
        for k,(a,b,z) in enumerate([(1.0,-.14,0),(1.0,.14,0),(1.24,-.14,0),(1.24,.14,0),(1.12,0,6),(2.0,-.14,0),(2.0,.14,0),(2.22,-.13,0),(2.22,.13,0),(2.12,0,6)]):
            add(1+f(a)+b*.5+z*.02,lambda a=a,b=b,z=z,k=k:(crate(X0+f(a),cy+b,7+z,5,.23) if k<5 else jar(X0+f(a),cy+b,7+z)))
    @part(1+1.62)
    def rig(o):
        a,b=o.P(X0+1.62,cy,7); a=int(a);b=int(b); o.rect(a-1,b-58,3,58,'E2'); o.rect(a+1,b-58,1,58,'E0')
        sg=1 if way=='in' else -1; W,Z=1.42,34; pts=[]
        for i in range(int(W*96)):
            for z in np.arange(0,Z,.5):
                v=(i+.5)/(W*96)-.5; k=(z+.5)/Z; bulge=.34*np.sin(np.pi*min(1,(1-k)*1.05))*(1-(2*v)**2*.35)*sg; pts.append((X0+1.62+.06*sg+bulge,cy+v*W,16+z,i,z,v))
        for X,Y,zz,i,z,v in sorted(pts,key=lambda q:q[0]*sg if sg>0 else -q[0]):
            q,r=o.P(X,Y,zz); st=int((v+.5)*7)%2; sh=(v<-.28) if sg>0 else (v>.3)
            o.px(q,r,('Y0' if sh else 'Y1') if st else ('S3' if sh else 'S4')); 
            if z>Z-4: o.px(q,r,'W0' if sh else 'W1')
        p,q=o.P(X0+1.62,cy-W/2-.05,51),o.P(X0+1.62,cy+W/2+.05,51)
        for t in np.linspace(0,1,90): o.rect(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,1,2,'E1')
        o.rect(a+1,b-61,6,4,'R'); o.rect(a+1,b-58,4,1,'T0')
    @part(9)
    def oar(o):
        for sd in (1,): 
            p,q=o.P(X0+f(.2),cy+.34*sd,14),o.P(X0+f(-.12),cy+.5*sd,-1)
            for t in np.linspace(0,1,40): o.rect(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,2,1,'E2')
            o.rect(q[0]-1,q[1]-3,3,4,'E1')
def b_merchant(way,laden): return lambda:merchant(way,laden)
# ------------------------------------------------ goods for the dock, single items for carts
SPOT=[(.3,.3),(.62,.3),(.3,.62),(.62,.62),(.86,.46),(.46,.86)]
def pile(kind,n):
    def one(x,y,z,i): dict(wine=lambda:jar(x,y,z,*(('V','K') if i%2 else ('T1','T0'))),marble=lambda:marble(x,y,z,.3,6),crates=lambda:crate(x,y,z,6,.3),jars=lambda:jar(x,y,z,*(('T3','T2') if i%2 else ('T4','T3'))),sacks=lambda:sack(x,y,z,('Y1','Y0','E1') if i%2 else ('E3','E2','E1')))[kind]()
    def f():
        @part(-9)
        def pal(o): box(o,X0+.1,Y0+.1,0,.8,.8,2,'E1','E0',lambda u,v:np.where(np.floor(v*20)%4==0,IX['E0'],IX['E2']))
        dx=.0; low={1:[3],2:[0,1,2,3],3:[0,1,2,3]}[n]
        for i in low: a,b=SPOT[i]; add(a+b,lambda a=a,b=b,i=i:one(X0+a+.04,Y0+b+.04,2,i))
        if n==1: add(.5,lambda:one(X0+.34,Y0+.66,2,1))
        if n==3:
            for i,(a,b) in enumerate([(.36,.36),(.66,.36),(.36,.66),(.66,.66)] if kind not in('crates','marble') else [(.36,.5),(.62,.62),(.62,.32)]): add(2+a+b,lambda a=a,b=b,i=i:one(X0+a,Y0+b,8 if kind!='sacks' else 6,i+1))
            add(5,lambda:one(X0+.5,Y0+.5,14 if kind!='sacks' else 10,2))
    return f
# ------------------------------------------------ fire and smoke, 4 frames; draw on top of a roof
FL=["....#.....","...##.....","...###....",".#.####...",".#.####.#.",".########.","##########","##########",".########.","..######.."]
def flame(big):
    R=(8,20) if not big else (13,34)
    def f(o,a,b,i):
        w,h=R; X=(s.xx+.5-a)/w; Y=(b-s.yy)/h
        lean=np.sin(Y*5+i*1.57)*.22*Y; tong=.12*np.sin(X*7+i*2.1)+.10*np.sin(X*13-i*1.57)
        lim=lambda k:(np.abs(X-lean)<k*(1-np.clip((Y)/(k*(.86+tong)),0,1)**1.5)**.7*(.72+.5*np.clip(1-abs(Y-.22)*2.2,0,1)))&(Y>0)&(Y<k*(.86+tong))
        for k,cl in ((1,'T2'),(.8,'T3'),(.58,'Y1'),(.32,'S4')): o.a[lim(k)]=IX[cl]
        if big:
            for j in range(3): q=(j*.37+i*.25)%1; o.px(a+(-9,2,8)[j]+np.sin(q*6+j)*2,b-h*(.55+.45*q),'T3')
        o.outline('T0'); o.a[b:,:]=-1
    return f
def smoke(o,a,b,i):
    P=[]
    for j in range(6):
        q=((j+i*6/4/6*1.0)/6)%1; P.append((q,2.5+6.5*q,a+np.sin(q*5+1)*3+q*6-2,b-3-q*37))
    for q,r,x,y in sorted(P,reverse=True):
        n=(hsh((s.xx-int(x))//2,(s.yy-int(y))//2,int(q*9))-.5)*.35; m=((s.xx+.5-x)/r)**2+((s.yy+.5-y)/(r*.8))**2+n<1
        if q>.72: m&=(s.xx+s.yy)%2==0
        l=-(s.xx-x)/r*.5-(s.yy-y)/r*.8+n; o.a[m]=np.where(l>.2,IX['S2'],np.where(l>-.45,IX['S1'],IX['S0']))[m]
# ------------------------------------------------ damaged versions, same size and anchor as the whole building
def damage(name,seed):
    im=np.array(Image.open(f'buildings/{name}.png').convert('RGBA')); a=np.full(im.shape[:2],-1); 
    for i,q in enumerate(RGB): a[(im[...,:3]==q).all(-1)&(im[...,3]>0)]=i
    h,w=a.shape; yy,xx=np.mgrid[0:h,0:w]; full=a>=0; p=np.pad(full,1); inner=full&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
    big=w>70; holes=[(.33,.30,.15),(.62,.38,.17),(.47,.62,.09)] if big else [(.38,.30,.2),(.68,.46,.17)]
    soot=np.zeros_like(full); hole=np.zeros_like(full)
    for j,(u,v,r) in enumerate(holes):
        R=r*w; cx=u*w+(hsh(seed,j,1)-.5)*w*.12; cy_=v*h+(hsh(seed,j,2)-.5)*h*.1
        q=((xx-cx)/R)**2+((yy-cy_-(xx-cx)*.35)/(R*.62))**2+(hsh(xx//2,yy//2,seed+j)-.5)*.5
        hole|=q<.8; soot|=(q<3.1-(yy>cy_)*.4)
    b=a.copy(); m=soot&inner; b[m]=DK[a[m]]; m2=m&(hsh(xx//2,yy//2,seed+9)>.55); b[m2]=DK[b[m2]]
    hole&=inner; b[hole]=IX['K']; beam=hole&(((xx+2*yy)%14<2)|((xx-2*yy)%18<2)); b[beam]=IX['E0']; edge=hole&~np.pad(hole,1)[:-2,1:-1]; b[edge]=IX['T0']
    return b
# ------------------------------------------------ festivals, one 1x1 stand each
def fire_bowl(o,a,b,k=0): o.sprite(a-4,b-9,["...Y....","..YYr...",".rYYY.r.",".rYSYrr.","rrYSYYr.",".rYYYr.."],dict(Y='Y1',S='S4',r='T3')); o.rect(a-5,b-3,9,2,'Y0'); o.rect(a-4,b-1,7,1,'E1')
def altar(o,x,y,top='S4'): box(o,x-.3,y-.3,0,.6,.6,3,'S3','S1','S4'); box(o,x-.22,y-.22,3,.44,.44,10,'S3','S1',None); box(o,x-.27,y-.27,13,.54,.54,2,'S4','S2',top)
def f_ludi():
    @part(1)
    def f(o):
        for x,y,cl,dk in ((.22,.7,'R','T0'),(.5,.42,'V','K'),(.78,.2,'R','T0')):
            a,b=o.P(X0+x,Y0+y); a=int(a);b=int(b); o.rect(a-1,b-38,2,38,'E2'); o.rect(a,b-38,1,38,'E0'); o.rect(a-1,b-40,2,2,'Y1'); o.rect(a-6,b-36,12,1,'Y0')
            o.rect(a-5,b-35,10,17,cl); o.rect(a+3,b-35,2,17,dk); o.rect(a-5,b-20,10,1,'Y1')
            for i in range(0,10,2): o.px(a-5+i,b-18,cl); o.px(a-4+i,b-18,cl); o.px(a-5+i,b-17,'Y1')
            o.sprite(a-3,b-31,[".Y..Y.","Y....Y","Y....Y",".Y..Y.","..YY.."],dict(Y='Y1'))
def f_saturnalia():
    @part(1)
    def tree_(o):
        a,b=o.P(X0+.42,Y0+.42); a=int(a);b=int(b); o.rect(a-1,b-6,3,6,'E1')
        for y in range(34):
            w=int((34-y)*.36*(1 if y%8<5 else .72))+1; w=max(1,w)
            for i in range(-w,w+1): o.px(a+i,b-5-y,'G3' if i<-w*.3 and hsh(i,y,2)>.4 else 'G1' if i>w*.35 or y%8==7 else 'G2')
        for i,(x,y) in enumerate([(-7,8),(0,10),(6,7),(-5,16),(4,17),(-2,23),(3,26),(0,31)]): o.rect(a+x,b-5-y,1,2,'S4'); o.px(a+x,b-7-y,'Y1')
    @part(2)
    def t(o):
        box(o,X0+.36,Y0+.68,0,.56,.24,7,'R','T0','T2'); 
        for i in range(3): a,b=o.P(X0+.46+i*.18,Y0+.8,7); o.rect(a-1,b-5,2,5,'S4'); o.rect(a-1,b-7,2,2,'Y1')
def f_floralia():
    @part(1)
    def f(o):
        a0,b0=o.P(X0+.14,Y0+.5); a1,b1=o.P(X0+.86,Y0+.5); a0,b0,a1,b1=map(int,(a0,b0,a1,b1))
        for a,b in ((a0,b0),(a1,b1)): o.rect(a-1,b-30,3,30,'E2'); o.rect(a+1,b-30,1,30,'E0')
        cols=['R','Y1','S4','V','T4']
        def bloom(x,y,k): 
            for dx,dy in ((-1,0),(1,0),(0,-1),(0,1),(0,0),(1,1),(-1,-1)): o.px(x+dx,y+dy,'G2' if (dx+dy)%2 else 'G3')
            o.rect(x,y,2,2,cols[k%5]); 
        for i in range(13):
            t=i/12; x=a0+(a1-a0)*t; y=b0+(b1-b0)*t-30-13*np.sin(np.pi*t); 
            for dx in range(-2,3):
                for dy in range(-2,3):
                    if abs(dx)+abs(dy)<4: o.px(x+dx,y+dy,'G3' if dx+dy<0 else 'G2' if dx+dy<2 else 'G1')
        for i in range(13): t=i/12; bloom(int(a0+(a1-a0)*t),int(b0+(b1-b0)*t-30-13*np.sin(np.pi*t)),i)
        for a,b in ((a0,b0),(a1,b1)):
            for j in range(4): bloom(a+(j%2)*2-1,b-6-j*7,j+a)
    add(2,lambda:[(lambda a,b,q:(s.px(a,b,q),s.px(a+1,b,q)))(*s.P(X0+.15+.7*hsh(i,1,4),Y0+.6+.3*hsh(i,2,4)),['R','Y1','S4','T4'][i%4]) for i in range(12)])
def f_vestalia():
    @part(1)
    def f(o): altar(o,X0+.46,Y0+.46); a,b=o.P(X0+.46,Y0+.46,15); fire_bowl(o,int(a)+1,int(b)+2)
    @part(2)
    def t(o):
        for x,y in ((.74,.66),(.52,.84),(.86,.44)): a,b=o.P(X0+x,Y0+y); a=int(a);b=int(b); o.sprite(a-4,b-6,["..aaaa..",".abababb","aaabbbbb","EEEEEEEE",".eeeeee."],dict(a='E3',b='Y0',E='E2',e='E1'))
def f_ceres():
    @part(1)
    def f(o): altar(o,X0+.5,Y0+.44); 
    @part(2)
    def g(o):
        for x,y in ((.2,.72),(.82,.2)):
            a,b=o.P(X0+x,Y0+y); a=int(a);b=int(b)
            for i in range(-4,5):
                for z in range(20): 
                    if abs(i)<(2+abs(z-9)*.34): o.px(a+i,b-z,('Y1' if (i+z)%3 else 'E3') if z>11 else 'Y0' if i%2 else 'E2')
            o.rect(a-2,b-10,5,2,'R')
        a,b=o.P(X0+.5,Y0+.44,15); a=int(a);b=int(b); o.sprite(a-7,b-8,["....rr..gg....","..rrRRyyGGpp..",".aaRRyyyGGppp.",".aaayyyTTTpp..","EEEEEEEEEEEEEE",".EEEEEEEEEEEE.","...eeeeeeee..."],dict(r='R',R='T2',g='G3',G='G2',y='Y1',p='V',a='T3',T='T4',E='E3',e='E1'))
        for i in range(9): a2,b2=o.P(X0+.28+.055*i,Y0+.72,12-int(3*np.sin(np.pi*i/8))); o.rect(a2-1,b2,2,2,'Y1' if i%2 else 'G3')
# ------------------------------------------------ services: range tile, fire station; winter: firewood
def mark_range():
    m=(gx>=X0)&(gx<X0+1)&(gy>=Y0)&(gy<Y0+1); u=np.minimum(np.minimum(gx-X0,X0+1-gx),np.minimum(gy-Y0,Y0+1-gy)); s.a[m&(u<.05)]=IX['W3']; s.a[m&(u>=.05)&((s.xx+s.yy)%2==0)&(s.yy%2==0)]=IX['W2']
def b_prefecture():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        w=.62; h=30
        box(o,x,y,0,.88,.88,2,'S2','S0','S2')
        def band(fn,lit):
            def g(u,v): r=fn(u,v).copy(); V=np.floor(v*h); r[(V>=17)&(V<20)]=IX['R' if lit else 'T0']; return r
            return g
        box(o,x,y,2,w,w,h,band(plaster(15,h,True,(5,6,12),[(4,22,3,4),(9,22,3,4)],seed=3),1),band(plaster(15,h,False,None,[(3,22,3,4),(9,22,3,4),(6,8,3,5)],seed=4),0),'P1')
        hip(o,x,y,h+2,w,w,9,seed=5)
        a,b=o.P(x+w/2,y+w/2,h+11); o.rect(a-1,b-7,2,8,'E1'); o.rect(a+1,b-7,6,4,'R'); o.rect(a+5,b-7,2,4,'T0')
    @part(2)
    def lad(o):
        for q in (0,5): 
            for k in range(24): o.rect(o.P(x+.68,y+.62)[0]+q-k//4,o.P(x+.68,y+.62)[1]-k+q//2,1,2,'E3')
        for k in range(3,24,4): p,r=o.P(x+.68,y+.62); o.rect(p-k//4,r-k,6,1,'E1')
    def bucket(px_,py_):
        def g(): a,b=s.P(px_,py_,2); o=s.new(); o.sprite(a-3,b-6,[".SSSS.","SWWWWS","EeeeEd","EeeeEd",".EEEd."],dict(S='S2',W='W2',E='E2',e='E2',d='E1')); finish(o)
        return g
    for k,(p,q) in enumerate([(.2,.8),(.42,.8),(.8,.24),(.8,.46)]): add(3+p+q,bucket(x+p,y+q))
def log(x,y,z):
    a,b=s.P(x,y,z); a=int(a);b=int(b); o=s.new()
    for i in range(13): o.rect(a-6+i,b-5+i//2-3,1,4,'E1' if i%5 else 'E0'); o.px(a-6+i,b-5+i//2-3,'E2')
    o.sprite(a-8,b-9,[".33.","3223","3123",".33."],dict(zip('321',('E3','E2','E1')))) ; finish(o)
def firewood(n):
    def f():
        rows={1:[3],2:[4,3],3:[4,4,3,2]}[n]
        for z,k in enumerate(rows):
            for i in range(k): add(z*10+i,lambda i=i,z=z,k=k:log(X0+.55,Y0+.24+.2*i+(4-k)*.1,z*4))
    return f
def marble(x,y,z=0,w=.34,n=7):
    o=s.new(); box(o,x-w/2,y-w/2,z,w,w,n,lambda u,v:np.where(hsh(np.floor(u*9+v*5),np.floor(v*4),3)>.8,IX['S2'],IX['S3']),lambda u,v:np.where(hsh(np.floor(u*9-v*5),np.floor(v*4),5)>.8,IX['S1'],IX['S2']),'S4'); finish(o)
# ------------------------------------------------ triumphal arch, 3x3
def arch(stage):
    x,y=X0+M,Y0+M; W,Dp=2.5,1.24; ax,ay=x+.19,y+.72; Lw,Ld=int(W*24),int(Dp*24); H=56; top_={1:0,2:22,3:43,4:43}[stage]
    @part(0)
    def base(o):
        box(o,x,y,0,2.88,2.88,2,'S3','S1',(lambda u,v:np.where((np.floor(u*69)%10==0)|(np.floor(v*69)%10==0),IX['S2'],np.where(hsh(np.floor(u*69)//10,np.floor(v*69)//10,3)>.72,IX['S4'],IX['S3']))) if stage>1 else (lambda u,v:np.where(hsh(np.floor(u*34),np.floor(v*34),3)>.8,IX['E1'],IX['E2'])))
        if stage==1:
            for px_ in (0,.86,1.0,1.98): box(o,ax+px_*(W-.52)/1.98,ay,2,.52,Dp,4,'S4','S2','S3')
        else: box(o,ax-.08,ay-.08,2,W+.16,Dp+.16,3,'S4','S1','S3')
    def openings(U,z,L):
        r=np.zeros(U.shape,bool); lo=np.zeros(U.shape); rim=np.zeros(U.shape,bool)
        for cx,hw,sp in ((L/2,9.5,21),(9.5,4.6,14),(L-9.5,4.6,14)):
            q=(np.abs(U-cx)<hw)&((z<sp)|(((U-cx)/hw)**2+((z-sp)/hw)**2<1)); r|=q; lo=np.where(q,cx-hw,lo); h2=hw+2; rim|=(np.abs(U-cx)<h2)&(z>=sp-1)&(((U-cx)/h2)**2+((z-sp)/h2)**2<1)
        return r,lo,rim
    def front(u,v):
        U=np.floor(u*Lw)+.5; z=np.floor(v*top_)+.5; r=np.where(hsh(U//6,z//4,3)>.85,IX['S3'],IX['S4']); r=np.where((z//1%8<1)&(z<40),IX['S3'],r)
        op,lo,rim=openings(U,z,Lw); r=np.where(rim&~op,IX['Y1'],r); wall=(U-lo)<z; r=np.where(op,np.where(wall,np.where(np.floor(z)%6==0,IX['S0'],IX['S1']),IX['S2']),r)
        r=np.where((z>=38)&(z<40),IX['S2'],r); r=np.where((z>=40)&(z<43),np.where(np.floor(U)%4<2,IX['Y1'],IX['R']),r); r=np.where((z>=43)&(z<45),IX['S4'],r); r=np.where((z>=42.5)&(z<43.5),IX['S2'],r)
        pn=(np.abs(U-Lw/2)<21)&(z>=46)&(z<54); r=np.where(pn,IX['S3'],r); r=np.where(pn&((np.floor(z)==51)|(np.floor(z)==48))&(hsh(np.floor(U)//2,np.floor(z),5)>.25)&(np.abs(U-Lw/2)<18),IX['Y0'],r)
        for cx in (18.5,Lw-18.5): d=((U-cx)/2.6)**2+((z-32)/2.6)**2; r=np.where(d<1.6,IX['Y0'],r); r=np.where(d<.7,IX['S2'],r)
        return r
    def rside(u,v):
        U=np.floor(u*Ld)+.5; z=np.floor(v*min(top_,43))+.5; r=np.where(hsh(U//6,z//4,4)>.85,IX['S1'],IX['S2']); r=np.where((np.floor(z)%8<1)&(z<40),IX['S1'],r); hw=4.6; cx=Ld/2
        q=(np.abs(U-cx)<7)&(z>8)&(z<30); r=np.where(q,IX['S1'],r); r=np.where(q&(np.abs(U-cx)<5.5)&(z>9.5)&(z<28.5),IX['S3'],r)
        fg=q&(((U-cx+2)/1.6)**2+((z-17)/5)**2<1)|q&(((U-cx-2)/1.6)**2+((z-15)/5)**2<1)|q&(((U-cx+2)/1.3)**2+((z-24)/1.5)**2<1)|q&(((U-cx-2)/1.3)**2+((z-22)/1.5)**2<1); r=np.where(fg,IX['S1'],r)
        r=np.where((z>=38)&(z<40),IX['S1'],r); r=np.where((z>=40)&(z<43),np.where(np.floor(U)%4<2,IX['Y0'],IX['T0']),r); r=np.where((z>=43)&(z<45),IX['S3'],r); return r
    if stage>1:
        @part(1)
        def body(o):
            top3=lambda u,v:IX['S3']
            box(o,ax,ay,5,W,Dp,min(top_,43),front,rside,top3)
            if stage>2: box(o,ax-.06,ay-.06,48,W+.12,Dp+.12,2,'S4','S2','S3')
            if stage==4:
                La=int((W-.1)*24)
                def attic(u,v):
                    U=np.floor(u*La)+.5; z=np.floor(v*13)+.5; r=np.where(hsh(U//6,z//4,8)>.85,IX['S3'],IX['S4']); q=np.abs(U-La/2)
                    r=np.where((q<21)&(z>2)&(z<11),IX['S2'],r); r=np.where((q<20)&(z>3)&(z<10),IX['P3'],r)
                    return np.where((q<17)&((np.floor(z)==8)|((np.floor(z)==5)&(q<13)))&(hsh(np.floor(U)//2,np.floor(z),5)>.25),IX['Y0'],r)
                box(o,ax+.05,ay+.05,50,W-.1,Dp-.1,13,attic,lambda u,v:np.where(hsh(np.floor(u*27)//6,np.floor(v*13)//4,4)>.8,IX['S1'],IX['S2']),'S3')
                box(o,ax-.01,ay-.01,63,W+.02,Dp+.02,2,'S4','S2',lambda u,v:np.where((u<.04)|(v<.07)|(u>.96)|(v>.93),IX['S4'],IX['S3']))
        @part(2)
        def cols(o):
            n=min(top_,38)
            for q in (.07,.265,.735,.93): 
                a,b=o.P(ax+W*q,ay+Dp+.09,3); a=int(a);b=int(b); o.rect(a-2,b-3,5,4,'S3'); o.rect(a-1,b-n+1,3,n-3,'S4'); o.rect(a+1,b-n+1,1,n-3,'S2'); 
                if n>=38: o.rect(a-2,b-n-1,5,3,'Y1'); o.rect(a+2,b-n-1,1,3,'Y0')
    if stage==4:
        @part(3)
        def quad(o):
            a,b=o.P(ax+W/2,ay+Dp/2+.3,65); a=int(a);b=int(b)
            o.sprite(a-15,b-19,[
             "................yy............",
             "...............yYYy...........",
             "...............yYYy....y......",
             "..............yYYYYy..yy......",
             "..yy...yy....yYYYYYYyyy.......",
             ".yYYy.yYYy...yYYYYYYy.........",
             "yYYYYyYYYYy..y.YYYYy..........",
             "YY.YYYY.YYYy...yYYYy..........",
             "...yYYYyYYYYyyyyYYYYyyyyy.....",
             "...yYYYYYYYYYYYYyYYYYYYYYy....",
             "..yYYYYYYYYYYYYYyYYYYYYYYy....",
             "..yYYYyYYYYYYYYyyYYYYYYYYy....",
             "..yYy.yYYy.yYYy..yyYYYyyy.....",
             "..yY..yYy...yYy..y.yYy.y......",
             ".yY..yYy....yYy..yy.y.yy......",
             ".y...yy.....yy....yyyyy......."],dict(Y='Y1',y='Y0'))
        add(4,lambda:[flag(ax+q*W,ay+Dp-.1,65) for q in (.04,.96)])
    if stage in(2,3):
        @part(4)
        def scaf(o):
            hh=top_+12
            for q in np.linspace(-.02,1.02,5): a,b=o.P(ax+W*q,ay+Dp+.3); o.rect(a-1,b-hh,2,hh,'E2'); o.rect(a,b-hh,1,hh,'E0')
            for z in range(14,hh,14): o.face((ax-.05,ay+Dp+.3,z),(W+.1,0,0),(0,0,2),'E3'); 
            for q in np.linspace(0,1,3): a,b=o.P(ax+W+.14,ay+Dp*q); o.rect(a-1,b-hh,2,hh,'E1'); o.rect(a,b-hh,1,hh,'E0')
            for z in range(14,hh,14): o.face((ax+W+.14,ay+Dp,z),(0,-Dp,0),(0,0,2),'E1')
    if stage<4:
        P={1:[(1.0,2.3,0),(1.42,2.4,0),(1.2,2.34,7),(2.4,.5,0),(2.4,.9,0),(.5,2.2,0)],2:[(.5,2.6,0),(2.62,.4,0),(.9,2.62,0)],3:[(.6,2.62,0)]}[stage]
        for p,q,z in P: add(5+p+q+z*.01,lambda p=p,q=q,z=z:marble(X0+p,Y0+q,2+z))
if __name__=='__main__':
    os.makedirs(DEST,exist_ok=True)
    save('mark-ok',1,1,mark(1)); save('mark-no',1,1,mark(0))
    for n in (1,2): save(f'site-1x1-{n}',1,1,lambda:site1(n)); save(f'site-4x4-{n}',4,4,lambda:site4(n))
    save('rubble-1',1,1,rubble(1,1,3,16)); save('rubble-2',1,1,rubble(1,1,8,16)); save('rubble-2x2',2,2,rubble(2,2,5,48))
    for w in ('in','out'): save(f'merchant-{w}-full',3,1,b_merchant(w,1)); save(f'merchant-{w}-empty',3,1,b_merchant(w,0))
    for k in ('jars','wine','sacks','marble','crates'):
        for n in (1,2,3): save(f'goods-{k}-{n}',1,1,pile(k,n))
    save('mark-range',1,1,mark_range); save('prefecture',1,1,b_prefecture)
    for n in (1,2,3): save(f'goods-firewood-{n}',1,1,firewood(n))
    for n in (1,2,3): save(f'arch-site-{n}',3,3,lambda:arch(n))
    save('arch',3,3,lambda:arch(4))
    frames('fire-small',4,20,24,flame(0)); frames('fire-big',4,32,40,flame(1)); frames('smoke',4,28,48,smoke)
    J=json.load(open('buildings.json'))
    for i,n in enumerate([f'house-{k}' for k in range(8)]+['granary','warehouse-1','warehouse-2','warehouse-3','market','workshop-pottery','school','bathhouse','library']): 
        if n in J: write(n+'-damaged',damage(n,i+1),tiles=J[n]['tiles'],anchor=J[n]['anchor'])
    for n,f in (('ludi',f_ludi),('saturnalia',f_saturnalia),('floralia',f_floralia),('vestalia',f_vestalia),('ceres',f_ceres)): save(f'festival-{n}',1,1,f)
    open(f'{DEST}/extras.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
