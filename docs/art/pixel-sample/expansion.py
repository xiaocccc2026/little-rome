"""python3 expansion.py -> expansion/*.png + expansion/expansion.json: workshops, new district, wild ground, hidden people, paper and album"""
import json, os
import extras
from extras import *
DEST=extras.DEST='expansion'; META=extras.META; META.clear()
BURN=[False]
def yard(o,x,y,a='E3',b='E2',g='E1'): box(o,x,y,0,1.88,1.88,1,'E1','E0',lambda u,v:np.where(hsh(np.floor(u*30),np.floor(v*30),8)>.86,IX[b],IX[a]))
def shed(o,x,y,w,d,h,seed,back='P1'):
    """open shed on posts: back wall, right wall, tiled gable"""
    o.face((x,y+.04,1),(w,0,0),(0,0,h),back); o.face((x+w,y+d,1),(0,-d,0),(0,0,h),plaster(d*24,h,False,None,[(8,9,3,4)],seed=2))
def posts(o,x,y,w,d,h,n=3):
    for i in range(n): a,b=o.P(x+.04+i*(w-.08)/(n-1),y+d,1); o.rect(a-1,b-h,3,h,'E2'); o.rect(a+1,b-h,1,h,'E0')
def amph(x,y,z=0,c0='P2',c1='P0',band='Y1',cap='G2'):
    """tall two-handled jar on a stand, with a painted band that says what is inside"""
    a,b=s.P(x,y,z); o=s.new(); o.sprite(a-4,b-14,["...kk...","..kkkk..",".hTTth..","h.TTt.h.","h.TTt.h.",".hTTth..",".TTTTtt.",".TTTTtt.",".BBBBbb.",".TTTTtt.",".TTTTtt.","..TTtt..","..TTtt..",".eeeeee."],dict(k=cap,h=c1,T=c0,t=c1,B=band,b=band,e='E1')); finish(o)
def basket(x,y,z,A,B,CC):
    a,b=s.P(x,y,z); o=s.new(); o.sprite(a-5,b-9,["...AaA....","..aAbAab..",".AabaAbaA.","aAcaAbaAca","EeEeEeEeEe",".EEeEEeEe.",".eEEeEEee.","..eeeeee.."],dict(A=A,a=A,b=B,c=CC,E='E3',e='E1')); finish(o)
def lump(x,y,z=0,k=0):
    """cut block of wet clay"""
    o=s.new(); w=.3; box(o,x-w/2,y-w/2,z,w,w,6,lambda u,v:np.where((np.floor(v*6)==3)&(hsh(np.floor(u*7),k,3)>.4),IX['T1'],IX['T2']),'T1',lambda u,v:np.where(hsh(np.floor(u*7),np.floor(v*7),k)>.75,IX['T2'],IX['T3'])); finish(o)
