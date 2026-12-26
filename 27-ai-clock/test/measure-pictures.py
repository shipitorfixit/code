import cv2,numpy as np,json
from scipy.signal import find_peaks
T={'1010':(10,10),'0300':(3,0),'0630':(6,30),'0150':(1,50),'0425':(4,25),'0705':(7,5),'0840':(8,40),'1135':(11,35),'1215':(12,15),'0955':(9,55)}
out={}
for k,(h,m) in T.items():
    g=cv2.imread(f'../pictures/{k}.jpg');H=cv2.cvtColor(g,cv2.COLOR_BGR2GRAY)
    # dial centre: small grey/red cap near picture centre; found by best symmetry of radial darkness
    cx,cy=json.load(open('centres.json'))[k]
    a=np.arange(0,360,.5);r=lambda lo,hi:np.array([[H[int(round(cy-q*np.cos(np.radians(t)))),int(round(cx+q*np.sin(np.radians(t))))] for q in range(lo,hi)] for t in a]).astype(float)
    base=np.median(r(60,110));res=[]
    P=(r(30,215)<base*.62)
    pr=P[:,20:55].mean(1);pr3=np.r_[pr,pr,pr];pk,_=find_peaks(np.convolve(pr3,np.ones(3)/3,'same'),height=.6,distance=12)
    for p in pk:
        if 720<=p<1440:
            i=p-720;lo=i
            w=0
            while pr3[p+w]>.5:w+=1
            v=0
            while pr3[p-v]>.5:v+=1
            mid=(p+(w-v)/2-720)/2%360
            row=P[int(round(mid*2))%720];L=30
            for q,b in enumerate(row):
                if b:L=30+q
                elif q-(L-30)>10:break
            res.append((round(float(mid),1),'len',L,'width',round((w+v-1)/2,1)))
    print(k,'want hour',(h%12)*30+m/2,'minute',m*6,'found',res)
