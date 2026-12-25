"""python3 grand.py -> grand/*.png + grand/grand.json: arena, aqueduct, night, weather, faces, badges, postcard and app icon"""
import json, os
import extras
from extras import *
import expansion
DEST=extras.DEST='grand'; META=extras.META; META.clear()
# ------------------------------------------------ arena, 5x5: an oval of arches with sand in the middle
AN=5; AR=2.4; AI=1.02; AH=40
def arena(stage,hurt=False,crowd=False):
    """1 footings, 2 ground arcade, 3 seats and second arcade, 4 finished"""
    cx=cy=AN/2; top_={1:4,2:20,3:33,4:AH}[stage]; rise=(AH-8)/(AR-AI-.12)
    def polar(u,v): return ((u-cx)**2+(v-cy)**2)**.5,np.arctan2(v-cy,u-cx)
    def broken(th,z=0): # a gap where the ring is still open or has fallen
        return hurt and (.15<th<.95) 
    def H(u,v):
        r,th=polar(u,v)
        if r>AR: return None
        if r<AI: return 2
        if r>AR-.13:
            if stage==3: return 33 if hsh(int(th*9+30),3,5)>.35 else 20
            if hurt and .15<th<1.0: return 14+int(14*abs(th-.55)/.4)+int(4*hsh(int(th*30),1,2))
            return top_
        if stage==1: return 4 if (r-AI)%.44<.13 or r<AI+.1 or abs((th*57.3)%30-15)<2.2 else 1
        seat=8+rise*np.floor((r-AI)/.1)*.1
        return int(min(seat,{2:8+6*(int(r*10)%2),3:26,4:AH}[stage])) if stage>1 else 1
    arcs=36.
    def top(u,v,h):
        r,th=polar(u,v)
        if r<AI:
            if stage<4: return 'E2' if hsh(int(u*24),int(v*24),2)>.2 else 'E1'
            if hurt and hsh(int(u*12),int(v*12),4)>.8: return 'S1'
            return 'E3' if hsh(int(u*30),int(v*30),2)>.12 else 'E2'
        if stage==1: return 'S4' if h==4 else ('E2' if hsh(int(u*24),int(v*24),3)>.2 else 'E1')
        if r>AR-.13: return 'S4'
        if hurt and hsh(int(u*7),int(v*7),6)>.72: return 'K' if hsh(int(u*30),int(v*30),7)>.5 else 'S0'
        if stage==4 and abs((th*57.3)%45-22.5)<1.5: return 'S1'
        q=((r-AI)/.1)%1
        if crowd and q>=.45 and hsh(int(th*40+200),int((r-AI)/.1),9)>.45: return ['R','Y1','S4','W2','V','T3','E0'][int(7*hsh(int(th*40+200),int((r-AI)/.1),10))%7]
        return 'S4' if q<.45 else 'S3'
    def side(u,v,z,h):
        r,th=polar(u,v)
        if r<AI: return 'E1'
        if stage==1: return 'S2' if u<cx else 'S1'
        if r<AR-.05:
            if r<AI+.12 and z<9: return 'R' if z>2 and z<7 and stage==4 else 'E1'
            return 'S2' if z>h-3 else 'S1'
        d=np.cos(th-2.1); lit=0 if d>.35 else 1 if d>-.35 else 2 # light from the left
        A,B,D=(('S4','S3','S2'),('S3','S2','S1'),('S2','S1','S0'))[lit]
        seg=((th/(2*np.pi))*arcs)%1; zz=z%13; fl=z//13
        if hurt and hsh(int(th*20),z//4,8)>.86: return 'K'
        if z>=39 or zz in(11,12) : return A if zz!=11 else D
        if fl<3 and .24<seg<.76 and z<33 and zz<9.5-14*max(0,abs(seg-.5)-.08): return 'K' if zz>0 or fl==0 else D
        if z>=33: return 'K' if zz in(8,9) and .4<seg<.6 and stage==4 and z<37 else B
        return A if seg<.12 or seg>.88 else B
    @part(-5)
    def ground(o):
        m=((gx-X0-cx)**2+(gy-Y0-cy)**2)<(AR+.08)**2; o.a[m]=np.where(hsh(np.floor(gx*24),np.floor(gy*24),3)>.8,IX['S1'],IX['S2'])[m] if stage==4 else np.where(hsh(np.floor(gx*24),np.floor(gy*24),3)>.8,IX['E1'],IX['E2'])[m]
    @part(1)
    def f(o): hts(o,X0,Y0,AN,AN,H,top,side,60)
    if stage==4 and not hurt and not crowd: add(9,lambda:[flag(X0+cx+(AR-.06)*np.cos(t),Y0+cy+(AR-.06)*np.sin(t),AH-2) for t in (3.9,5.5)])
    if crowd:
        def poles():
            for k in range(14):
                t=k/14*2*np.pi+.2; q,r=X0+cx+(AR-.06)*np.cos(t),Y0+cy+(AR-.06)*np.sin(t); a,b=s.P(q,r,AH); s.rect(a,b-8,1,9,'E1'); s.rect(a+1,b-8,4,3,'R' if k%2 else 'Y1')
        add(9,poles)
        def fighters():
            for (u,v,cl,sh) in ((.32,.1,'R','S3'),(-.2,-.12,'W1','Y1')):
                a,b=s.P(X0+cx+u,Y0+cy+v,2); a=int(a);b=int(b); o=s.new(); o.sprite(a-3,b-12,[".yyy..",".yyyy.",".ysss.","..ss..",".scCs.","sscCss","s.bb.s",".cCc..",".s.s..",".e.e.."],dict(y=sh,s='T4',c=cl,C=cl,b='E0',e='E0')); o.rect(a+3,b-9,1,6,'S4'); o.rect(a-5,b-8,2,4,'Y0'); finish(o)
        add(3,fighters)
    if stage in(2,3):
        @part(6)
        def scaf(o):
            hh=top_+9
            for k in range(11):
                t=.05+k/10*1.75; q,r=X0+cx+(AR+.05)*np.cos(t),Y0+cy+(AR+.05)*np.sin(t); a,b=o.P(q,r); o.rect(a-1,b-hh,2,hh,'E2'); o.rect(a,b-hh,1,hh,'E0')
                if k<10:
                    t2=t+.175; e,g=o.P(X0+cx+(AR+.05)*np.cos(t2),Y0+cy+(AR+.05)*np.sin(t2))
                    for z in range(10,hh,11):
                        for w in np.linspace(0,1,30): o.rect(a+(e-a)*w,b+(g-b)*w-z,1,2,'E3' if k>4 else 'E1')
    if stage<4: add(8,lambda:(marble(X0+.4,Y0+4.6),marble(X0+.75,Y0+4.7),marble(X0+.58,Y0+4.64,7),crate(X0+4.6,Y0+.5)))
    if hurt:
        def rub():
            for k in range(26):
                p,q=X0+3.6+1.1*hsh(k,1,2),Y0+3.5+1.2*hsh(k,2,2); 
                if ((p-X0-cx)**2+(q-Y0-cy)**2)>AR*AR*.93 and p<X0+4.9 and q<Y0+4.9: a,b=s.P(p,q); o=s.new(); o.sprite(a-4,b-6,["..aaa..",".aaabb.","aaabbcc","abbbccc",".bbccc."],dict(a='S4',b='S3',c='S1') if k%3 else dict(a='S1',b='S0',c='K')); finish(o)
        add(8,rub)
# ------------------------------------------------ aqueduct, 1x1 pieces that join: a tall arcade with the channel on top
QH=46
def aq(o,ks,ax,stage,wet,hurt=False,seed=0):
    """1 footing, 2 pier, 3 arch on timber centring, 4 done. The road or a person can pass under the arch."""
    for k in ks:
        x,y=(X0+k,Y0+.3) if ax=='x' else (X0+.3,Y0+k); D=.4
        def tex(lit):
            A,B,L=(('P3','P1','S4') if lit else ('P2','P0','P3'))
            def f(u,v,h=QH):
                U=np.floor(u*24);z=np.floor(v*h); r=np.where((z%5==0)|((U+4*(z//5%2))%8==0),IX[B],IX[A]); r=np.where((r==IX[A])&(hsh((U+4*(z//5%2))//8,z//5,3+seed)>.8),IX[L],r)
                b=(z>=QH-9)&(z<QH-7); r=np.where(b,IX['T2' if lit else 'T1'],r); r=np.where(z>=QH-2,IX['S4' if lit else 'S3'],r)
                if hurt: r=np.where(hsh(U//2,z//3,seed+7)>.84,IX['G1'],r); r=np.where((hsh(U//2,z//2,seed+9)>.94),IX['K'],r)
                return r
            return f
        front=tex(ax=='x'); end=tex(ax!='x')
        def arch_(u,v,rim='S4'):
            U=u*24-12; z=v*QH; cut=(np.abs(U)<7)&(z<24)|((U/7.)**2+(np.maximum(z-24,0)/9.)**2<1)&(z>=24); r=front(u,v); e=((U/9.)**2+(np.maximum(z-24,0)/11.)**2<1)&(z>=23)&~cut; r=np.where(e,IX[rim if ax=='x' else 'S3'],r); return np.where(cut,-1,r)
        def soffit(u,v): return np.where(np.floor(v*24)%5==0,IX['P0'],IX['P1'])
        H_={1:4,2:24,3:QH-9,4:QH}[stage]
        def cropz(fn,H_=H_): return lambda u,v:fn(u,v*H_/QH)
        w=5/24.
        # inside faces of the two half piers, then the front
        if ax=='x':
            o.face((x+w,y+D,0),(0,-D,0),(0,0,min(H_,24)),lambda u,v:end(u*D,v*min(H_,24)/QH)); 
            for q in range(14):
                t=np.pi*q/14; t2=np.pi*(q+1)/14; p1=(x+.5+7/24.*np.cos(t),24+9*np.sin(t)); p2=(x+.5+7/24.*np.cos(t2),24+9*np.sin(t2))
                if stage>2 and t>np.pi/2: o.face((p1[0],y+D,p1[1]),(0,-D,0),(p2[0]-p1[0],0,p2[1]-p1[1]),'P0')
            if stage<3:
                for a_ in (0,1-w): box(o,x+a_,y,0,w,D,H_,lambda u,v,a_=a_:front(a_+u*w,v*H_/QH),lambda u,v:end(u*D,v*H_/QH),'S3' if stage==1 else 'P2')
            else: o.face((x,y+D,0),(1,0,0),(0,0,H_),cropz(arch_)); o.face((x+1,y+D,0),(0,-D,0),(0,0,H_),lambda u,v:end(u*D,v*H_/QH)); o.face((x,y,H_),(1,0,0),(0,D,0),'P2')
        else:
            o.face((x+D,y+1-w,0),(-D,0,0),(0,0,min(H_,24)),lambda u,v:end(u*D,v*min(H_,24)/QH))
            for q in range(14):
                t=np.pi*q/14; t2=np.pi*(q+1)/14; p1=(y+.5+7/24.*np.cos(t),24+9*np.sin(t)); p2=(y+.5+7/24.*np.cos(t2),24+9*np.sin(t2))
            if stage<3:
                for a_ in (0,1-w): box(o,x,y+a_,0,D,w,H_,lambda u,v:end(u*D,v*H_/QH),lambda u,v,a_=a_:front(1-(a_+w)+u*w,v*H_/QH),'S3' if stage==1 else 'P2')
            else: o.face((x+D,y+1,0),(0,-1,0),(0,0,H_),cropz(arch_)); o.face((x,y+1,0),(D,0,0),(0,0,H_),lambda u,v:end(u*D,v*H_/QH)); o.face((x,y,H_),(D,0,0),(0,1,0),'P2')
        if stage==4: # channel
            ch=lambda A,B:(lambda u,v:np.where(hsh(np.floor(u*24)//3,np.floor(v*6),seed+5)>.7,IX[A],IX[B])); w1,w2=('W3','W2') if wet else ('E1','P0')
            if hurt: w1,w2='G1','P0'
            if ax=='x': o.face((x,y+.1,QH),(1,0,0),(0,.2,0),ch(w1,w2)); o.face((x,y,QH),(1,0,0),(0,.1,0),'S4'); o.face((x,y+.3,QH),(1,0,0),(0,.1,0),'S4'); o.face((x,y+.1,QH),(1,0,0),(0,.04,0),'S1')
            else: o.face((x+.1,y,QH),(.2,0,0),(0,1,0),ch(w1,w2)); o.face((x,y,QH),(.1,0,0),(0,1,0),'S4'); o.face((x+.3,y,QH),(.1,0,0),(0,1,0),'S4'); o.face((x+.1,y,QH),(.04,0,0),(0,1,0),'S1')
def neat(run,mine,others):
    """draw with the neighbours present, keep only this tile: no seam and no doubled outline"""
    L=s.new(); run(L,None); L.outline(); m=s.new(); run(m,mine); m=m.a>=0; oth=np.zeros(m.shape,bool); front=np.zeros(m.shape,bool)
    for q,infront in others:
        n=s.new(); run(n,q); oth|=n.a>=0
        if infront: front|=n.a>=0
    Mk=m&~front; e=np.pad(Mk,1); dil=e[:-2,1:-1]|e[2:,1:-1]|e[1:-1,:-2]|e[1:-1,2:]; keep=Mk|(dil&~oth); s.a[keep]=L.a[keep]
def aqueduct(ax,stage,wet=True,hurt=False,seed=0):
    def f():
        def run(o,k): aq(o,(-1,0,1) if k is None else (k,),ax,stage,wet,hurt,seed)
        neat(run,0,((-1,False),(1,True)))
    add(1,f)
    if stage==3: centring(ax)
def aqend(ax,wet):
    """last tile of a line: nothing in front of it, so its end is finished"""
    def f():
        def run(o,k): aq(o,(-1,0) if k is None else (k,),ax,4,wet)
        neat(run,0,((-1,False),))
    add(1,f)
def centring(ax):
    @part(2)
    def cen(o):
        for i in range(-7,8):
            z=24+int(9*(1-(i/7.3)**2)**.5)-3; a,b=o.P(X0+.5+i/24.,Y0+.7) if ax=='x' else o.P(X0+.7,Y0+.5-i/24.); o.rect(a,b-z,1,3,'E2' if ax=='x' else 'E1')
        for i in (-5,0,5): a,b=o.P(X0+.5+i/24.,Y0+.7) if ax=='x' else o.P(X0+.7,Y0+.5-i/24.); o.rect(a,b-24-int(9*(1-(i/7.3)**2)**.5)+3,1,21+int(9*(1-(i/7.3)**2)**.5),'E1')
def overwall(ax,wet):
    """the aqueduct runs along ax and steps over the city wall that runs the other way"""
    other='y' if ax=='x' else 'x'
    def half(o,k,front):
        x,y=(X0+.22,Y0+k) if other=='y' else (X0+k,Y0+.22); a,L=(.7,.3) if front else (0,.3); h=WH
        def cut(fn,near): return (lambda u,v:fn(near+u*L,v))
        if other=='y': box(o,x,y+a,0,.56,L,h,cut(stones(True,h),0),cut(stones(False,h),1-a-L),'S2'); [box(o,x+sd*.4,y+a+.05,h,.16,.2,5,'S3','S1','S4') for sd in (0,1)]
        else: box(o,x+a,y,0,L,.56,h,cut(stones(True,h),a),cut(stones(False,h),0),'S2'); [box(o,x+a+.05,y+sd*.4,h,.2,.16,5,'S3','S1','S4') for sd in (0,1)]
    def f():
        def run(o,k):
            W={None:(-1,1),'w-':(-1,),'w+':(1,)}.get(k,()); A={None:(-1,0,1),'a-':(-1,),0:(0,),'a+':(1,)}.get(k,())
            if -1 in W: wallrun(o,(-1,),other)
            if 0 in A: half(o,0,False)
            for q in A:
                if q<1: aq(o,(q,),ax,4,wet)
            if 0 in A: half(o,0,True)
            if 1 in A: aq(o,(1,),ax,4,wet)
            if 1 in W: wallrun(o,(1,),other)
        neat(run,0,(('w-',False),('a-',False),('a+',True),('w+',True)))
    add(1,f)
def corner(dx,dy,wet):
    """a solid pier where the channel turns; dx, dy say which neighbours it joins"""
    def solid(o):
        D=.4; e=.3
        def tx(lit,L,off):
            A,B,H_=(('P3','P1','S4') if lit else ('P2','P0','P3'))
            def g(u,v):
                U=np.floor((u*L+off)*24); z=np.floor(v*QH); r=np.where((z%5==0)|((U+4*(z//5%2))%8==0),IX[B],IX[A]); r=np.where((r==IX[A])&(hsh((U+4*(z//5%2))//8,z//5,3)>.8),IX[H_],r); r=np.where((z>=QH-9)&(z<QH-7),IX['T2' if lit else 'T1'],r); return np.where(z>=QH-2,IX['S4' if lit else 'S3'],r)
            return g
        def bx(x,y,w,d): box(o,X0+x,Y0+y,0,w,d,QH,tx(1,w,x),tx(0,d,1-y-d),'S4')
        parts=[(e,e,D,D)]+[((0,e,e,D) if dx<0 else (1-e,e,e,D))]+[((e,0,D,e) if dy<0 else (e,1-e,D,e))]
        for q in sorted(parts,key=lambda q:q[0]+q[1]+(q[2]+q[3])/2): bx(*q)
        c1,c2=('W3','W2') if wet else ('E1','P0'); ch=lambda u,v:np.where(hsh(np.floor(u*24)//3,np.floor(v*24)//3,5)>.7,IX[c1],IX[c2])
        o.face((X0+(0 if dx<0 else .4),Y0+.4,QH),(.6,0,0),(0,.2,0),ch); o.face((X0+.4,Y0+(0 if dy<0 else .4),QH),(.2,0,0),(0,.6,0),ch)
    def f():
        def run(o,k):
            Q=[('x',dx),('y',dy)]; back=[q for q in Q if q[1]<0]; fr=[q for q in Q if q[1]>0]
            for a_,d in back:
                if k in(None,a_): aq(o,(d,),a_,4,wet)
            if k in(None,0): solid(o)
            for a_,d in fr:
                if k in(None,a_): aq(o,(d,),a_,4,wet)
        neat(run,0,(('x',dx>0),('y',dy>0)))
    add(1,f)
def source():
    """the spring north of the town: rocks, trees and a small stone house where the channel starts"""
    castle(True)
    for k,(p,q,r,h) in enumerate(((.12,.86,8,9),(.86,.16,8,11),(.97,.5,6,7),(.5,.98,6,6),(.93,.92,9,8))):
        def g(p=p,q=q,r=r,h=h,k=k):
            a,b=s.P(X0+p,Y0+q); b=min(b,s.P(X0+1,Y0+1)[1]-3); o=s.new(); X=(s.xx+.5-a)/r; Y=(s.yy+.5-b); top=-h*np.clip(1-np.abs(X+.15)**2.2,0,1)**.6; m=(np.abs(X)<1)&(Y<r*.35*np.clip(1-X*X,0,1)**.5)&(Y>top); l=-X*.8-(Y+h*.5)/h*.7+(hsh(s.xx//4,s.yy//3,k)-.5)*.5
            o.a[m]=np.where(l>.6,IX['S4'],np.where(l>.1,IX['S3'],np.where(l>-.45,IX['S2'],IX['S1'])))[m]; mo=m&(hsh(s.xx//3,s.yy//2,k+4)>.7); o.a[mo]=IX['G2']; finish(o)
        add(4+p+q,g)
    add(4.4,lambda:shrub(X0+.3,Y0+.93,5,3)); add(4.5,lambda:shrub(X0+.95,Y0+.32,5,4))
def fountain(i,wet=True):
    x,y=X0+.5,Y0+.5
    @part(1)
    def f(o):
        a,b=o.P(x,y); a=int(a);b=int(b); U=s.xx+.5-a; V=s.yy+.5-b; rng=lambda z,r:((U/r)**2+((V+z)/(r*.5))**2<1)
        body=np.zeros(s.a.shape,bool)
        for z in range(0,8): body|=rng(z,19)
        o.a[body]=np.where((s.xx-a)%7==0,IX['S1'],np.where(U<-5,IX['S4'],np.where(U<8,IX['S3'],IX['S2'])))[body]; o.a[rng(8,19)]=IX['S4']; o.a[rng(8,16.5)]=IX['S1']
        w=rng(7,16); o.a[w]=(np.where(hsh((s.xx+i*2)//3,s.yy//1,6)>.72,IX['W3'],np.where(hsh(s.xx//4,(s.yy+i)//2,8)>.6,IX['W1'],IX['W2'])) if wet else np.where(hsh(s.xx//3,s.yy//2,6)>.7,IX['P0'],IX['S1']))[w]
        o.rect(a-3,b-22,6,16,'S3'); o.rect(a-3,b-22,2,16,'S4'); o.rect(a+2,b-22,1,16,'S1')
        for z in range(22,25): o.a[rng(z,9)]=IX['S3']
        o.a[rng(25,9)]=IX['S4']; o.a[rng(25,7)]=IX['W2' if wet else 'S1']; o.rect(a-1,b-31,3,6,'S4'); o.rect(a+1,b-31,1,6,'S2'); o.rect(a-2,b-34,4,3,'Y1'); o.rect(a+1,b-34,1,3,'Y0')
        if wet:
            for sd in (-1,1):
                for t in range(12):
                    X_=a+sd*(9+t*.35); Y_=b-23+t*1.3; 
                    if (t+i)%4: o.rect(X_,Y_,1,2,'W3' if (t+i)%4>1 else 'S4')
            for t in range(9):
                q=t/8*np.pi; 
                for sd in(-1,1):
                    if (t+i)%3: o.px(a+sd*(1+t*.8),b-34-5*np.sin(q),'S4' if (t+i)%3==1 else 'W3')
            for k in range(3): o.px(a-9+9*k+(i+k)%3,b-4-(k%2)*2,'S4')
def animated(name,w,d,n,fn):
    F=[grab(lambda i=i:fn(i)).copy() for i in range(n)]; U=np.maximum.reduce(F)>=0; ys,xs=np.where(U); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; ax_,ay=s.P(X0+w,Y0+d)
    write(name,np.concatenate([q[y0:y1,x0:x1] for q in F],1),tiles=[w,d],frames=n,frame=[int(x1-x0),int(y1-y0)],anchor=[int(ax_-x0),int(ay-y0)])
def castle(wet,hurt=False):
    """water tower: the end of the line or a corner, with a basin the city drinks from"""
    @part(1)
    def f(o):
        x,y,w,h=X0+.1,Y0+.1,.8,QH+3
        def tx(lit):
            A,B,L=(('P3','P1','S4') if lit else ('P2','P0','P3'))
            def g(u,v):
                U=np.floor(u*19);z=np.floor(v*h); r=np.where((z%5==0)|((U+4*(z//5%2))%8==0),IX[B],IX[A]); r=np.where((r==IX[A])&(hsh((U+4*(z//5%2))//8,z//5,3)>.8),IX[L],r); r=np.where((z>=QH-9)&(z<QH-7)|(z>=22)&(z<24),IX['T2' if lit else 'T1'],r); r=np.where(z>=h-3,IX['S4' if lit else 'S3'],r)
                q=(np.abs(U-9)<3.5)&(z>27)&(z<35); r=np.where(q,IX['K'],r)
                if hurt: r=np.where(hsh(U//2,z//3,7)>.84,IX['G1'],r)
                return r
            return g
        box(o,x,y,0,w,w,h,tx(1),tx(0),'S4'); o.face((x+.12,y+.12,h),(w-.24,0,0),(0,w-.24,0),(lambda u,v:np.where(hsh(np.floor(u*14)//3,np.floor(v*14),5)>.6,IX['W3'],IX['W2'])) if wet else 'P0')
        if wet:
            a,b=o.P(x+w/2,y+w,8); a=int(a);b=int(b); o.sprite(a-3,b-6,[".YYYY.","YyYYyY","YYKKYY",".YYYY."],dict(Y='Y1',y='Y0',K='K'))
            for i in range(9): o.rect(a-1+i//4,b-2+i,2,1,'W3' if i%3 else 'S4')
    @part(2)
    def basin(o):
        box(o,X0+.2,Y0+.8,0,.6,.2,6,'S3','S1','S4'); o.face((X0+.24,Y0+.83,6),(.52,0,0),(0,.13,0),'W2' if wet else 'S0')
# ------------------------------------------------ small temple 2x2 and clinic 1x1
def b_shrine():
    temple(X0+M,Y0+M,1.88,1.18)
    def bowl(p,q):
        def g(): a,b=s.P(X0+p,Y0+q); o=s.new(); fire_bowl(o,int(a),int(b)); o.outline(); s.over(o)
        return g
    add(99,bowl(.24,1.84)); add(99.1,bowl(1.84,1.62))
def b_clinic():
    x,y,w=X0+M,Y0+M,.88
    @part(1)
    def f(o):
        h=20; d=.7; L=int(w*24); box(o,x,y,0,w,d,h,plaster(L,h,True,(8,6,11),[(2,9,3,5),(17,9,3,5)],seed=81,st=('S4','S3','S2')),plaster(int(d*24),h,False,None,[(4,9,3,5),(10,9,3,5)],seed=82,st=('S4','S3','S2')),'P1')
        for zz in (14,):
            o.face((x,y+d,zz),(w,0,0),(0,0,2),'G3'); o.face((x+w,y+d,zz),(0,-d,0),(0,0,2),'G1')
        gable(o,x,y,h,w,d,9,'x',seed=83)
        a,b=o.P(x+w/2+.02,y+d,16); a=int(a);b=int(b)
    @part(2)
    def sign(o): # healer's staff with a snake, on a post by the door
        a,b=o.P(x+.13,y+.8); a=int(a);b=int(b); o.rect(a-1,b-25,2,25,'E2'); o.rect(a,b-25,1,25,'E0'); o.rect(a-1,b-27,2,2,'Y1')
        for i in range(17): o.rect(a+int(round(2.6*np.sin(i*.75)))-1,b-7-i,2,1,'G3' if np.cos(i*.75)>0 else 'G1')
        o.rect(a+2,b-25,2,2,'G4')
    @part(3)
    def bench(o): box(o,x+.42,y+.74,0,.34,.12,4,'E2','E1','E3')
    add(4,lambda:[pot(x+q,y+.83,k) for k,q in enumerate((.8,.34))])
def pot(x,y,k):
    a,b=s.P(x,y); o=s.new(); o.sprite(a-3,b-9,["..G.G.",".GgGg.","GgGGgG",".gGgg.",".TTTt.",".TTTt.","..Tt.."],dict(G='G4' if k else 'G3',g='G2' if k else 'G1',T='T3',t='T2')); finish(o)
# ------------------------------------------------ night: lit windows cut from the finished pictures
def lights(path,sleep=.3):
    im=np.array(Image.open(path).convert('RGBA')); h,w=im.shape[:2]; a=np.full((h,w),-1)
    for i,q in enumerate(RGB): a[(im[...,:3]==q).all(-1)&(im[...,3]>0)]=i
    dark=(a==IX['K']); p_=np.pad(a>=0,1); dark&=(p_[:-2,1:-1]&p_[2:,1:-1]&p_[1:-1,:-2]&p_[1:-1,2:]) if sleep<0 else True; seen=np.zeros((h,w),bool); out=np.full((h,w),-1)
    for y in range(h):
        for x in range(w):
            if not dark[y,x] or seen[y,x]: continue
            st=[(y,x)]; seen[y,x]=True; P=[]
            while st:
                p,q=st.pop(); P.append((p,q))
                for d,e in ((1,0),(-1,0),(0,1),(0,-1)):
                    r,t=p+d,q+e
                    if 0<=r<h and 0<=t<w and dark[r,t] and not seen[r,t]: seen[r,t]=True; st.append((r,t))
            ys=[p for p,_ in P]; xs=[q for _,q in P]; H=max(ys)-min(ys)+1; W=max(xs)-min(xs)+1
            edge=any(p in(0,h-1) or q in(0,w-1) or a[p-1,q]<0 or a[p+1,q]<0 or a[p,q-1]<0 or a[p,q+1]<0 for p,q in P)
            if edge or not(1<=W<=(3 if sleep<0 else 12) and 3<=H<=16) or len(P)<3 or len(P)/(W*H)<.45: continue
            if hsh(min(xs),min(ys),len(path))<sleep: continue # someone is asleep
            for p,q in P: out[p,q]=IX['Y1'] if p-min(ys)<H*.65 else IX['T4']
            for p,q in P:
                for d,e in ((1,0),(-1,0),(0,1),(0,-1)):
                    r,t=p+d,q+e
                    if out[r,t]<0 and a[r,t]>=0 and not dark[r,t] and (r+t)%2==0: out[r,t]=IX['T3']
    return out if (out>=0).any() or sleep<0 else lights(path,-1)
def torch(o,a,b,i):
    o.rect(a-1,b-20,2,20,'E2'); o.rect(a,b-20,1,20,'E0'); o.rect(a-3,b-22,7,2,'S1'); o.rect(a-2,b-20,5,1,'S0'); o.rect(a-2,b-2,5,2,'S1')
    F=[["...r...","..rT...","..rYr..",".rTYTr.",".rYSYr.","..YSY.."],["....r..","...Tr..","..rYr..",".rYYTr.",".rYSYr.","..YSY.."],["...r...","...Tr..",".rTYr..",".rYYYr.",".TYSYr.","..YSY.."],["..r....","..rTr..","..rYT..",".rTYYr.",".rYSYT.","..YSY.."]][i]
    o.sprite(a-3,b-28,F,dict(r='T2',T='T3',Y='Y1',S='S4')); o.outline()
def pool():
    """light on the ground under a torch: a plain dithered patch, no blur"""
    X=(np.arange(48)+.5-24)/24; Y=(np.arange(24)+.5-12)/12; q=X[None,:]**2+Y[:,None]**2; yy,xx=np.mgrid[0:24,0:48]; a=np.full((24,48),-1)
    a[(q<.95)&((xx+2*yy)%4==0)]=IX['E1']; a[(q<.6)&((xx+yy)%2==0)]=IX['E2']; a[(q<.2)&((xx+yy)%2==0)]=IX['E3']; write('torch-light',a,anchor=[24,12])
def weather():
    def wr(n,rows,key):
        a=np.full((len(rows),len(rows[0])),-1)
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch in key: a[j,i]=IX[key[ch]]
        write(n,a)
    wr('rain',["...W","...W","..W.","..W.","..w.",".w..",".w..","w...","w..."],dict(W='W3',w='W2'))
    wr('splash',["..W...W..","W...w...W",".Ww...wW.","..wWWWw.."],dict(W='W3',w='W2'))
    wr('snow',[".S.","SSS",".S."],dict(S='S4')); wr('snow-big',["..S..",".s.s.","S.S.S",".s.s.","..S.."],dict(S='S4',s='S3'))
def glow(k,q):
    """tents and huts have no windows: the light comes out of the doorway"""
    def f():
        @part(1)
        def g(o): pass
        x,y=(X0+.1,Y0+.1) if k==0 else (X0+M,Y0+M)
        if k==0: s.face((x+.8,y+.54,0),(0,-.28,0),(0,0,8),lambda u,v:np.where(v<.35,IX['T4'],IX['Y1']),tri=lambda u,v:v<=1-abs(2*u-1))
        else: s.face((x+.33,y+.84,0),(.19,0,0),(0,0,6),lambda u,v:np.where(v<.4,IX['T4'],IX['Y1']))
    a=grab(f); ax,ay=s.P(X0+1,Y0+1); x0,y0=int(ax)-q['anchor'][0],int(ay)-q['anchor'][1]; w,h=q['size']; return a[y0:y0+h,x0:x0+w].copy()
# ------------------------------------------------ icons 22x22
def icon(name,fn):
    o=C(22,22,0,0); fn(o); o.outline(); write(name,o.a)
def i_settings(o):
    X=o.xx+.5-11;Y=o.yy+.5-11;r=(X*X+Y*Y)**.5;t=np.arctan2(Y,X); g=(r<6.4)|((r<9.3)&(np.abs(((t/(np.pi/4))+.5)%1-.5)<.27)); o.a[g]=IX['Y0']; o.a[g&(X+Y<1)]=IX['Y1']; o.a[g&(r<5)&(r>3.8)]=IX['E1']; o.a[r<2.6]=-1
def i_faith(o):
    for i in range(7): o.rect(11-i-1,3+i,2*i+1,1,'T3' if i<6 else 'T1')
    o.rect(4,10,14,2,'S4')
    for x in (5,9,13,16): o.rect(x,12,2,6,'S4' if x<12 else 'S3')
    o.rect(3,18,16,2,'S3'); o.rect(10,6,2,2,'Y1')
def i_health(o): # mortar, pestle and a sprig of herbs
    for i in range(9): o.rect(13+i//2,9-i,2,2,'E2' if i<7 else 'E3'); 
    o.sprite(3,2,["..GG...",".GgG.G.",".GG.GGg","..GGGg.","...Gg..","....G..","....G.."],dict(G='G3',g='G1'))
    o.rect(3,9,16,2,'S4'); o.rect(4,11,14,4,'S3'); o.rect(5,15,12,2,'S3'); o.rect(7,17,8,1,'S2'); o.rect(5,18,12,2,'S4'); o.rect(13,11,5,4,'S1'); o.rect(13,15,4,2,'S1'); o.rect(13,18,4,2,'S2'); o.rect(5,12,6,1,'G2')
def i_safety(o):
    X=o.xx+.5-11;Y=o.yy+.5-10; m=(np.abs(X)<7.5)&(Y>-7)&(Y<8.5-(np.abs(X)/7.5)**2.2*6); o.a[m]=IX['R']; o.a[m&(X>1)]=IX['T0']; b=m&((np.abs(X)>5.8)|(Y<-5.4)|(Y>6.6-(np.abs(X)/7.5)**2.2*6)); o.a[b]=IX['Y1']; o.a[b&(X>1)]=IX['Y0']; o.sprite(7,6,["..YY....",".YYYY.Y.",".YYYYYY.","..YYYY..","...YY...","..Y..Y.."],dict(Y='Y1'))
def i_wealth(o):
    for k,(x,y) in enumerate(((3,14),(3,11),(3,8),(11,15),(11,12))): o.rect(x,y+1,8,3,'Y0'); o.rect(x+1,y,6,4,'Y0'); o.rect(x,y+1,8,1,'Y1'); o.rect(x+1,y,6,1,'Y1'); o.rect(x+2,y+3,4,1,'E1')
    o.rect(14,3,2,8,'Y0'); 
    for i in range(4): o.rect(12-0,3+i*2,2,1,'Y1'); o.rect(16,3+i*2,2,1,'Y1')
# ------------------------------------------------ badges: a frame 32x32 (won or not) and 15 pictures 16x16
def badge(won):
    o=C(32,32,0,0); X=o.xx+.5-16;Y=o.yy+.5-15.5;r=(X*X+Y*Y)**.5; A,B,Cc,D=('Y1','Y0','R','T0') if won else ('S2','S1','S1','S0')
    if won: # ribbon ends
        o.poly([(8,22),(14,26),(11,32),(9,29),(5,30)],'R'); o.poly([(24,22),(18,26),(21,32),(23,29),(27,30)],'T0')
    o.a[r<14]=IX[B]; o.a[(r<14)&(X+Y<0)]=IX[A]; o.a[r<11.6]=IX[D]; o.a[r<11]=IX['P3' if won else 'S1']; o.a[(r<11)&(r>9.6)&(X+Y<-3)]=IX['P1' if won else 'S0']
    for k in range(20): # laurel leaves round the rim
        t=k/20*2*np.pi; a,b=16+12.7*np.cos(t),15.5+12.7*np.sin(t); o.rect(a-1,b-1,2,2,('G3' if k%2 else 'G2') if won else ('S3' if k%2 else 'S0'))
    o.outline(); write('badge-won' if won else 'badge-locked',o.a)
BADGES=dict(
 house=["................",".......TT.......","......TTTT......",".....TTTTTt.....","....TTTTTTtt....","...TTTTTTTttt...","..TTTTTTTTtttt..","...PPPPPPPppp...","...PPEEPPPpKp...","...PPEEPPPpKp...","...PPEEPPPppp...","...PPEEPPPppp...","...SSEESSSsss...","................","................","................"],
 well=["................","...TTTTTTTTtt...","..TTTTTTTTTttt..",".TTTTTTTTTTtttt.","...E........e...","...E..EE....e...","...E..WW....e...","...E........e...","..SSSSSSSSSSss..",".SWWWWWWWWWWWs..",".SSwwwwwwwwwss..",".SSSSSSSSSssss..",".SSsSSSsSSsss...","..SSSSSSSssss...","................","................"],
 road=["................","......KSSK......","......SssS......",".....KSSSSK.....",".....SSssSS.....","....KSSssSSK....","....SSSSSSSS....","....SssSSssS....","...KSSSssSSSK...","...SSSsssSSSS...","..KSssSSSSssSK..","..SSSSSssSSSSS..","..SSssSssSssSS..",".KSSSSSSSSSSSSK.","................","................"],
 school=["................","..PPPPPPPPPPPP..",".Pp..........Pp.","..PPPPPPPPPPPP..","..PPKKKKKKPPPp..","..PPPPPPPPPPPp..","..PPKKKKPKKPPp..","..PPPPPPPPPPPp..","..PPKKKKKPPPPp..","..PPPPPPPPRRPp..","..PPPPPPPPRRPp..","..PPPPPPPPPPPP..",".Pp..........Pp.","..PPPPPPPPPPPP..","................","................"],
 bath=["................",".......Y........",".....WWWWw......","....WWWWWWw.....","...WWWWWWWww....","...WWWWWWwww....","..PPPPPPPPppp...","..PPKKPPKKppp...","..PPKKPPKKppp...","..SSSSSSSSSSSs..",".SWWwWWWwWWWWWs.",".SwWWWwWWWwWWWs.",".SSSSSSSSSSSSss.","................","................","................"],
 bread=["................","................","................","......YYYY......","....YYYYYYYy....","...YYEYYYEYYy...","..YYYEYYEYYYYy..","..YYEYYYEYYYYy..",".YYYYYYEYYYYyyy.",".YYYYYYYYYYYyyy.",".yYYYYYYYYYyyyy.","..yyyyyyyyyyyy..","...EEEEEEEEEE...","................","................","................"],
 nofire=["................",".......Rr.......","......RTr.......",".....RTTr..R....","....RRTTRrRr....","....RTTYTRRr....","...RRTYYTTRr....","...RTTYSYTRr....","...RTYYSSYRr....","....RTYSYTr.....",".....RRYRr......","..WW......WW....",".WWWW.WW.WWWW...","..WWWWWWWWWW....","....WWWWWW......","................"],
 trade=["................",".......E........",".......EYY......","...SYSYEYSY.....","...SYSYEYSYS....","...SYSYEYSYS....","....YSYEYSYS....",".....SYEYSY.....",".......E........",".EE....E....EE..",".EEEEEEEEEEEEe..","..EYYYYYYYYEe...","...EEEEEEEEe....",".WwWWwWWWwWWwWW.","..WWWwWWwWWWWw..","................"],
 star=["................",".......YY.......",".......YY.......","......YYYy......","......YYYy......",".YYYYYYYYYYYYYy.","..YYYYYYYYYYYy..","...YYYYYYYYyy...","....YYYYYYyy....","....YYYYYYyy....","...YYYYYYYYyy...","...YYYyy.YYyy...","..YYyy.....yyy..","..yy.........y..","................","................"],
 mask=["................","..RRRR..........",".RRRRRRR........",".RKKRKKRR.......",".RRRRRRRRWWWW...",".RRKKKRRWWWWWW..",".RKRRRKRWKWWKWw.","..RRRRRRWWWWWWw.","...RRRR.WWWWWWw.",".......WKWWWKWw.",".........KKKWw..","..........WWw...","................","................","................","................"],
 people=["................","....EE....EE....","...EEEE..EEEE...","...ESSE..ESSE...","....SS....SS....","...RRRr..WWWw...","..RRRRRrWWWWWw..","..RRREEEEWWWWw..","..RREEEEEEWWWw..","...REESSEEWWw...","......SS........",".....YYYy.......","....YYYYYy......","....YYYYYy......","................","................"],
 coins=["................","......YYYY......","....YYyyyyYY....","...YyYYYYYYyY...","...YyYyyYYYyY...","...YyYYyyYYyY...","....YYyyyyYY....","...yyYYYYYYyy...","...YyyyyyyyyY...","....YYYYYYYY....","...yyyyyyyyyy...","...YYyyyyyyYY...","....YYYYYYYY....","......yyyy......","................","................"],
 festival=["................","..R....Y....W...","......RR........",".Y...RTTR...R...","......TT........","....GGGGGG......","...GG....GG..Y..","..GR......RG....","..GG......GG....","..GY......YG....","..GG......GG....","...GR....RG.....","....GGGGGG......",".W....RR.....R..","...Y.R..R.......","................"],
 arena=["................","......RRRRR.....","....RRRRRRRR....","...RR.SSSS.RR...","..R..SSSSSs..R..",".....SSSSSs.....","....SSSSSSss....","....SYYYYYYs....","....SKKYKKYs....","....SKKYKKYs....","....SSYYYYss....","....SSKYKSss....","....SSKYKSs.....",".....SKYKs......","......YYy.......","................"],
 lighthouse=["................",".......YY.......","......YYYY......",".....KKKKKK.....","......KYYK......","......KKKK......",".....PPPPp......",".....PRRRr......",".....PPPPp......","....PPPPPPp.....","....PRRRRRr.....","....PPPPPPp.....","...PPPPPPPPp....","...PRRRRRRRr....","..SSSSSSSSSSs...",".WWW..WWWW..WWW."],
 circus=["................","....SSSSSSSS....","..SSRRRRRRRRSS..",".SR..........RS.",".SR..YYYYYY..RS.","SR..Y......Y..RS","SR..Y..RR..Y..RS","SR..Y.R..R.Y..RS","SR..Y..RR..Y..RS","SR..Y......Y..RS",".SR..YYYYYY..RS.",".SR..........RS.","..SSRRRRRRRRSS..","....SSSSSSSS....","................","................"],
 arch=["................","......YYYY......","..SSSSSSSSSSSS..","..SSYYYYYYYYss..","..SSSSSSSSSSss..","..RRRRRRRRRRRr..","..SSSSKKKKSSss..","..SKKSKKKKSKKs..","..SKKSKKKKSKKs..","..SKKSKKKKSKKs..","..SKKSKKKKSKKs..","..SKKSKKKKSKKs..",".SSSSSSSSSSSSss.","................","................","................"])
BKEY=dict(T='T3',t='T1',P='P3',p='P1',E='E1',e='E0',K='K',S='S4',s='S2',W='W2',w='W1',R='R',r='T0',Y='Y1',y='Y0',G='G3')
SKIN={'people':dict(S='T4')}
def emblems():
    for n,rows in BADGES.items():
        assert len(rows)==16 and all(len(r)==16 for r in rows),(n,[len(r) for r in rows],len(rows)); a=np.full((16,16),-1); K={**BKEY,**SKIN.get(n,{})}
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch!='.': a[j,i]=IX[K[ch]]
        q=C(16,16,0,0); q.a=a; q.outline(); write('emblem-'+n,q.a)
# ------------------------------------------------ postcard: drawn at a fifth of the size the ticket asks for, so it scales by whole numbers
def postcard(name,W,H,strip):
    o=C(W,H,0,0); X,Y=o.xx,o.yy; d=np.minimum(np.minimum(X,W-1-X),np.minimum(Y,H-1-Y)); o.a[:]=IX['P3']
    o.a[d==0]=IX['K']; o.a[(d>=1)&(d<3)]=IX['R']; o.a[d==3]=IX['T0']
    x0,y0,x1,y1=9,9,W-9,H-strip-6 # window
    # key pattern in the border
    band=(d>=1)&(d<3)
    for i in range(6,W-6,8): o.rect(i,1,4,1,'Y1'); o.rect(i,H-3,4,1,'Y1')
    for i in range(6,H-6,8): o.rect(1,i,1,4,'Y1'); o.rect(W-3,i,1,4,'Y1')
    o.rect(x0-2,y0-2,x1-x0+4,y1-y0+4,'E1'); o.rect(x0-1,y0-1,x1-x0+2,y1-y0+2,'K'); o.a[y0:y1,x0:x1]=-1
    for cx,cy in ((x0-2,y0-2),(x1+1,y0-2),(x0-2,y1+1),(x1+1,y1+1)): o.rect(cx-2,cy-2,5,5,'Y0'); o.rect(cx-2,cy-2,4,4,'Y1'); o.rect(cx-1,cy-1,2,2,'R')
    g=(hsh(X//2,Y,5)>.93)&(o.a==IX['P3']); o.a[g]=IX['P2']; o.rect(12,H-9,W-24-(52 if strip>40 else 44),1,'P1')
    write(name,o.a,window=[x0,y0,x1-x0,y1-y0],text=[12,y1+6,W-24-52,H-y1-17],stamp=[W-58,H-strip-14 if strip>40 else H-54],scale=5)
def stamp():
    o=C(48,48,0,0); X=o.xx+.5-24;Y=o.yy+.5-24;r=(X*X+Y*Y)**.5; k=hsh(o.xx//2,o.yy//2,3)
    m=(r<22.5)&(r>20.2)|(r<17.6)&(r>16.6); o.a[m]=IX['R']
    for i in range(40):
        t=i/40*2*np.pi
        if i%4<2: o.rect(24+18.9*np.cos(t)-.5,24+18.9*np.sin(t)-.5,1,1,'R')
    for i in range(10): o.rect(24-i-1,13+i//1*1-0,2*i+2,1,'R') if i<7 else None
    o.rect(14,20,20,2,'R')
    for x in (15,20,26,31): o.rect(x,23,2,9,'R')
    o.rect(13,33,22,2,'R'); o.rect(15,36,18,1,'R'); o.rect(23,16,2,2,'P3'); o.a[(o.a==IX['P3'])]=-1
    o.a[(k>.94)]=-1; write('postmark',o.a)
# ------------------------------------------------ app icon, one 64x64 drawing
def appart(o,ox,oy):
    R=lambda x,y,w,h,cl:o.rect(ox+x,oy+y,w,h,cl)
    for i in range(12): R(24-2*i-1,8+i,4*i+2,1,'T3' if i%3 else 'T4'); R(24+0,8+i,2*i+1,1,'T2')
    for i in range(8): R(24-2*i,12+i,4*i,1,'P3')
    R(22,14,4,4,'Y1'); R(24,14,2,4,'Y0')
    R(0,20,48,3,'S4'); R(24,20,24,3,'S3'); R(0,23,48,2,'R'); R(0,25,48,1,'T0')
    R(4,26,40,14,'T0'); R(20,28,8,12,'K'); R(21,29,6,11,'E1'); R(24,29,1,11,'E0')
    for x in (3,12,31,40): R(x-1,26,7,1,'S4'); R(x,27,5,13,'S4'); R(x+3,27,2,13,'S2'); R(x-1,39,7,2,'S3')
    R(-1,41,50,2,'S4'); R(-3,43,54,2,'S3'); R(-5,45,58,2,'S2')
def appbg(o,full):
    X,Y=o.xx,o.yy; h=o.h; o.a[:]=IX['W1']; o.a[Y<h*.28]=IX['W0']; o.a[(Y>=h*.28)&(Y<h*.31)&((X+Y)%2==0)]=IX['W0']; o.a[Y>=h*.5]=IX['W2']; o.a[(Y>=h*.47)&(Y<h*.5)&((X+Y)%2==0)]=IX['W2']
    cx,cy=o.w/2,h*.40; r=((X+.5-cx)**2+(Y+.5-cy)**2)**.5; o.a[r<h*.34]=IX['Y1']; o.a[(r>=h*.34)&(r<h*.37)&((X+Y)%2==0)]=IX['Y1']
    g=Y>h*.72+2*np.sin(X*.2); o.a[g]=IX['G2']; o.a[g&(hsh(X//2,Y,4)>.9)]=IX['G3']; o.a[g&(Y>h*.9)]=IX['G1']
def appicon():
    o=C(64,64,0,0); appbg(o,0); t=C(64,64,0,0); appart(t,8,9); t.outline(); o.over(t); d=np.minimum(np.minimum(o.xx,63-o.xx),np.minimum(o.yy,63-o.yy)); o.a[d<2]=IX['K']; o.a[d==2]=IX['Y0']; o.a[(d==2)&(o.xx+o.yy<63)]=IX['Y1']
    big=C(86,86,0,0); appbg(big,1); t=C(86,86,0,0); appart(t,19,22); t.outline(); big.over(t)
    def out(n,a,k,size): im=RGB[a]; im=np.kron(im,np.ones((k,k,1),np.uint8)); q=(im.shape[0]-size)//2; Image.fromarray(im[q:q+size,q:q+size].astype(np.uint8)).save(f'{DEST}/{n}.png')
    out('app-icon-512',o.a,8,512); out('app-icon-192',o.a,3,192); out('app-icon-maskable-512',big.a,6,512)
# ------------------------------------------------ winter: the same pictures with snow on the roofs, bare fields
GROUND={'E3':'S4','E2':'S3','E1':'S2'}
BARE=dict(wheat={**GROUND,'Y1':'S4'},vineyard={**GROUND,'G3':'S4','G2':'E1','G1':'E0','V':'E0'},vegetable={'E1':'S3','E0':'E1','G4':'S4','G3':'S4','G2':'E2','G1':'E1','T3':'E1','T4':'S4','T2':'E0','V':'E0'},olive={**GROUND,'G4':'S4','G3':'S3'})
def winterfield(name,fn):
    """bare rows under snow; the farmhouse keeps its colours and gets snow on the roof"""
    s.a[:]=-1; c.objs.clear(); fn(); own=np.zeros(s.a.shape,bool)
    own_draw=sorted(c.objs,key=lambda q:q[0]); 
    for z,f in own_draw: before=s.a.copy(); f(); own[s.a!=before]=(z in(-.5,-.2)) or (name=='vegetable' and abs(z-(X0+2.0+Y0+2.38-10))<1e-9)
    a=s.a.copy(); ys,xs=np.where(a>=0); cut=lambda q:q[ys.min():ys.max()+1,xs.min():xs.max()+1]; a=cut(a); own=cut(own); b=a.copy()
    for f_,t_ in BARE[name].items(): b[(a==IX[f_])&~own]=IX[t_]
    if name=='wheat': yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; m=(a==IX['Y0'])&~own; b[m]=np.where(hsh(xx,yy,3)>.45,IX['S3'],IX['E2'])[m]
    h=np.where(own,b,-1); capped=snowcap(h,{IX[q] for q in (('T0','T1','T2','T3','T4') if name!='vegetable' else ('E0','E1','E2','E3'))},runs=1 if name=='vegetable' else 99); return np.where(own,capped,b)
def snowcap(a,roof,flat=False,runs=99):
    h,w=a.shape; b=a.copy(); K=IX['K']
    for x in range(w):
        y=0; seen=0
        while y<h:
            # each run of roof in this column gets a cap; the first under open sky the deepest
            if a[y,x] in roof and (y==0 or a[y-1,x] not in roof):
                y1=y
                while y1<h and a[y1,x] in roof: y1+=1
                n=y1-y; above=a[y-1,x] if y else -1
                if (above in(K,-1) or flat) and n>=4 and seen<runs:
                    d=int((.52 if seen==0 else .4)*n+2.5*hsh(x//3,seen,9)-1); d=max(2,min(d,n-1,11))
                    for q in range(d):
                        last=q>=d-1; lit=x<w*.5
                        b[y+q,x]=IX['S4'] if not last and (lit or hsh(x//2,(y+q)//2,3)<.8) else IX['S3'] if not last else IX['S2']
                    seen+=1
                y=y1
            else: y+=1
    return b
def winter(path,kind):
    im=np.array(Image.open(path).convert('RGBA')); h,w=im.shape[:2]; a=np.full((h,w),-1)
    for i,q in enumerate(RGB): a[(im[...,:3]==q).all(-1)&(im[...,3]>0)]=i
    b=a.copy(); K=IX['K']; roof={IX[c] for c in (('T0','T1','T2','T3','T4','W0','W1','W2','W3') if kind!='thatch' else ('E0','E1','E2','E3'))}
    if kind=='terrace': roof={IX[c] for c in ('T2','T3')}
    if kind=='tent': roof={IX[c] for c in ('P2','P3','R')}
    if kind=='stone': roof={IX[c] for c in ('S2','S3','S4')}
    if kind=='market': roof={IX[c] for c in ('R','V','S4')}
    return snowcap(a,roof,kind=='terrace')
if __name__=='__main__':
    os.makedirs(DEST,exist_ok=True)
    for n in (1,2,3): save(f'arena-site-{n}',AN,AN,lambda:arena(n))
    save('arena',AN,AN,lambda:arena(4)); save('arena-festival',AN,AN,lambda:arena(4,crowd=True)); save('arena-damaged',AN,AN,lambda:arena(4,True))
    for ax in 'xy':
        for n in (1,2,3): save(f'aqueduct-{ax}-site-{n}',1,1,lambda:aqueduct(ax,n))
        for t,wet in (('',True),('-dry',False)): save(f'aqueduct-{ax}{t}',1,1,lambda:aqueduct(ax,4,wet)); save(f'aqueduct-{ax}-end{t}',1,1,lambda:aqend(ax,wet)); save(f'aqueduct-{ax}-wall{t}',1,1,lambda:overwall(ax,wet))
        save(f'aqueduct-{ax}-damaged',1,1,lambda:aqueduct(ax,4,False,True))
    for n,dx,dy in (('en',1,-1),('es',1,1),('wn',-1,-1),('ws',-1,1)):
        for t,wet in (('',True),('-dry',False)): save(f'aqueduct-corner-{n}{t}',1,1,lambda:corner(dx,dy,wet))
    save('aqueduct-source',1,1,source); animated('fountain',1,1,4,fountain); save('fountain-dry',1,1,lambda:fountain(0,False))
    save('small-temple',2,2,b_shrine); save('clinic',1,1,b_clinic)
    for i,n in enumerate(('small-temple','clinic')): write(n+'-damaged',damage(f'../grand/{n}',i+51),tiles=META[n]['tiles'],anchor=META[n]['anchor'])
    J=json.load(open('buildings.json')); E=json.load(open('expansion/expansion.json'))
    for n in [f'house-{k}' for k in range(8)]+[f'house-{k}{v}' for k in range(2,8) for v in 'bc']:
        q,p=(J[n],'buildings') if n in J else (E[n],'expansion'); write(f'lit-{n}',glow(int(n[-1]),q) if n in('house-0','house-1') else lights(f'{p}/{n}.png'),tiles=q['tiles'],anchor=q['anchor'])
    H1=('house-1','house-2','house-2b','house-2c')
    for n in [f'house-{k}' for k in range(8)]+[f'house-{k}{v}' for k in range(2,8) for v in 'bc']+['temple','theater','granary','warehouse-1','warehouse-2','warehouse-3','market','workshop-pottery','school','bathhouse','library','well','workshop-oil','workshop-wine','small-temple','clinic']:
        q,p=(J[n],'buildings') if n in J else (E[n],'expansion') if n in E else (META[n],'grand'); write(n+'-winter',winter(f'{p}/{n}.png','tent' if n=='house-0' else 'thatch' if n in H1 else 'terrace' if n in('house-5c','house-6c') else 'market' if n=='market' else 'roof'),tiles=q['tiles'],anchor=q['anchor'])

    for n,f in (('wheat',b_wheat),('vineyard',b_vineyard),('vegetable',b_vegetable),('olive',expansion.b_olives)):
        q=J.get('farm-'+n) or E['farm-'+n]; a=winterfield(n,f); assert [a.shape[1],a.shape[0]]==q['size'],(n,a.shape,q); write(f'farm-{n}-winter',a,tiles=[4,4],anchor=q['anchor'])
    frames('torch',4,11,32,torch); pool(); weather()
    icon('icon-settings',i_settings); icon('icon-faith',i_faith); icon('icon-health',i_health); icon('icon-safety',i_safety); icon('icon-wealth',i_wealth)
    badge(True); badge(False); emblems(); postcard('postcard-wide',320,200,34); postcard('postcard-tall',216,270,56); stamp(); appicon()
    open(f'{DEST}/grand.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
