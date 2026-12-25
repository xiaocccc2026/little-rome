"""python3 decor.py -> ../../../assets/decor/*.png + decor.json: flower beds for four seasons, benches, paving (#111)"""
import json, os
from kit import *
DEST='../../../assets/decor'; META={}
def canvas(): return C(96,96,48,48)
def save(name,o,whole=False):
    """tile (0,0); the anchor is its bottom corner, as in buildings.json"""
    ys,xs=np.where(o.a>=0); x0,y0,x1,y1=(0,0,o.w,o.h) if whole else (xs.min(),ys.min(),xs.max()+1,ys.max()+1); a=o.a[y0:y1,x0:x1]; m=a>=0
    im=np.zeros(a.shape+(4,),np.uint8); im[m,:3]=RGB[a[m]]; im[m,3]=255; Image.fromarray(im).save(f'{DEST}/{name}.png')
    ax,ay=o.P(1,1); META[name]=dict(tiles=[1,1],size=[a.shape[1],a.shape[0]],anchor=[int(ax-x0),int(ay-y0)])
def box(o,x,y,z,w,d,h,left,right,top):
    """left: the face to the lower left, in the light; right: the one in the shade"""
    o.face((x,y+d,z),(w,0,0),(0,0,h),left); o.face((x+w,y+d,z),(0,-d,0),(0,0,h),right); o.face((x,y,z+h),(w,0,0),(0,d,0),top)
# ------------------------------------------------ flower beds
# A bush is 9 wide: leaves in the light, leaves in the shade, blossoms 'a' with a paler or darker 'b'.
FULL=['..aa.....','.daab.aa.','.ddbdaaab','daaeddabd','.aabdedd.','..eeeee..']
BUSHY=['..aa.aa..','.daabaab.','aadbddbaa','aabdaaeab','.eddaabe.','..eeeee..']
THIN=['....d....','..ad..aa.','..aae.ab.','.d.edaae.','.eedeede.','...eee...']
SEASONS=dict(
 spring=dict(rows=FULL,leaf=('G3','G0'),bloom=[('T4','T3'),('S4','Y1'),('V','R')]),
 summer=dict(rows=BUSHY,leaf=('G3','G0'),bloom=[('R','T1'),('Y1','Y0'),('S4','S2')]),
 autumn=dict(rows=THIN,leaf=('G2','G0'),bloom=[('T3','T1'),('Y1','Y0'),('V','T1')]),
 winter=None)
TWIG=['..ss..','.ssss.','gssssg','GggGgG','.GGGG.']
def bed(season):
    o=canvas(); m=.1; w=1-2*m
    stone=lambda u,v:np.where((np.floor(u*4)!=np.floor(u*4-.12))|(v<.18),IX['S2'],IX['S3'])
    shade=lambda u,v:np.where((np.floor(u*4)!=np.floor(u*4-.12))|(v<.18),IX['S0'],IX['S1'])
    snow=season=='winter'
    box(o,m,m,0,w,w,4,stone,shade,'S4')
    r=.09; soil=lambda u,v:np.where(hsh(np.floor(u*13),np.floor(v*13),4)>(.45 if snow else .72),IX['S4' if snow else 'E1'],IX['E1' if snow else 'E0'])
    o.face((m+r,m+r,4),(w-2*r,0,0),(0,w-2*r,0),soil)
    o.outline('K'); n=3; s=SEASONS[season]
    spots=sorted((i+j,i,j) for i in range(n) for j in range(n))
    for _,i,j in spots:
        a,b=o.P(m+r+(i+.5)*(w-2*r)/n,m+r+(j+.5)*(w-2*r)/n,4)
        if snow:
            if (i+j)%2==0: o.sprite(a-3,b-4,TWIG,dict(s='S4',g='G2',G='G0'),flip=(i+2*j)%3==0)
            continue
        c1,c2=s['bloom'][j]; lf,dk=s['leaf']
        o.sprite(a-4,b-4,s['rows'],dict(a=c1,b=c2,d=lf,e=dk),flip=(i+j)%2==1)
    save(f'flowers-{season}',o)
# ------------------------------------------------ benches: a plank on two marble feet
def bench(axis,snow):
    o=canvas(); L,D=.6,.24; x,y=(1-L)/2,(1-D)/2
    put=lambda a,b,z,w,d,h,*c: box(o,*((a,b) if axis=='x' else (b,a)),z,*((w,d) if axis=='x' else (d,w)),h,*c)
    for a in ((x+.04),(x+L-.15)): put(a,y+.03,0,.11,D-.06,3,'S4','S1','S3')
    grain=lambda u,v:np.where(np.abs((v if axis=='x' else u)-.5)<.12,IX['E2'],IX['E3'])
    put(x,y,3,L,D,2,'E2','E0',grain)
    if snow: put(x+.03,y+.02,5,L-.06,D-.04,2,'S3','S2','S4')
    o.outline('K'); save(f'bench-{axis}'+('-winter' if snow else ''),o)
# ------------------------------------------------ paving, painted into the ground like a street tile
def paving():
    # The grass in the joints turns white in winter, as all grass does.
    road=np.array(Image.open('../../../assets/pixel/road-15.png').convert('RGBA'))[...,3]>0
    o=C(48,24,24,0); U,V=o.G(); n=3; i,j=np.floor(U*n),np.floor(V*n); fu,fv=U*n-i,V*n-j; k=hsh(i,j,8)
    a=np.where(k>.6,IX['P3'],IX['P2']); a[(fu<.17)|(fv<.17)]=IX['P1']; mid=(i==1)&(j==1); a[mid&(fu>=.17)&(fv>=.17)]=IX['T4']
    a[((fu<.17)|(fv<.17))&(hsh(o.xx//2,o.yy,5)>.86)]=IX['G2']
    a[(a==IX['P2'])&(hsh(o.xx,o.yy,6)>.96)]=IX['P1']
    o.a=np.where(road,a,-1); save('paving',o,whole=True)
if __name__=='__main__':
    os.makedirs(DEST,exist_ok=True)
    for q in SEASONS: bed(q)
    for ax in 'xy': bench(ax,False); bench(ax,True)
    paving()
    open('decor.json','w').write('{\n'+',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k,v in META.items())+'\n}\n')