# ------------------------------------------------ olive press: stone mill in the yard, beam press under the roof
def b_oil():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        yard(o,x,y); w,d,h=1.88,.86,20; shed(o,x,y,w,d,h,2)
        a,b=o.P(x+.5,y+.55,1); a=int(a);b=int(b) # beam press: two posts, a long beam, a stack of baskets
        o.rect(a-12,b-17,3,17,'E1'); o.rect(a+16,b-6,3,17-6,'E1')
        for i in range(34): o.rect(a-13+i,b-15+i//4,1,3,'E2'); o.px(a-13+i,b-15+i//4,'E3')
        for i in range(4): o.rect(a-3,b-1-i*3,9,2,'E3'); o.rect(a+3,b-1-i*3,3,2,'E1'); o.rect(a-3,b+1-i*3,9,1,'G1')
        posts(o,x,y,w,d,h); gable(o,x,y,h+1,w,d,11,'x',seed=31)
    @part(3)
    def mill(o):
        cx,cy=x+.62,y+1.36; a,b=o.P(cx,cy,1); a=int(a);b=int(b); U=s.xx+.5-a; V=s.yy+.5-b
        rng=lambda z,r:((U/r)**2+((V+z)/(r*.5))**2<1); body=np.zeros(s.a.shape,bool)
        for z in range(0,8): body|=rng(z,17)
        o.a[body]=np.where(U<-5,IX['S3'],np.where(U<7,IX['S2'],IX['S1']))[body]
        o.a[rng(8,17)]=IX['S4']; o.a[rng(8,14)]=IX['G1']; m=rng(8,14)&(hsh(s.xx//2,s.yy,4)>.5); o.a[m]=IX['G2']; m=rng(8,14)&(hsh(s.xx//2,s.yy,5)>.82); o.a[m]=IX['V']
        w1=(((U-6)/7)**2+((V+18)/10)**2<1); w0=(((U-9)/7)**2+((V+17)/10)**2<1); o.a[w0]=IX['S1']; o.a[w1]=IX['S3']; o.a[(((U-6)/5)**2+((V+18)/7.5)**2<1)]=IX['S2']; o.a[(((U-6)/2)**2+((V+18)/2.6)**2<1)]=IX['E0']
        o.rect(a-1,b-31,3,24,'E2'); o.rect(a+1,b-31,1,24,'E0'); 
        for i in range(-18,8): o.rect(a+i,b-19+(-i)//5-0,1,2,'E3')
    for i,(p,q) in enumerate([(1.2,1.1),(1.42,1.1),(1.64,1.1),(1.3,1.4),(1.52,1.4),(1.74,1.4)]): add(3+p+q,lambda p=p,q=q:amph(x+p,y+q,1))
    add(6.4,lambda:(basket(x+1.02,y+1.74,1,'G2','G1','V'),basket(x+1.52,y+1.74,1,'G3','G1','V')))
# ------------------------------------------------ winery: treading vat, buried jars, vine on the roof edge
def b_winery():
    x,y=X0+M,Y0+M
    @part(1)
    def f(o):
        yard(o,x,y); w,d,h=1.88,.8,20; shed(o,x,y,w,d,h,2,'P2')
        for i in range(5): # big storage jars against the back wall
            a,b=o.P(x+.22+i*.36,y+.42,1); a=int(a);b=int(b); o.sprite(a-5,b-13,["..TTTTT...",".TTTTTtt..","TTTTTTttt.","TTTTTTttt.","TTTTTTttt.","TTTTTTttt.",".TTTTTtt..",".TTTTttt..","..TTTtt...","..TTtt...."],dict(T='T2',t='T1')); o.rect(a-3,b-14,5,1,'K')
        posts(o,x,y,w,d,h); gable(o,x,y,h+1,w,d,10,'x',seed=33)
    @part(2.2)
    def vine(o): # vine leaves along the eave
        for i in range(46):
            a,b=o.P(x+.02+i*.041,y+.9,17); k=hsh(i,3,5); n=3+int(k*5)
            for j in range(n):
                o.px(a+(j%2),b+j,'G3' if j<n*.4 else 'G2' if j%2 else 'G1')
            if i%5==2: o.sprite(a-1,b+n-1,["VVv","VVv",".v."],dict(V='V',v='K'))
    @part(3)
    def vat(o):
        X,Y=x+.12,y+1.06; box(o,X,Y,1,1.0,.7,9,stones(True,9),stones(False,9),'S4')
        o.face((X+.07,Y+.07,9),(.86,0,0),(0,.56,0),lambda u,v:np.where(hsh(np.floor(u*22)//2,np.floor(v*14),3)>.6,IX['K'],np.where(hsh(np.floor(u*22),np.floor(v*14),6)>.86,IX['R'],IX['V'])))
        a,b=o.P(X+.5,Y+.7,3); o.rect(a-1,b-2,3,3,'E1'); o.rect(a-1,b+1,3,4,'V') # spout
    def treader(p,q,cl,hr):
        def g(): a,b=s.P(x+p,y+q,9); a=int(a);b=int(b); o=s.new(); o.sprite(a-3,b-13,["..hh..",".hhhh.",".hsss.","..ss..",".cccc.","sccccs","s.cc.s",".cccc.",".cccc.",".s..s.",".s..s."],dict(h=hr,s='T4',c=cl)); finish(o)
        return g
    if not BURN[0]: add(3.1,treader(.42,1.36,'S4','E0')); add(3.2,treader(.82,1.42,'Y1','E1'))
    for i,(p,q) in enumerate([(1.36,1.08),(1.6,1.08),(1.42,1.36),(1.66,1.36)]): add(3+p+q,lambda p=p,q=q,i=i:amph(x+p,y+q,1,'T2','T1','V','P2'))
    add(6.4,lambda:(basket(x+1.26,y+1.7,1,'V','K','G2'),basket(x+1.62,y+1.72,1,'V','K','G2')))
# ------------------------------------------------ clay pit 2x2: a stepped hole in the ground
def b_claypit():
    x,y=X0+M,Y0+M
    m=(gx>=x)&(gx<x+1.88)&(gy>=y)&(gy<y+1.88)
    @part(0)
    def f(o):
        jag=(hsh(np.floor(gx*7),np.floor(gy*7),4)-.5)*.1; mm=(gx+jag>=x+.04)&(gx+jag<x+1.84)&(gy+jag>=y+.04)&(gy+jag<y+1.84); o.a[mm]=np.where(hsh(np.floor(gx*22),np.floor(gy*22),3)>.78,IX['T2'],IX['T3'])[mm]
        for k,(i,z) in enumerate(((.14,5),(.4,10),(.62,13))): # each step: back walls and a floor, clipped to the hole above
            hole=(np.zeros(s.a.shape,bool)); z0=(0,5,10)[k]
            hx=(gx+z0/24.); hy=(gy+z0/24.) # ground coords of a pixel on the plane z=-z0
            hx=((s.xx+.5-s.ox)/24+(s.yy+.5-s.oy-z0)/12)/2; hy=((s.yy+.5-s.oy-z0)/12-(s.xx+.5-s.ox)/24)/2
            hole=(hx>=x+i)&(hx<x+1.88-i)&(hy>=y+i)&(hy<y+1.88-i); t=s.new(); W=1.88-2*i; dz=z-z0
            lay=lambda A,B:(lambda u,v:np.where(np.floor(v*dz)%4==0,IX[B],np.where(hsh(np.floor(u*40)//3,np.floor(v*dz),5)>.8,IX[B],IX[A])))
            t.face((x+i,y+i,-z),(W,0,0),(0,0,dz),lay('T1','T0')); t.face((x+i,y+i,-z),(0,W,0),(0,0,dz),lay('T2','T1'))
            t.face((x+i,y+i,-z),(W,0,0),(0,W,0),(lambda u,v:np.where(hsh(np.floor(u*30),np.floor(v*30),k)>.8,IX['T1'],IX['T2'])) if k<2 else (lambda u,v:np.where((u-.5)**2+(v-.5)**2<.1,np.where((u-.4)**2+(v-.4)**2<.015,IX['W3'],IX['W1']),IX['T1'])))
            q=hole&(t.a>=0); o.a[q]=t.a[q]
        for i in range(30): a,b=o.P(x+.5,y+1.8-i*.028,-i*.42); o.rect(a-4,b,8,1,'E3' if i%4 else 'E1') # plank ramp
    add(4,lambda:(lump(x+1.72,y+.3,0,0),lump(x+1.74,y+.62,0,1),lump(x+1.6,y+.46,5,1)))
    add(5,lambda:basket(x+.3,y+1.74,0,'T3','T2','T1')); 
    @part(6)
    def sp(o):
        a,b=o.P(x+1.34,y+.18); a=int(a);b=int(b)
        for i in range(17): o.rect(a+i//3,b-2-i,2,1,'E2')
        o.sprite(a+3,b-24,[".SS.","SSSs","SSSs",".Ss."],dict(S='S3',s='S1'))
# ------------------------------------------------ olive grove 4x4
def olive(x,yy,seed):
    def f():
        a,b=s.P(x,yy); a=int(a);b=int(b); o=s.new()
        for i in range(12): o.rect(a-2+int(np.sin(i*.6+seed)*1.4),b-i,4-(i>8),1,'E1'); o.px(a+1+int(np.sin(i*.6+seed)*1.4),b-i,'E0')
        for sd in(-1,1):
            for i in range(6): o.rect(a+sd*i,b-10-i,2,1,'E1')
        for dx,dy,r in ((-7,-17,7),(6,-16,7),(0,-22,8),(-2,-15,7)):
            X=(s.xx+.5-a-dx)/r; Y=(s.yy+.5-b-dy)/(r*.72); n=hsh(s.xx//2,s.yy,seed); mm=X*X+Y*Y+(n-.5)*.35<1; l=-X*.55-Y*.8+(n-.5)*.9
            o.a[mm]=np.where(l>.85,IX['S3'],np.where(l>.35,IX['G4'],np.where(l>-.15,IX['G3'],np.where(l>-.6,IX['G2'],IX['G1']))))[mm]
        for i in range(4):
            q,r=a-10+int(20*hsh(i,seed,1)),b-24+int(13*hsh(i,seed,2))
            if o.a[r,q]>=0: o.rect(q,r,2,2,'V' if i%2 else 'K')
        o.outline('G0'); s.over(o)
    add(x+yy-10,f)
def charred(x,yy,seed):
    def f():
        a,b=s.P(x,yy); a=int(a);b=int(b); o=s.new()
        for i in range(17): o.rect(a-2+int(np.sin(i*.6+seed)*1.4),b-i,4-(i>8)-(i>13),1,'E0'); o.px(a+1+int(np.sin(i*.6+seed)*1.4),b-i,'K')
        for sd,y0,n in ((-1,9,8),(1,11,8),(-1,14,5),(1,6,5)):
            for i in range(n): o.rect(a+sd*i,b-y0-int(i*.9),2,1,'E0' if sd<0 else 'K')
        if seed%2: o.rect(a-2,b-5,2,2,'T3'); o.px(a-1,b-6,'Y1')
        o.outline(); s.over(o)
    add(x+yy-10,f)
def b_olives():
    fieldbase(4,4,'E3','E2',3); m=(gx>=X0+.08)&(gx<X0+3.92)&(gy>=Y0+.08)&(gy<Y0+3.92)&(hsh(np.floor(gx*9),np.floor(gy*9),7)>.72); s.a[m]=IX['G2']; m&=hsh(s.xx,s.yy,3)>.5; s.a[m]=IX['G3']
    for tx,ty in ((.7,1.72),(1.62,1.72),(2.55,1.72),(3.48,1.72),(.7,2.6),(1.62,2.6),(2.55,2.6),(3.48,2.6),(.7,3.5),(1.62,3.5),(3.48,3.5),(2.0,.7),(2.75,.7),(3.48,.7)): 
        mm=((gx-X0-tx-.12)**2+(gy-Y0-ty+.05)**2<.1); s.a[mm]=DK[s.a[mm]]
        if BURN[0] and hsh(int(tx*10),int(ty*10),6)<.68:
            ash=((gx-X0-tx+(hsh(s.xx//3,s.yy//2,2)-.5)*.5)**2+(gy-Y0-ty+(hsh(s.xx//3,s.yy//2,3)-.5)*.5)**2<.22); s.a[ash&(gx<X0+3.9)&(gy<Y0+3.9)&(gx>X0+.1)&(gy>Y0+.1)]=IX['S0']; q=ash&(hsh(s.xx,s.yy,8)>.8)&(s.a==IX['S0']); s.a[q]=IX['S1']; charred(X0+tx,Y0+ty,int(tx*7+ty*13))
        else: olive(X0+tx,Y0+ty,int(tx*7+ty*13))
    house(X0+.2,Y0+.15,1.2,1.0,14,10,'x',52); c.objs[-1]=(-.5,c.objs[-1][1])
    @part(X0+2.55+Y0+3.5-10)
    def net(o): # picking cloth, ladder and full baskets
        o.face((X0+2.15,Y0+3.1,0),(.8,0,0),(0,.62,0),lambda u,v:np.where((u<.08)|(u>.92)|(v<.1)|(v>.9),IX['W2'],np.where(hsh(np.floor(u*18),np.floor(v*14),3)>.78,IX['G1'],IX['S4'])))
    add(X0+2.55+Y0+3.5-9.9,lambda:(basket(X0+2.3,Y0+3.6,0,'G2','G1','V'),basket(X0+2.95,Y0+3.42,0,'V','K','G2')))
    rail(X0+.08,Y0+3.93,X0+3.93,Y0+3.93); rail(X0+3.93,Y0+3.93,X0+3.93,Y0+.1); c.objs[-1]=(50,c.objs[-1][1]); c.objs[-2]=(50,c.objs[-2][1])
def burnt(name,w,fn,seed,roof):
    """after a fire: the picture drawn again without its people, then scorched"""
    BURN[0]=True
    try: b,x0,y0=crop(grab(fn))
    finally: BURN[0]=False
    good=META[name]; assert list(b.shape[::-1])==good['size'],(name,b.shape,good)
    if roof:
        write('_tmp',b); b=damage('../expansion/_tmp',seed); os.remove('expansion/_tmp.png'); del META['_tmp']
    elif name=='clay-pit':
        h,wd=b.shape; yy,xx=np.mgrid[0:h,0:wd]; k=hsh(xx//4,yy//3,seed); full=b>=0; p=np.pad(full,1); inn=full&p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]
        m=inn&(((xx-wd*.72)/(wd*.3))**2+((yy-h*.5)/(h*.36))**2+(k-.5)*.7<1); b[m]=DK[b[m]]; m&=((xx-wd*.74)/(wd*.2))**2+((yy-h*.48)/(h*.24))**2+(k-.5)*.9<1; b[m]=DK[b[m]]
    write(name+'-damaged',b,tiles=[w,w],anchor=good['anchor'])
# ------------------------------------------------ goods piles, three sizes each
GOOD=dict(clay=lambda x,y,z,i:lump(x,y,z,i),olives=lambda x,y,z,i:basket(x,y,z,*(('G2','G1','V') if i%2 else ('G3','G1','V'))),grapes=lambda x,y,z,i:basket(x,y,z,'V','K','G3'),oil=lambda x,y,z,i:amph(x,y,z))
def pile3(kind,n):
    def f():
        @part(-9)
        def pal(o): box(o,X0+.1,Y0+.1,0,.8,.8,2,'E1','E0',lambda u,v:np.where(np.floor(v*20)%4==0,IX['E0'],IX['E2']))
        low={1:[3],2:[0,1,2,3],3:[0,1,2,3]}[n]; g=GOOD[kind]; SP=[(.32,.32),(.7,.32),(.32,.7),(.7,.7)]
        for i in low: a,b=SP[i]; add(a+b,lambda a=a,b=b,i=i:g(X0+a,Y0+b,2,i))
        if n==1: add(.5,lambda:g(X0+.34,Y0+.62,2,1))
        if n==3:
            for i,(a,b) in enumerate([(.5,.34),(.34,.6),(.68,.62)]): add(2+a+b,lambda a=a,b=b,i=i:g(X0+a,Y0+b,14 if kind=='oil' else 8,i+1))
    return f
# ------------------------------------------------ wall of the new district: same shapes, warm stone with brick courses
import buildings as BLD
OLD=BLD.stones
def brick(lit,h,flip=False):
    A,B,L,T,D=('P3','P1','S4','T2','T1') if lit else ('P2','P0','P3','T1','T0')
    def f(u,v):
        U=np.floor(u*24);V=np.floor(v*h);r=np.where((V%5==0)|((U+4*(V//5%2))%8==0),IX[B],IX[A]); k=hsh((U+4*(V//5%2))//8,V//5,3); r=np.where((r==IX[A])&(k>.8),IX[L],r)
        q=(V%10==7)|(V%10==8); r=np.where(q&(V<h-2),np.where((U+3*(V%2))%6==0,IX[D],IX[T]),r); return np.where(V>=h-2,IX[L],r)
    return f
def styled(fn,st):
    def f():
        def g(d): # the pieces draw later, so swap the stone pattern around each part
            def q():
                BLD.stones=st
                try: d()
                finally: BLD.stones=OLD
            return q
        BLD.stones=st
        try: fn()
        finally: BLD.stones=OLD
        c.objs[:]=[(z,g(d)) for z,d in c.objs]
    return f
def lowwall(ax,h,st,scaf=0,seed=0,broken=False):
    """wall under way, or an old wall taken down: joins its neighbours without a seam"""
    def run(o,ks):
        for k in ks:
            x,y=(X0+k,Y0+.22) if ax=='x' else (X0+.22,Y0+k); w,d=(1,.56) if ax=='x' else (.56,1)
            n=8 if broken else 1
            for i in range(n):
                H=h if not broken else max(1,int(h*(.35+.95*hsh(i,seed,2)))); a,b,ww,dd=(x+i/n,y,w/n,d) if ax=='x' else (x,y+i/n,w,d/n)
                tex=lambda fn,off,L:(lambda u,v:fn((u*L+off),v*H/h*1.0)); box(o,a,b,0,ww,dd,H,(lambda u,v,i=i:st(1,h)((u+i)/n if ax=='x' else u*.56,v*H/h)),(lambda u,v,i=i:st(0,h)(u*.56 if ax=='x' else (u+n-1-i)/n,v*H/h)),lambda u,v:np.where(hsh(np.floor(u*ww*24)//3,np.floor(v*dd*24)//3,i+seed)>.7,IX['S1'],IX['S2']))
    def f():
        L=s.new(); run(L,(-1,0,1)); L.outline(); m=s.new(); run(m,(0,)); n=s.new(); run(n,(1,)); p=s.new(); run(p,(-1,))
        Mk=(m.a>=0)&~(n.a>=0); e=np.pad(Mk,1); dil=e[:-2,1:-1]|e[2:,1:-1]|e[1:-1,:-2]|e[1:-1,2:]; keep=Mk|(dil&(n.a<0)&(p.a<0)); s.a[keep]=L.a[keep]
    add(1,f)
    if scaf:
        @part(3)
        def sc(o):
            q=.92
            for t in (.18,.82):
                a,b=o.P(*((X0+t,Y0+q) if ax=='x' else (X0+q,Y0+t))); o.rect(a-1,b-scaf,2,scaf,'E2'); o.rect(a,b-scaf,1,scaf,'E0')
            for z in range(9,scaf,10): o.face((X0+.05,Y0+q,z) if ax=='x' else (X0+q,Y0+.95,z),(.9,0,0) if ax=='x' else (0,-.9,0),(0,0,2),'E3' if ax=='x' else 'E1')
def lowtower(h,st,scaf):
    @part(1)
    def f(o): box(o,X0+.06,Y0+.06,0,.88,.88,h,st(1,h),st(0,h),'S2'); box(o,X0+.24,Y0+.24,h,.52,.52,0,'K','K','E1')
    if scaf:
        @part(3)
        def sc(o):
            for p,q in ((.02,1.0),(.5,1.0),(1.0,1.0),(1.0,.5),(1.0,.02)): a,b=o.P(X0+p,Y0+q); o.rect(a-1,b-scaf,2,scaf,'E2'); o.rect(a,b-scaf,1,scaf,'E0')
            for z in range(9,scaf,10): o.face((X0,Y0+1,z),(1,0,0),(0,0,2),'E3'); o.face((X0+1,Y0+1,z),(0,-1,0),(0,0,2),'E1')
def wallsite(ax,n): return lambda:lowwall(ax,(6,14)[n-1],brick,(0,24)[n-1])
def wallold(ax,k): return lambda:lowwall(ax,7,OLD,0,k,True)
def gatesite(ax):
    def f():
        @part(1)
        def g(o):
            h=14
            for t in (0,.74): (box(o,X0+t,Y0+.1,0,.26,.8,h,brick(1,h),brick(0,h),'S2') if ax=='x' else box(o,X0+.1,Y0+t,0,.8,.26,h,brick(1,h),brick(0,h),'S2'))
            o.poly([],'K') if False else None
            # timber centring for the arch
            for i in range(-9,10):
                z=h+int((81-i*i)**.5*1.0); a,b=(o.P(X0+.5+i/24.,Y0+.9) if ax=='x' else o.P(X0+.9,Y0+.5-i/24.)); o.rect(a,b-z,1,3,'E2' if i<4 else 'E1')
            for i in (-6,0,6): a,b=(o.P(X0+.5+i/24.,Y0+.9) if ax=='x' else o.P(X0+.9,Y0+.5-i/24.)); o.rect(a,b-h-int((81-i*i)**.5),1,h+int((81-i*i)**.5),'E1')
    return f
# ------------------------------------------------ wild ground outside the walls: 48x24 tiles, same connection bits as the roads
def wild(name,mask,seed):
    px_,py_=np.meshgrid(np.arange(48),np.arange(24)); dx=(px_+.5-24)/24; dy=(py_+.5-12)/12; u=(dx+dy)/2+.5; v=(dy-dx)/2+.5; m=(u>=0)&(u<1)&(v>=0)&(v<1)
    e=np.ones(u.shape)
    for bit,d in ((1,1-u),(2,u),(4,1-v),(8,v)):
        if not mask&bit: e=np.minimum(e,d)
    rag=hsh(px_//3,py_//2,5)*.16; dirt=e>.1+rag
    h1=hsh(px_//5,py_//2,seed); h2=hsh(px_,py_,seed+3)
    g=np.where(h2>.993,IX['G3'],np.where(h2<.006,IX['G1'],IX['G2'])); d=np.where(h1>.86,IX['E2'],np.where(h1<.12,IX['P2'],IX['E3'])); d=np.where(h2>.985,IX['E1'],d)
    r=np.where(dirt,d,g); lip=dirt&(e<.16+rag); r=np.where(lip,IX['E2'],r)
    a=np.where(m,r,-1)
    def dab(x,y,rows,key):
        for j,row in enumerate(rows):
            for i,ch in enumerate(row):
                if ch in key and 0<=y+j<24 and 0<=x+i<48 and a[y+j,x+i]>=0: a[y+j,x+i]=IX[key[ch]]
    for k in range(7):
        x,y=int(6+34*hsh(k,seed,1)),int(4+15*hsh(k,seed,2)); q=hsh(k,seed,4)
        if q<.45: dab(x,y,["G..G.","gG.Gg",".gGg.","..g.."],dict(G='G3',g='G1'))
        elif q<.7: dab(x,y,["y..y","yy.y",".yy."],dict(y='Y0'))
        elif q<.88: dab(x,y,[".aa.","aabb",".bbk"],dict(a='S3',b='S1',k='E1'))
        else: dab(x,y,["GGG.","gGGG",".ggg"],dict(G='G2',g='G1'))
    write(name,a,tile=[48,24])
def rock(n):
    def f():
        P={1:[(.5,.55,11,9)],2:[(.34,.5,9,8),(.68,.62,7,6),(.6,.36,6,9)],3:[(.5,.5,15,17),(.72,.74,7,6)]}[n]
        for k,(p,q,r,h) in enumerate(P):
            def g(p=p,q=q,r=r,h=h,k=k):
                a,b=s.P(X0+p,Y0+q); o=s.new(); X=(s.xx+.5-a)/r; Y=(s.yy+.5-b)
                top=-h*np.clip(1-np.abs(X+.15)**2.2,0,1)**.6; m=(np.abs(X)<1)&(Y<r*.42*np.clip(1-X*X,0,1)**.5)&(Y>top); l=-X*.8-(Y+h*.5)/h*.7+(hsh(s.xx//4,s.yy//3,n+k)-.5)*.5
                o.a[m]=np.where(l>.6,IX['S4'],np.where(l>.1,IX['S3'],np.where(l>-.45,IX['S2'],IX['S1'])))[m]
                mo=m&(Y>-2)&(hsh(s.xx//3,s.yy,k+4)>.55); o.a[mo]=IX['G1']; finish(o)
            add(p+q,g)
    return f
def bramble(n):
    def f():
        for k in range(5 if n==1 else 7):
            p,q=.2+.6*hsh(k,n,1),.25+.55*hsh(k,n,2); r=6+4*hsh(k,n,3)
            def g(p=p,q=q,r=r,k=k):
                a,b=s.P(X0+p,Y0+q); o=s.new(); X=(s.xx+.5-a)/r; Y=(s.yy+.5-b+r*.6)/(r*.75); h=hsh(s.xx,s.yy//2,n+k); m=X*X+Y*Y+(h-.5)*.5<1; l=-X*.6-Y*.8+(h-.5)
                o.a[m]=np.where(l>.6,IX['G3'],np.where(l>-.2,IX['G2'],IX['G1']))[m]
                for i in range(3): o.rect(a-r*.6+r*1.2*hsh(i,k,6),b-r*.6-r*.7*hsh(i,k,7),2,2,'R' if n==1 else 'Y1')
                o.outline('G0'); s.over(o)
            add(p+q,g)
    return f
def deadtree():
    @part(1)
    def f(o):
        a,b=o.P(X0+.5,Y0+.5); a=int(a);b=int(b)
        for i in range(26): o.rect(a-2+(i>4)+(i>16),b-i,4-(i>9)-(i>19),1,'E1'); o.px(a+1,b-i,'E0')
        for x,y,dx,n in ((-1,14,-1,11),(1,18,1,10),(0,22,-1,8),(1,11,1,6),(0,25,1,5)):
            for i in range(n): o.rect(a+x+dx*i,b-y-int(i*.8),2,1 if i>n/2 else 2,'E1' if dx<0 else 'E0')
        o.rect(a-4,b-1,8,2,'E1')
def survey():
    @part(1)
    def f(o): # surveyor's cross staff and two pegs with a cord
        a,b=o.P(X0+.5,Y0+.5); a=int(a);b=int(b); o.rect(a-1,b-30,2,30,'E2'); o.rect(a,b-30,1,30,'E0')
        for i in range(-10,11): o.px(a+i,b-30+i//2,'E3'); o.px(a+i,b-30-i//2,'E1')
        for x,y in ((-10,-35),(10,-25),(-10,-25),(10,-35)): o.rect(a+x,b+y,1,8,'S4'); o.rect(a+x-1,b+y+8,3,2,'S1')
    @part(2)
    def g(o):
        for p,q in ((.12,.88),(.88,.88),(.88,.12)): stake(o,X0+p,Y0+q,8)
        rope(o,X0+.12,Y0+.88,X0+.88,Y0+.88,6); rope(o,X0+.88,Y0+.88,X0+.88,Y0+.12,6)
# ------------------------------------------------ hidden people: the poet's statue, portraits and their shadows
def statue():
    x,y=X0+.5,Y0+.5
    @part(1)
    def f(o):
        box(o,x-.36,y-.36,0,.72,.72,3,'S3','S1','S4'); box(o,x-.26,y-.26,3,.52,.52,12,lambda u,v:np.where((np.floor(v*12)==6)&(np.floor(u*12)>2)&(np.floor(u*12)<9),IX['Y0'],IX['S3']),'S1',None); box(o,x-.31,y-.31,15,.62,.62,2,'S4','S2','S3')
    @part(2)
    def g(o): # marble poet, one arm raised with a scroll
        a,b=o.P(x,y,17); o.sprite(a-7,b-30,["..........ww..","..........ww..","....yyy...aa..","...yaaay..ab..","...aaab...ab..","...aaab..aab..","....aa...ab...","..aaaabbaab...",".aaacaabbab...",".aaacaabb.....",".aacaaabb.....",".abcaaabb.....",".aacaaabbb....",".aabcaabbb....","..aacaaabb....","..aacaaabb....","..aaacaabbb...","..aaacaabbb...","..aabacaabb...","..aabacaabb...",".aaabaacabbb..",".aaabaacabbb..",".aabaaacaabb..",".aabaaaacabb..",".aabaaaacabb..",".aaaaaaaabbb..","..aa...aab....",".aaa..aaabb..."],dict(a='S4',b='S2',c='S3',w='P3',y='Y1'))
def bust(kind):
    o=C(32,32,0,0); X=o.xx+.5; Y=o.yy+.5; el=lambda cx,cy,rx,ry:((X-cx)/rx)**2+((Y-cy)/ry)**2<1
    def fill(m,cl,sh=None,lt=None,cx=16):
        o.a[m]=IX[cl]
        if sh: o.a[m&(X>cx)]=IX[sh]
        if lt: o.a[m&(X<cx-6)]=IX[lt]
    body=el(16,33,13.5,10.5); neck=(np.abs(X-16)<3.6)&(Y>17)&(Y<25); head=el(16,13.5,6.6,7.8)
    c1,c2={'poet':('S4','S2'),'trader':('W1','W0'),'veteran':('E2','E1')}[kind]; fill(body,c1,c2,None,21)
    if kind=='poet': m=body&(np.abs((X-9)-(Y-23)*.9)<2.2); o.a[m]=IX['R']; m=body&(np.floor(X-Y*.4)%5==0)&(X>14); o.a[m]=IX['S3']
    if kind=='trader': m=body&(np.floor(X)%5<2); o.a[m]=IX['Y1']; m&=X>21; o.a[m]=IX['Y0']; m=body&(np.abs(X-16)<2.4); o.a[m]=IX['R']
    if kind=='veteran': m=body&(X<13+(Y-22)*.55); o.a[m]=IX['R']; m&=(X<7); o.a[m]=IX['T0']; o.rect(13,24,4,4,'Y1'); o.rect(15,25,2,3,'Y0')
    fill(neck,'T3'); fill(head,'T4','T3',None,19)
    hair={'poet':'E0','trader':'K','veteran':'S3'}[kind]; hs={'poet':'K','trader':'K','veteran':'S1'}[kind]
    hm=(el(16,11,7.6,7.6)&(Y<9.5))|(el(16,12.5,7.6,8)&~el(17,14.5,6,8)&(Y<16)); fill(hm,hair,hs,None,20)
    o.rect(12,13,3,1,hs); o.rect(18,13,3,1,hs); o.rect(13,14,1,2,'K'); o.rect(19,14,1,2,'K'); o.rect(16,14,1,4,'T2'); o.rect(15,17,2,1,'T2'); o.rect(14,19,4,1,'T1')
    if kind=='poet':
        for i in range(9): t=np.pi*(1+i/8.); a,b=16+7.6*np.cos(t),10+5.4*np.sin(t)*.9; o.rect(a-1,b-1,3,2,'G3' if i%2 else 'G4'); o.px(a+1,b+1,'G1')
        o.sprite(23,16,["Y...Y",'YS.SY','YSSSY','YSSSY','YSSSy','YSSSy','.YSy.','.YYy.','..y..'],dict(Y='Y1',y='Y0',S='P3'))
    if kind=='trader':
        m=(np.abs(X-16)<7.6-(Y-1)*.05)&(Y>1)&(Y<9.5); fill(m,'T2','T1','T3',20); o.rect(9,8,14,2,'Y1'); o.rect(20,8,3,2,'Y0'); o.sprite(13,3,['..Y..','.YYY.','YYRYY','.YYY.'],dict(Y='Y1',R='R'))
        m=el(16,17.5,7,7.4)&(Y>16.2)&~((np.abs(X-16)<2.2)&(Y>18.4)&(Y<20.2)); o.a[m]=IX['K']; o.a[m&((np.floor(X)+np.floor(Y)*2)%4==0)&(X<19)]=IX['E0']; o.rect(9,16,1,2,'Y1')
    if kind=='veteran':
        m=(el(16,17,6.8,7.6))&(Y>16.5)&~((np.abs(X-16)<2)&(Y>18.5)&(Y<20)); o.a[m]=IX['S3']; o.a[m&(X>19)]=IX['S1']; o.a[m&(hsh(o.xx,o.yy//2,4)>.75)]=IX['S2']
        for i in range(6): o.px(20+i//3,9+i,'T1')
    m=o.a>=0; o.outline(); o.a[-1]=np.where(o.a[-1]==IX['K'],IX['K'],o.a[-1]); return o.a
def shadow(a): # not met yet: only the shape
    b=a.copy(); f=a>=0; b[f]=IX['S0']; b[f&(a==IX['K'])]=IX['S0']; e=np.pad(f,1); inn=e[:-2,1:-1]&e[2:,1:-1]&e[1:-1,:-2]&e[1:-1,2:]; b[f&~inn]=IX['K']; b[31][f[31]]=IX['S0']
    c_=C(32,32,0,0); c_.a=b; c_.sprite(13,9,[".SSSS.","SS..SS","....SS","...SS.","..SS..","..SS..","......","..SS..","..SS.."],dict(S='S2')); return c_.a
# ------------------------------------------------ icons 22x22, in the manner of the little ones in the status bar
def icon(name,fn):
    o=C(22,22,0,0); fn(o); o.outline(); write(name,o.a)
def i_news(o):
    o.rect(4,3,13,15,'P3'); o.rect(15,4,2,14,'P2'); o.rect(3,2,16,3,'P3'); o.rect(3,4,16,1,'P1'); o.rect(2,2,2,3,'P1'); o.rect(18,2,2,3,'P1'); o.rect(2,17,16,3,'P2'); o.rect(2,19,16,1,'P0'); o.rect(1,17,2,3,'P0'); o.rect(17,17,2,3,'P0')
    o.rect(6,7,8,2,'R'); 
    for y,w in ((11,8),(13,7),(15,8)): o.rect(6,y,w,1,'E1')
def i_album(o):
    o.rect(3,3,16,16,'R'); o.rect(3,3,3,16,'T0'); o.rect(18,4,1,14,'P3'); o.rect(4,18,15,1,'T0'); o.rect(6,18,12,1,'P2')
    o.rect(8,6,9,9,'Y1'); o.rect(9,7,7,7,'W3'); o.rect(9,11,7,3,'G3'); o.rect(9,13,7,1,'G2'); o.rect(11,9,4,3,'P3'); o.rect(10,8,6,1,'T3'); o.rect(11,7,4,1,'T3'); o.rect(13,10,1,2,'K')
    for y in (5,10,15): o.rect(3,y,2,1,'Y1')
# ------------------------------------------------ second and third looks for the houses, so a full street is not one house repeated
def flowerbox(o,x,y,z,L=.3):
    o.face((x,y,z),(L,0,0),(0,0,2),'E1')
    for i in range(int(L*24)): a,b=o.P(x+i/24.,y,z+2); o.rect(a,b-1-(i%2),1,2,'G3' if i%3 else ('R' if i%2 else 'Y1'))
def terrace(o,x,y,z,w,d,cl):
    """flat roof with a low wall and an awning on poles"""
    box(o,x-.03,y-.03,z,w+.06,d+.06,2,'P2','P0',None); o.face((x+.04,y+.04,z+1),(w-.08,0,0),(0,d-.08,0),lambda u,v:np.where((np.floor(u*20)%5==0)|(np.floor(v*20)%5==0),IX['T2'],IX['T3']))
    for p,q in ((.1,.1),(.62,.1),(.1,.6),(.62,.6)): a,b=o.P(x+p,y+q,z+1); o.rect(a,b-10,1,10,'E1')
    o.face((x+.06,y+.06,z+11),(.62,0,0),(0,.6,-2),lambda u,v:np.where(np.floor(u*15/3)%2==0,IX[cl],IX['S4'])); o.face((x+.06,y+.66,z+9),(.62,0,0),(0,0,-2),cl)
    for p,q in ((.76,.7),(.76,.3)): a,b=o.P(x+p,y+q,z+1); a=int(a);b=int(b); o.rect(a-2,b-2,4,3,'T2'); o.rect(a-2,b-6,4,4,'G2'); o.rect(a-2,b-6,2,2,'G4')
def v2(k):
    x,y,w=X0+M,Y0+M,.88
    if k=='b': house(x,y,w,w,10,9,'y',62,kind='thatch',st=('P3','P2','P1'))
    else: house(x,y,w,.62,9,8,'x',63,kind='thatch',st=('E3','E2','E1')); add(5,lambda:(crate(x+.2,y+.76,0,4,.2),jar(x+.5,y+.78),sack(x+.74,y+.78)))
def v3(k):
    x,y,w=X0+M,Y0+M,.88
    if k=='b': house(x,y,w,w,12,9,'y',64)
    else: house(x,y,w,.64,12,8,'x',65,st=('P2','P1','P0')); add(5,lambda:(shrub(x+.18,y+.78,4,2),jar(x+.48,y+.78),jar(x+.66,y+.8,0,'T4','T3')))
def v4(k):
    x,y,w=X0+M,Y0+M,.88
    if k=='b':
        house(x,y,w,w,16,10,'x',66,awn='W1')
        part(9e3)(lambda o:(o.rect(o.P(x+.3,y+.3,24)[0]-1,o.P(x+.3,y+.3,24)[1]-5,4,6,'T2'),o.rect(o.P(x+.3,y+.3,24)[0]+2,o.P(x+.3,y+.3,24)[1]-5,1,6,'T1')))
    else: house(x,y,w,w,16,8,'hip',67,awn='Y1',st=('P2','P1','P0')); part(9e3)(lambda o:flowerbox(o,x+.08,y+w+.02,8,.26))
def v5(k):
    x,y,w=X0+M,Y0+M,.88
    if k=='b': house(x,y,w,w,25,10,'y',68,floors=2,awn='W1'); part(9e3)(lambda o:flowerbox(o,x+.1,y+w+.02,14,.3))
    else:
        @part(1)
        def f(o):
            h=25; L=int(w*24); box(o,x,y,0,w,w,h,plaster(L,h,True,(7,6,10),[(3,16,3,4),(9,16,3,4),(15,16,3,4)],band=13,seed=69,st=('P2','P1','P0')),plaster(L,h,False,None,[(4,16,3,4),(10,16,3,4),(4,5,3,4),(13,5,3,4)],band=13,seed=70,st=('P2','P1','P0')),'P1')
            terrace(o,x,y,h,w,w,'G2')
def v6(k):
    x,y,w=X0+M,Y0+M,.88; h=35; aw='W1' if k=='b' else 'G2'; st=('P3','P2','P1') if k=='b' else ('P2','P1','P0'); L=int(w*24)
    @part(1)
    def f(o):
        wl=[(i,zz,2,4) for zz in (13,24) for i in ((3,9,15) if k=='b' else (4,14))]; wr=[(i,zz,2,4) for zz in (4,13,24) for i in ((4,10,16) if k=='c' else (5,14))]
        def lvl(fn):
            def g(u,v): r=fn(u,v).copy(); V=np.floor(v*h); r[(V==11)|(V==22)]=IX['T2' if k=='b' else 'E1']; return r
            return g
        box(o,x,y,0,w,w,h,lvl(plaster(L,h,True,(7,6,9),wl,seed=71,st=st)),lvl(plaster(L,h,False,None,wr,seed=72,st=st)),'P1')
        if k=='b': gable(o,x,y,h,w,w,10,'y',seed=73); flowerbox(o,x+.12,y+w+.02,22,.24); flowerbox(o,x+.5,y+w+.02,11,.24)
        else: terrace(o,x,y,h,w,w,'R'); o.face((x+w,y+w-.08,20),(0,-.7,0),(0,0,1.5),'E1')
        o.face((x+.08,y+w,11),(w-.16,0,0),(0,.2,-3),lambda u,v:np.where(np.floor(u*18/3)%2==0,IX[aw],IX['S4']))
def v7(k):
    x,y,w=X0+M,Y0+M,.88; h=31; L=int(w*24); mar=('S4','S3','S2') if k=='b' else ('P3','P2','P1'); A,B=('W1','W0') if k=='b' else ('G2','G1')
    @part(1)
    def f(o):
        def lvl(fn,lit):
            def g(u,v): r=fn(u,v).copy(); V=np.floor(v*h); r[(V==16)|(V==17)]=IX[A if lit else B]; r[V==18]=IX['Y1' if lit else 'Y0']; return r
            return g
        box(o,x,y,3,w,w,h,lvl(plaster(L,h,True,(8,5,10),[(3,21,2,6),(9,21,3,6),(16,21,2,6)],seed=3,st=mar),1),lvl(plaster(L,h,False,None,[(4,21,2,6),(10,21,2,6),(16,21,2,6),(4,6,2,6),(10,6,2,6),(16,6,2,6)],seed=4,st=mar),0),'S3'); box(o,x-.02,y-.02,0,w+.06,w+.06,3,'S3','S1',None)
        if k=='b': gable(o,x,y,h+3,w,w,12,'x',seed=74,endR='S3'); o.face((x+w,y+w-.2,h+4.5),(0,-(w-.4),0),(0,0,7),B,tri=lambda u,v:v<=1-abs(2*u-1))
        else: hip(o,x,y,h+3,w,w,11,seed=75)
        for i in range(4): column(o,x+.09+i*(w-.18)/3,y+w+.03,2,16)
        o.face((x+.03,y+w+.06,18),(w-.06,0,0),(0,0,2),'S4')
if __name__=='__main__':
    os.makedirs(DEST,exist_ok=True)
    save('workshop-oil',2,2,b_oil); save('workshop-wine',2,2,b_winery); save('clay-pit',2,2,b_claypit); save('farm-olive',4,4,b_olives)
    for k in GOOD:
        for n in (1,2,3): save(f'goods-{k}-{n}',1,1,pile3(k,n))
    for i,(n,w,f) in enumerate((('workshop-oil',2,b_oil),('workshop-wine',2,b_winery),('clay-pit',2,b_claypit),('farm-olive',4,b_olives))): burnt(n,w,f,i+31,i<2)
    save('statue-poet',1,1,statue)
    for k in ('poet','trader','veteran'): a=bust(k); write(f'portrait-{k}',a); write(f'portrait-{k}-unknown',shadow(a))
    icon('icon-news',i_news); icon('icon-album',i_album)
    for n,f in (('x',lambda:b_wall('x')),('y',lambda:b_wall('y')),('tower',b_tower),('gate-x',lambda:b_gate('x')),('gate-y',lambda:b_gate('y'))): save(f'wall-new-{n}',1,1,styled(f,brick))
    for ax in 'xy':
        for n in (1,2): save(f'wall-new-site-{ax}-{n}',1,1,wallsite(ax,n)); save(f'wall-old-{ax}-{n}',1,1,wallold(ax,n))
        save(f'wall-new-gate-site-{ax}',1,1,gatesite(ax))
    save('wall-new-tower-site',1,1,lambda:lowtower(20,brick,30))
    for k in range(15): wild(f'wild-{k}',k,k+3)
    for k in range(4): wild(f'wild-15-{k}',15,k+20)
    for n in (1,2,3): save(f'rock-{n}',1,1,rock(n))
    for n in (1,2): save(f'bramble-{n}',1,1,bramble(n))
    for n,f in ((2,v2),(3,v3),(4,v4),(5,v5),(6,v6),(7,v7)):
        for k in 'bc': save(f'house-{n}{k}',1,1,lambda f=f,k=k:f(k)); write(f'house-{n}{k}-damaged',damage(f'../expansion/house-{n}{k}',n*2+ord(k)),tiles=[1,1],anchor=META[f'house-{n}{k}']['anchor'])
    save('dead-tree',1,1,deadtree); save('survey',1,1,survey)
    open(f'{DEST}/expansion.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
