"""python3 monuments.py -> monuments/*.png + monuments/monuments.json: a lighthouse for the river mouth (2x2) and a great circus for the chariot races (8x4)"""
import json, os, sys
import extras
from grand import *
DEST=extras.DEST='monuments'; META=extras.META; META.clear()
# ------------------------------------------------ circus, 8x4: gates on the far left, a round end on the right
SIL={}; CW,CD=8,4; CX=6.0; CY=2.0; RO,RI=1.94,1.33; CH=22; GX=.62; SEAT=.075
def circus(stage,crowd=False,snow=False):
    """1 footings, 2 arcade and gates begun, 3 seats, no spina yet, 4 finished"""
    top_={1:3,2:13,3:CH,4:CH}[stage]
    def rad(u,v): return abs(v-CY) if u<=CX else ((u-CX)**2+(v-CY)**2)**.5
    def along(u,v):
        """tiles along the ring, from the near straight round the end to the far one"""
        if u>CX: return -(np.pi/2-np.arctan2(v-CY,u-CX))*RO
        return CX-u if v>CY else -np.pi*RO-CX+u
    def zone(u,v):
        if u<.08: return None
        if u<GX: return 'tower' if .06<=v<.68 or 3.32<=v<3.94 else 'gate' if .68<=v<3.32 else None
        r=rad(u,v); return None if r>RO else 'sand' if r<RI else 'stand'
    def H(u,v):
        q=zone(u,v)
        if q is None: return None
        if q=='sand': return 1
        if q=='tower':
            h={1:3,2:15,3:24,4:27}[stage]
            if stage==4:
                c=max(abs(u-.35),abs(v-(.37 if v<2 else 3.63))); return h+max(0,int((.31-c)*34))
            return h
        if q=='gate': return {1:3,2:9,3:15,4:17}[stage] if stage>1 or min(abs(u-.1),abs(u-GX+.05))<.09 or int(v*3)%2==0 else 1
        r=rad(u,v)
        if r>RO-.11: return top_ if stage!=2 or hsh(int(along(u,v)*5+90),int(v>CY),5)>.25 else 11
        if stage==1: return 3 if r<RI+.1 or (along(u,v)*2.4)%1<.2 else 1
        seat=5+(CH-7)*np.floor((r-RI)/SEAT)*SEAT/(RO-.11-RI)
        return int(min(seat,{2:4+3*(int(r*14)%2),3:CH if hsh(int((along(u,v)+20)*1.3),int(v>CY),6)>.3 else 11,4:CH}[stage]))
    def aisle(u,v): return abs(((along(u,v)+20)%.86)-.43)<.035
    def top(u,v,h):
        q=zone(u,v); r=rad(u,v)
        if q=='sand':
            k=hsh(int(u*24),int(v*24),2)
            if snow: return 'S3' if k<.16 else 'E3' if hsh(int(u*5),int(v*9),7)>.86 and k>.5 else 'S4'
            if stage<3: return 'E2' if k>.2 else 'E1'
            lane=abs((r/.17)%1-.5)<.09 and hsh(int(u*9),int(v*24),6)>.45 and u>1.1 # wheel tracks
            return 'E2' if lane or k<.1 else 'E3'
        if q=='tower':
            if stage<4: return 'S4'
            c=(u-.35)-(v-(.37 if v<2 else 3.63))
            if snow and h>29: return 'S4' if c<0 else 'S3'
            return ('T3' if c<0 else 'T1') if int((h-27)/2)%2 else ('T2' if c<0 else 'T0')
        if q=='gate' and snow and stage==4 and hsh(int(u*9),int(v*7),3)<.85: return 'S4'
        if q=='gate': return ('S4' if u<.16 or u>GX-.08 else ('T3' if int(v*18)%3 else 'T1')) if stage==4 else 'S3'
        if r>RO-.11: return 'S4'
        if stage==1: return 'S4' if h==3 else ('E2' if hsh(int(u*24),int(v*24),3)>.2 else 'E1')
        if stage>2 and aisle(u,v): return 'S1'
        w=((r-RI)/SEAT)%1; k=int((r-RI)/SEAT); a=int((along(u,v)+20)*17)
        if crowd and w>=.35 and hsh(a,k,9+int(v>CY))>.4: return ['R','Y1','S4','W2','V','T3','E0'][int(7*hsh(a,k,10+int(v>CY)))%7]
        if snow and hsh(a//5,k,4)<.6: return 'S4'
        return 'S4' if w<.5 else 'S3'
    def side(u,v,z,h):
        q=zone(u,v); r=rad(u,v)
        if q=='sand': return 'E1'
        if q in('tower','gate'):
            right=(u>GX-.03) if q=='gate' else (u>GX-.03 and not((v>3.9))) # the face towards the track is in the shade
            A,B,D=('S3','S2','S1') if right else ('S4','S3','S2')
            if q=='gate':
                if stage<3: return B if (z+int(v*24)//6)%4 else D
                seg=((v-.68)/2.64*8)%1
                if z>=15: return A
                if z==14: return D
                if .17<seg<.83 and z<11.5-10*max(0,abs(seg-.5)-.14): return 'E1' if z<8 and int(v*24)%2 else 'E0' if z<8 else 'K'
                return A if seg<.1 or seg>.9 else B
            if stage==4 and z>=27: return 'T1' if right else 'T2'
            w=(v-(.06 if v<2 else 3.32))/.62 if right else (u-.08)/.54
            if stage>2 and (z in(23,24)): return A
            if stage>2 and .32<w<.68 and 14<z<21-6*max(0,abs(w-.5)-.1): return 'K'
            if stage>1 and .3<w<.7 and z<9-7*max(0,abs(w-.5)-.1): return 'K'
            return D if z==12 else A if w<.12 else B
        if stage==1: return 'S2' if v>CY else 'S1'
        if r<RO-.06:
            if r<RI+.08 and z<6: return 'R' if 1<z<5 and stage==4 else 'S1'
            return 'S2' if z>h-3 else 'S1'
        n=np.pi/2 if u<=CX and v>CY else -np.pi/2 if u<=CX else np.arctan2(v-CY,u-CX); d=np.cos(n-2.1); lit=0 if d>.35 else 1 if d>-.35 else 2
        A,B,D=(('S4','S3','S2'),('S3','S2','S1'),('S2','S1','S0'))[lit]; seg=((along(u,v)+20)/.375)%1
        if z>=CH-1 or z==12: return A
        if z==11: return D
        if .2<seg<.8 and z<9.6-9*max(0,abs(seg-.5)-.12): return 'K' if z else D
        if 14<=z<=17 and .36<seg<.66: return 'K'
        if z==13: return B
        return A if seg<.12 or seg>.9 else B
    @part(-5)
    def ground(o):
        u,v=gx-X0,gy-Y0; m=((u>.02)&(u<=CX)&(np.abs(v-CY)<1.98))|((u>CX)&((u-CX)**2+(v-CY)**2<1.98**2)); k=hsh(np.floor(gx*24),np.floor(gy*24),3)>.8
        o.a[m]=(np.where(k,IX['S1'],IX['S2']) if stage==4 else np.where(k,IX['E1'],IX['E2']))[m]
    # Everything on the sand must be drawn before the near stand: two halves.
    def half(near):
        def H_(u,v):
            q=zone(u,v); f=(v>CY and q=='stand') or (q=='tower' and v>CY) or (u>CX and q=='stand' and (u-CX)+(v-CY)>0)
            return H(u,v) if f==near else None
        return lambda o:hts(o,X0,Y0,CW,CD,H_,top,side,60)
    far=s.new(); half(False)(far)
    def back(): o=s.new(); o.a[:]=far.a; finish(o)
    def front(): # no dark line where the two halves of the ring meet
        o=s.new(); half(True)(o); m=o.a>=0; o.outline(); seam=np.zeros(m.shape,bool)
        for u,v in ((CX+1.4,CY-1.4),(.35,.0)):
            a,b=s.P(X0+u,Y0+v); seam|=(np.abs(s.xx-a)<16)&(np.abs(s.yy-b+10)<34)
        o.a[seam&~m&(far.a>=0)&~sand]=-1; s.over(o)
    west=s.new(); hts(west,X0,Y0,CW,CD,lambda u,v:H(u,v) if u<CW/2 else None,top,side,60); SIL['west']=west
    SIL['east']=east=s.new(); hts(east,X0,Y0,CW,CD,lambda u,v:H(u,v) if u>=CW/2 else None,top,side,60)
    sn=s.new(); hts(sn,X0,Y0,CW,CD,lambda u,v:1 if zone(u,v)=='sand' else None,top,side,60); sand=sn.a>=0
    add(1,back); add(30,front)
    if stage==4:
        spina(); box_of_honour(snow)
        if not snow: teams()
    if stage==4: add(40,lambda:[flag(X0+.35,Y0+q,33,'R') for q in (.37,3.63)]); add(1.5,lambda:[flag(X0+x,Y0+.1,CH-1,col) for x,col in ((1.7,'R'),(5.8,'R'))])
    if stage in(2,3): scaffold(top_)
    if stage<4: add(45,lambda:(marble(X0+2.0,Y0+CD-.02),marble(X0+2.4,Y0+CD+.02),marble(X0+2.2,Y0+CD,7),crate(X0+5.2,Y0+CD+.02)))
    if stage==3: add(8,lambda:(marble(X0+2.6,Y0+CY),marble(X0+3.0,Y0+CY),marble(X0+4.6,Y0+CY),crate(X0+3.8,Y0+CY)))
def circus_parts(name,fn):
    """the whole picture, and the same cut in two 4x4 halves: a long building in one piece cannot be sorted against its neighbours"""
    save(name,CW,CD,fn); a=s.a.copy(); e=SIL['east'].a>=0; near=e.copy()
    for d in range(2): p=np.pad(near,1); near=p[1:-1,1:-1]|p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]
    west=SIL['west'].a>=0; east=e|(~west&(near|(s.xx>s.P(X0+4.2,Y0)[0])))
    for half,m,w in (('west',~east,4),('east',east,8)):
        b,x0,y0=crop(np.where(m,a,-1)); ax,ay=s.P(X0+w,Y0+CD); write(f'{name}-{half}',b,tiles=[4,4],anchor=[int(ax-x0),int(ay-y0)])
def scaffold(top):
    @part(35)
    def scaf(o):
        hh=top+8; pts=[(X0+x,Y0+CD+.0) for x in np.arange(3.0,6.01,.5)]
        for k,(q,r) in enumerate(pts):
            a,b=o.P(q,r); o.rect(a-1,b-hh,2,hh,'E2'); o.rect(a,b-hh,1,hh,'E0')
            if k<len(pts)-1:
                e,g=o.P(*pts[k+1])
                for z in range(9,hh,10):
                    for w in np.linspace(0,1,30): o.rect(a+(e-a)*w,b+(g-b)*w-z,1,2,'E3')
def spina():
    x,w=X0+1.75,4.1; y=Y0+CY-.13
    @part(5)
    def wall(o):
        box(o,x,y,1,w,.26,5,lambda u,v:np.where(np.floor(v*5)>=4,IX['S4'],np.where(np.floor(u*w*24)%8==0,IX['S1'],np.where((np.floor(u*w*24)%8>2)&(np.floor(u*w*24)%8<6)&(np.floor(v*5)>0)&(np.floor(v*5)<4),IX['T1'],IX['S3']))),'S1','S4')
    def metae(X):
        def f():
            for d,e in ((0,-.14),(-.09,.03),(.09,.03)):
                a,b=s.P(X+d,Y0+CY+e,1); a=int(a);b=int(b); o=s.new()
                for i in range(15): k=max(0,2-i//5); o.rect(a-k,b-i-1,2*k+1,1,'Y1' if i<13 else 'S4'); o.px(a+k,b-i-1,'Y0')
                o.rect(a-2,b-5,5,1,'R'); o.rect(a-1,b-10,3,1,'R'); finish(o)
        return f
    add(4.6,metae(x-.22)); add(9,metae(x+w+.22))
    def obelisk():
        a,b=s.P(x+w/2,Y0+CY,6); a=int(a);b=int(b); o=s.new(); o.rect(a-4,b-4,9,5,'S3'); o.rect(a+1,b-4,4,5,'S1'); o.rect(a-4,b-5,9,1,'S4')
        for i in range(36):
            k=3 if i<14 else 2 if i<30 else 1; o.rect(a-k,b-6-i,k+1,1,'T4'); o.rect(a+1,b-6-i,k,1,'T2')
            if i%4==1 and i<30: o.px(a-1,b-6-i,'T2')
        o.rect(a-1,b-44,2,2,'Y1'); o.px(a,b-45,'Y1'); finish(o)
    add(6,obelisk)
    def small():
        for u,kind in ((.45,'eggs'),(1.05,'statue'),(3.0,'statue'),(3.65,'dolphin')):
            a,b=s.P(x+u,Y0+CY,6); a=int(a);b=int(b); o=s.new()
            if kind=='statue': o.rect(a-2,b-3,5,4,'S2'); o.sprite(a-2,b-13,["Y....","Y.YY.","Y.Yy.",".YYYy",".YYyy","..Yyy","..Yy.",".YYyy",".Y.y.",".Y.y."],dict(Y='Y1',y='Y0'))
            else:
                o.rect(a-5,b-9,1,9,'S3'); o.rect(a+5,b-4,1,9,'S2')
                for i in range(11): o.rect(a-5+i,b-10+i//2,1,2,'S4')
                for i in range(0,11,3):
                    o.rect(a-5+i,b-13+i//2,2,3,'S4' if kind=='eggs' else 'W2'); 
                    if kind=='dolphin': o.px(a-6+i,b-14+i//2,'W2')
            finish(o)
    add(7,small)
def box_of_honour(snow=False):
    x,y=X0+3.35,Y0+.2
    @part(1.6)
    def f(o):
        box(o,x,y,6,1.0,.5,9,lambda u,v:np.where(np.floor(u*24)%6<2,IX['S4'],np.where(v<.45,IX['S2'],IX['K'])),'S1','S2')
        o.face((x-.05,y+.56,15),(1.1,0,0),(0,0,3),lambda u,v:np.where(v<.34,np.where(np.floor(u*26)%2==0,IX['Y1'],IX['V']),IX['V'])); o.face((x+1.05,y+.56,15),(0,-.62,0),(0,0,3),'T0'); 
        o.face((x-.05,y+.56,18),(1.1,0,0),(0,-.62,6),lambda u,v:np.where(snow&(v>.3+.25*hsh(np.floor(u*9),0,2)),IX['S4'],np.where(np.floor(u*26)%6<1,IX['Y1'],np.where(v>.85,IX['Y0'],IX['V']))))
    add(1.7,lambda:[flag(x+.5,y-.02,23,'V')])
HORSE=["........h..",".......hhm.",".......hhhh",".hhhhhmhhk.","mhhhhhhhh..","m.hHHHhhh..","..H.h..H.h.",".H...h..H.h"]
CAR=["..kk...","..ss...",".cccss.",".ccc...","CCCCCC.","CcCCDC.",".CCCDD.","..ww...",".wKKw..","..ww..."]
def teams():
    """two horses and a light car, down the near side and back up the far one"""
    def one(x,y,col,dk,h1,h2,back,d):
        def f():
            a,b=s.P(X0+x,Y0+y,1); a=int(a);b=int(b); g=-1 if back else 1
            def spr(rows,dx,dy,key): o=s.new(); w=len(rows[0]); o.sprite(a+g*dx-w//2,b+dy-len(rows),rows,key,back); finish(o)
            hk=lambda h:dict(h=h[0],H=h[1],m=h[2],k='K'); ck=dict(k='E0',s='T4',c=col,C=col,D=dk,w='Y1',K='E0')
            first=[(HORSE,9,2,hk(h1)),(HORSE,5,5,hk(h2))]; car=[(CAR,-6,0,ck)]
            if back: first=[(HORSE,9,-6,hk(h1)),(HORSE,6,-3,hk(h2))]; car=[(CAR,-6,1,ck)]
            for q in (first+car if back else car+first): spr(*q)
            for i in range(6):
                if hsh(i,int(x*9),4)>.3: s.px(a-g*(12+i*2),b-1+g*-(i//1)*1 - int(2*hsh(i,int(x*7),5)),'P3')
        add(d,f)
    one(3.0,1.12,'W1','W0',('E2','E1','E0'),('E3','E2','E0'),True,3); one(5.15,1.2,'R','T0',('S4','S2','S1'),('S3','S2','S1'),True,3.1)
    one(2.35,2.66,'G3','G1',('E1','E0','K'),('E2','E1','E0'),False,10); one(4.5,2.72,'S4','S2',('T2','T1','T0'),('T3','T2','T0'),False,10.1)
# ------------------------------------------------ lighthouse, 2x2: a stepped tower on a stone quay
T1,T2,T3=.50,.38,.29; Z0,Z1,Z2,Z3=7,50,75,93
def masonry(w,h,lit,seed,win=(),door=None,st=('S4','S3','S2')):
    A,B,D=st if lit else (st[1],st[2],'S1')
    def f(u,v):
        U=np.floor(u*w*24); z=np.floor(v*h); row=np.floor(z/5); r=np.where((z%5==0)|((U+4*(row%2))%8==0),IX[D],IX[B]); r=np.where((r==IX[B])&(hsh((U+4*(row%2))//8,row,seed)>.62),IX[A],r)
        r=np.where(z>=h-2,IX[A],r); r=np.where(z==h-3,IX[D],r)
        if lit: r=np.where(U==0,IX[A],r)
        for a,b,c_,e in win:
            m=(U>=a)&(U<a+c_)&(z>=b)&(z<b+e)&~((z==b+e-1)&((U==a)|(U==a+c_-1))&(c_>2)); rim=(U>=a-1)&(U<a+c_+1)&(z>=b-1)&(z<b+e+1); r=np.where(rim,IX[A],r); r=np.where(m,IX['K'],r)
        if door:
            a,c_,e=door; m=(U>=a)&(U<a+c_)&(z<e-np.maximum(0,np.abs(U-a-(c_-1)/2)-1.2)); rim=(U>=a-1)&(U<a+c_+1)&(z<e+1); r=np.where(rim,IX[A],r); r=np.where(m,np.where((U-a)%3==1,IX['E1'],IX['E0']),r)
        return r
    return f
def lighthouse(stage=4,snow=False):
    c0=1.0
    @part(-1)
    def quay(o):
        x,y,w=X0+.06,Y0+.06,1.88
        box(o,x,y,0,w,w,Z0,masonry(w,Z0,True,3,st=('S3','S2','S1')),masonry(w,Z0,False,4,st=('S2','S1','S0')),lambda u,v:np.where(snow&(hsh(np.floor(u*45)//3,np.floor(v*45)//2,8)<.86),IX['S4'],np.where((np.floor(u*45)%9==0)|(np.floor(v*45)%9==0),IX['S2'],np.where(hsh(np.floor(u*45)//9,np.floor(v*45)//9,3)>.7,IX['S4'],IX['S3']))))
        for e in (.14,.5,.86): # mooring rings
            a,b=o.P(x+w*e,y+w,3); o.rect(a-1,b-1,2,2,'K')
        for k in range(3): box(o,X0+.8,Y0+1.5+k*.09,Z0,.42,.09,3-k,'S4','S1','S4') # steps to the door
    H=lambda z:z if stage==4 else min(z,{1:Z0+8,2:Z0+27,3:Z1+12}[stage])
    def tier(o,r,z0,z1,win,door,seed):
        h=H(z1)-z0
        if h<=0: return
        x=X0+c0-r; y=Y0+c0-r; w=2*r; full=z1-z0
        cut=lambda f:(lambda u,v:f(u,v*h/full))
        o.face((x,y+w,z0),(w,0,0),(0,0,h),cut(masonry(w,full,True,seed,win,door))); o.face((x+w,y+w,z0),(0,-w,0),(0,0,h),cut(masonry(w,full,False,seed+1,win))); o.face((x,y,z0+h),(w,0,0),(0,w,0),'S3' if stage==4 else 'P1')
        if h==full: # a cornice
            q=.05; o.face((x-q,y+w+q,z1-1),(w+2*q,0,0),(0,0,3),'S4'); o.face((x+w+q,y+w+q,z1-1),(0,-w-2*q,0),(0,0,3),'S2'); o.face((x-q,y-q,z1+2),(w+2*q,0,0),(0,w+2*q,0),'S4')
            o.face((x-q,y+w+q,z1-2),(w+2*q,0,0),(0,0,1),'S1'); o.face((x+w+q,y+w+q,z1-2),(0,-w-2*q,0),(0,0,1),'S0')
    @part(1)
    def t1(o):
        L=int(T1*48); tier(o,T1,Z0,Z1,[(L//2-1,20,3,6),(L//2-1,31,3,6)],(L//2-3,6,12),21)
        if stage==4: # a painted band
            for f_,d_,c_ in (((X0+c0-T1,Y0+c0+T1,Z1-6),(2*T1,0,0),'T2'),((X0+c0+T1,Y0+c0+T1,Z1-6),(0,-2*T1,0),'T1')): o.face(f_,d_,(0,0,2),c_)
    if stage>2:
        @part(2)
        def t2(o): L=int(T2*48); tier(o,T2,Z1+2,Z2,[(L//2-1,8,3,7)],None,31)
    if stage==4:
        @part(3)
        def t3(o): # the lantern: four pillars, open on all sides, a bowl inside
            z=Z2+2; r=T3; x,y,w=X0+c0-r,Y0+c0-r,2*r; o.face((x,y,z),(w,0,0),(0,w,0),'S1')
            for p,q in ((0,0),(w-.07,0),(0,w-.07)): box(o,x+p,y+q,z,.07,.07,Z3-z,'S4','S1','S4')
            a,b=o.P(X0+c0,Y0+c0,z); a=int(a);b=int(b); o.rect(a-3,b-5,7,3,'Y0'); o.rect(a-3,b-5,4,1,'Y1'); o.rect(a-1,b-2,3,3,'E1'); o.rect(a-2,b-6,5,1,'E0')
            box(o,x+w-.07,y+w-.07,z,.07,.07,Z3-z,'S4','S1','S4')
            o.face((x,y+w,z),(w,0,0),(0,0,3),'S3'); o.face((x+w,y+w,z),(0,-w,0),(0,0,3),'S1') # a low wall round the fire
        @part(4)
        def roof(o):
            r=T3+.06; x,y,w=X0+c0-r,Y0+c0-r,2*r; box(o,x,y,Z3,w,w,2,'S4','S2','S4'); a,b=o.P(X0+c0,Y0+c0,Z3+2+9)
            L_=o.P(x,y+w,Z3+2); M_=o.P(x+w,y+w,Z3+2); R_=o.P(x+w,y,Z3+2); o.poly([L_,M_,(a,b)],'S4' if snow else 'T3'); o.poly([M_,R_,(a,b)],'S3' if snow else 'T1')
            for i in ((.0,.12) if snow else (.35,.68)): 
                for t in np.linspace(0,1,20): p=L_[0]+(a-L_[0])*i+((M_[0]+(a-M_[0])*i)-(L_[0]+(a-L_[0])*i))*t; q=L_[1]+(b-L_[1])*i+((M_[1]+(b-M_[1])*i)-(L_[1]+(b-L_[1])*i))*t; o.px(p,q,'T2')
            o.rect(a-1,b-4,2,4,'Y1'); o.rect(a,b-4,1,4,'Y0')
        add(5,lambda:(crate(X0+.3,Y0+1.72,Z0),sack(X0+.52,Y0+1.8,Z0),crate(X0+1.75,Y0+.5,Z0)))
    else:
        @part(6)
        def scaf(o):
            hh=H(Z3)+7; pts=[(X0+c0-.62,Y0+c0+.62),(X0+c0,Y0+c0+.62),(X0+c0+.62,Y0+c0+.62),(X0+c0+.62,Y0+c0),(X0+c0+.62,Y0+c0-.62)]
            for k,(q,r) in enumerate(pts):
                a,b=o.P(q,r,Z0); o.rect(a-1,b-hh+Z0,2,hh-Z0,'E2'); o.rect(a,b-hh+Z0,1,hh-Z0,'E0')
                if k<4:
                    e,g=o.P(*pts[k+1],Z0)
                    for z in range(9,hh-Z0,11):
                        for w in np.linspace(0,1,24): o.rect(a+(e-a)*w,b+(g-b)*w-z,1,2,'E3' if k<2 else 'E1')
        add(7,lambda:(marble(X0+.35,Y0+1.7,Z0),marble(X0+1.7,Y0+.4,Z0),marble(X0+1.7,Y0+.4,Z0+7)))
def beacon(o,a,b,i):
    F=[["....r....","....rT...","..r.TT...","..rTYTr..",".rTYYYT..",".rYYSYTr.",".TYSSSYT.","..YSSSY.."],
       ["...r.....","...Tr....","...TT.r..","..rTYTr..","..TYYYTr.",".rTYSYYr.",".TYSSSYT.","..YSSSY.."],
       ["....r....","...rT....","..rTT....","..TYYTr..",".rTYYYT..",".rYYSYTr.",".TYSSSYT.","..YSSSY.."],
       [".....r...","....Tr...",".r..TT...","..rTYYr..","..TYYYTr.",".rTYSYYr.",".TYSSSYT.","..YSSSY.."]][i]
    o.sprite(a-4,b-9,F,dict(r='T2',T='T3',Y='Y1',S='S4'))
def halo():
    """light round the lantern at night: a plain dithered patch, no blur"""
    n=72; X=(np.arange(n)+.5-n/2)/(n/2); q=X[None,:]**2+(X[:,None])**2; yy,xx=np.mgrid[0:n,0:n]; a=np.full((n,n),-1)
    a[(q<.95)&((xx+2*yy)%5==0)]=IX['Y0']; a[(q<.5)&((xx+2*yy)%4==0)]=IX['Y1']; a[(q<.16)&((xx+yy)%2==0)]=IX['Y1']; write('lighthouse-halo',a,anchor=[n//2,n//2])
if __name__=='__main__':
    os.makedirs(DEST,exist_ok=True); only=sys.argv[1:]
    if not only or 'l' in only:
        for n in (1,2,3): save(f'lighthouse-site-{n}',2,2,lambda:lighthouse(n))
        save('lighthouse',2,2,lighthouse); save('lighthouse-winter',2,2,lambda:lighthouse(4,True)); q=META['lighthouse']; L_=lights(f'{DEST}/lighthouse.png',0); L_[:,np.abs(np.arange(L_.shape[1])-q['anchor'][0])>25]=-1; write('lit-lighthouse',L_,tiles=[2,2],anchor=q['anchor']); frames('lighthouse-fire',4,9,9,beacon); halo()
    if not only or 'c' in only:
        for n in (1,2,3): circus_parts(f'circus-site-{n}',lambda:circus(n))
        circus_parts('circus',lambda:circus(4)); circus_parts('circus-festival',lambda:circus(4,True)); circus_parts('circus-winter',lambda:circus(4,snow=True))
    open(f'{DEST}/monuments.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
