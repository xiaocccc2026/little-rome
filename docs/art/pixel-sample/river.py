"""python3 river.py -> assets/critters/{fisher,duck,drake,glint,wake}.png: a fishing boat, ducks, sun on the water and the wake of a ship (#101). Frames side by side."""
import numpy as np
from critters import frame, sheet

def boat(oar, arm, net):
    """The boat lies along the x axis of the map and looks the same from both ends. The middle of the hull is at 30, 26."""
    w,h=60,44; cx,cy=30,26; a=np.full((h,w),'',dtype=object); L,W=17,5.5
    def inside(px,py,l,b):
        dx,dy=px+.5-cx,py+.5-cy; along=(dx+2*dy)/2; across=(2*dy-dx)/2
        return abs(along)<l and abs(across)<b*(1-(along/l)**2)**.7, along, across
    for z in range(6,-1,-1):
        for y in range(h):
            for x in range(w):
                ok,along,across=inside(x,y-z+3,L-(6-(6-z))*0-max(0,z-3)*.9,W-max(0,z-3)*.6)
                if ok: a[y,x]='E0' if z>4 else 'E1' if across<0 or along<-L*.6 else 'E1' if z>2 else 'E2'
    for y in range(h):
        for x in range(w):
            ok,along,across=inside(x,y+3,L,W)
            if ok:
                rim=not inside(x,y+3,L-2.5,W-1.6)[0]
                a[y,x]='E3' if rim and across<0 else 'E2' if rim else 'E0' if across<-1 else 'E1'
                if not rim and abs(along)>9.5: a[y,x]='E2'   # a thwart at each end
    def put(x0,y0,rows,c):
        for j,r in enumerate(rows):
            for i,v in enumerate(r):
                if v!='.': a[y0+j,x0+i]=c[v]
    full=a!=''; near=np.zeros_like(full)
    near[1:]|=full[:-1]; near[:-1]|=full[1:]; near[:,1:]|=full[:,:-1]; near[:,:-1]|=full[:,1:]
    a[near&~full]='K'
    c=dict(h='P2',H='P1',s='T4',q='T3',c='S4',C='S2',b='R',k='K')
    up=["..kkkk..",".khhhhk.","khhhhhHk",".kssqkk.",".kccCk..","kcccCCk.","kcbbbCk.",".kccCCk."]
    put(26,10,up,c)
    if arm=='row':
        for i in range(17):                                   # one oar over the near side
            x=28-i+oar*2; y=17+(i*(9+oar))//12
            if 0<=x<w and y<h: a[y,x]='E3' if i<13 else 'E2'
        put(24,16,["ss"],c)
    if arm=='throw': put(33,12,["..s",".sk","ck."],c); put(23,12,["s..","ks.",".kc"],c)
    if arm=='pull': put(33,16,["css","kk."],c)
    if net:                                                    # on the far side, where nothing hides it
        nx,ny,r=net
        for y in range(h):
            for x in range(w):
                q=((x-nx)/r)**2+((y-ny)/(r/2))**2
                if q<1 and (a[y,x]=='' or r<5):
                    if q>.62: a[y,x]='S4' if (x+y)%2 else 'P2'
                    elif (x+y)%3==0 and (x-y)%3==0: a[y,x]='S3'
        if r>=6:
            for x in range(36,int(nx-r)): a[15+(x-36)*(ny-15)//max(1,int(nx-r)-36),x]='P2'
    return a
sheet('fisher',[boat(0,'row',None),boat(1,'row',None),boat(2,'row',None),boat(1,'row',None),
                boat(0,'throw',(42,8,5)),boat(0,'pull',(50,14,8)),boat(0,'pull',(49,15,6.5)),boat(0,'pull',(40,16,4))])
D=["....gg..","...ggEY.","b...wY..","bbssBB..",".bsssBB.","..bbbb.."]
D2=["........","....gg..","b..ggEY.","bbsswY..",".bsssBB.","..bbbb.."]
DOWN=["b.......","bb......",".bss....",".sssBg..","..bbbgg."]
for n,c in dict(drake=dict(g='G1',E='K',Y='Y1',w='S4',b='S1',s='S3',B='E1'),duck=dict(g='E2',E='K',Y='Y0',w='E3',b='E1',s='E3',B='E2')).items():
    fr=[frame(f,c,14,10) for f in (D,D2,DOWN)]
    for i,f in enumerate(fr):                                 # a ring on the water
        for x in range(1,13):
            if f[9,x]=='' and (x+i)%3: f[9,x]='W3'
    sheet(n,fr)
def glint(rows):
    a=np.full((5,11),'',dtype=object)
    for j,r in enumerate(rows):
        for i,v in enumerate(r):
            if v!='.': a[j,i]=dict(a='W3',b='S4')[v]
    return a
sheet('glint',[glint(r) for r in ([],["","","....aba...."],["","....bbb....",".abbbbbbba.","....bbb...."],["....b.b....","...bbbbb...","bbbbbbbbbbb","...bbbbb...","....b.b...."],["","...bbb.....",".abbbbbbba.",".....bbb..."],["","","..aba..aba."])])
def wake(t):
    """Foam behind a ship under way towards the lower right; turned half round for one that leaves."""
    w,h=132,72; a=np.full((h,w),'',dtype=object); cx,cy=126,62
    for y in range(h):
        for x in range(w):
            dx,dy=x-cx,y-cy; back=-(dx+2*dy)/2; side=(2*dy-dx)/2
            if not 0<back<60: continue
            spread=5+back*.17; wave=(back+t*3)%12
            if abs(abs(side)-spread)<1.3 and wave<9-back*.1: a[y,x]='S4' if back<34 else 'W3'
            elif abs(side)<spread-2 and wave<3 and back<44 and (x//3+y)%2==0: a[y,x]='W3'
    return a
sheet('wake',[wake(t) for t in range(4)])
