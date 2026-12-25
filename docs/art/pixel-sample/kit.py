"""Little Rome pixel kit: palette-index canvas, 2:1 isometric faces, no smoothing."""
import numpy as np
from PIL import Image
PAL = dict(
 K='#2a1c22', T0='#5a2526',T1='#8c3828',T2='#ba5431',T3='#dc7b45',T4='#f1ab6b',
 P0='#84644f',P1='#b8966f',P2='#dfc495',P3='#f6e8c6',
 S0='#4a4756',S1='#77747f',S2='#a5a29f',S3='#cfcabb',S4='#f3eedd',
 G0='#294238',G1='#41633a',G2='#648540',G3='#86a34c',G4='#b1c266',
 W0='#1f3a5c',W1='#2c6284',W2='#4a97a6',W3='#93cfc3',
 E0='#573b30',E1='#87603f',E2='#b88f5a',E3='#dbbd80',
 Y0='#c08a26',Y1='#ecc049', R='#a52a38', V='#6c4380')
NAMES=list(PAL); IX={n:i for i,n in enumerate(NAMES)}
RGB=np.array([[int(PAL[n][i:i+2],16) for i in (1,3,5)] for n in NAMES],np.uint8)
assert len(NAMES)==32
DARK={'G4':'G2','G3':'G1','G2':'G1','G1':'G0','G0':'G0','S4':'S2','S3':'S1','S2':'S1','S1':'S0','S0':'S0',
 'E3':'E1','E2':'E1','E1':'E0','E0':'K','P3':'P1','P2':'P1','P1':'P0','P0':'E0','Y1':'Y0','Y0':'E1','W3':'W2','W2':'W1','W1':'W0','W0':'W0',
 'T4':'T2','T3':'T2','T2':'T1','T1':'T0','T0':'K','K':'K','R':'T0','V':'K'}
DK=np.array([IX[DARK[n]] for n in NAMES])
TW,TH=48,24
def hsh(a,b,s=0):
    a=np.asarray(a).astype(np.int64);b=np.asarray(b).astype(np.int64)
    h=(a*374761393+b*668265263+s*2147483647)&0xffffffff
    h=((h^(h>>13))*1274126177)&0xffffffff
    return ((h^(h>>16))&0xffff)/65536.
class C:
    def __init__(s,w,h,ox,oy):
        s.w,s.h,s.ox,s.oy=w,h,ox,oy; s.a=np.full((h,w),-1,int)
        s.yy,s.xx=np.mgrid[0:h,0:w]
    def new(s): return C(s.w,s.h,s.ox,s.oy)
    def P(s,gx,gy,z=0): return s.ox+(gx-gy)*TW/2, s.oy+(gx+gy)*TH/2-z
    def G(s):  # pixel -> ground coords
        X=(s.xx+.5-s.ox)/(TW/2); Y=(s.yy+.5-s.oy)/(TH/2); return (X+Y)/2,(Y-X)/2
    def face(s,p,du,dv,shade,tri=None):
        """parallelogram p + u*du + v*dv, u,v in 0..1; shade(U,V,x,y)->index array"""
        x0,y0=s.P(*p); xu,yu=s.P(p[0]+du[0],p[1]+du[1],p[2]+du[2]); xv,yv=s.P(p[0]+dv[0],p[1]+dv[1],p[2]+dv[2])
        a,b,c,d=xu-x0,xv-x0,yu-y0,yv-y0; D=a*d-b*c
        if abs(D)<1e-6: return
        X=s.xx+.5-x0;Y=s.yy+.5-y0
        u=(X*d-Y*b)/D; v=(Y*a-X*c)/D
        m=(u>=0)&(u<1)&(v>=0)&(v<1)
        if tri is not None: m&=tri(u,v)
        r=shade(u,v) if callable(shade) else IX[shade]
        r=np.broadcast_to(r,m.shape); m=m&(r>=0); s.a[m]=r[m]
    def poly(s,pts,col):  # screen-space polygon, crossing test at pixel centres
        m=np.zeros(s.a.shape,bool); X=s.xx+.5;Y=s.yy+.5;n=len(pts)
        for i in range(n):
            (x1,y1),(x2,y2)=pts[i],pts[(i+1)%n]
            if y1==y2: continue
            m^=((y1>Y)!=(y2>Y))&(X<(x2-x1)*(Y-y1)/(y2-y1)+x1)
        if col is None: return m
        s.a[m]=IX[col]; return m
    def px(s,x,y,c):
        x,y=int(round(x)),int(round(y))
        if 0<=x<s.w and 0<=y<s.h: s.a[y,x]=IX[c]
    def rect(s,x,y,w,h,c):
        x,y=int(round(x)),int(round(y)); s.a[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]=IX[c]
    def sprite(s,x,y,rows,key,flip=False):
        x,y=int(round(x)),int(round(y))
        for j,r in enumerate(rows):
            if flip: r=r[::-1]
            for i,ch in enumerate(r):
                if ch in key: s.px(x+i,y+j,key[ch])
    def outline(s,c='K'):
        m=s.a>=0; p=np.pad(m,1)
        n=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]
        s.a[(~m)&n]=IX[c]
    def over(s,o): m=o.a>=0; s.a[m]=o.a[m]
    def shadow(s,mask): s.a[mask]=DK[s.a[mask]]
    def img(s,k=1,bg=(0,0,0)):
        im=RGB[np.clip(s.a,0,None)].copy(); im[s.a<0]=bg
        i=Image.fromarray(im); return i.resize((s.w*k,s.h*k),Image.NEAREST)
def pick(cond_list,default):
    r=None
    for m,n in reversed(cond_list):
        r=np.where(m,IX[n],IX[default] if r is None else r)
    return r
