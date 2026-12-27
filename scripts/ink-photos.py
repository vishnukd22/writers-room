# print an item photo in BID-COIN's worn ink style (keeps enough colour to know what it is)
import cv2,numpy as np
def ink(im,S=440,seed=0):
    h,w=im.shape[:2];m=min(h,w);im=im[(h-m)//2:(h-m)//2+m,(w-m)//2:(w-m)//2+m];im=cv2.resize(im,(S,S),interpolation=cv2.INTER_AREA)
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB);lab[...,0]=cv2.createCLAHE(2.2,(4,4)).apply(lab[...,0]);im=cv2.cvtColor(lab,cv2.COLOR_LAB2BGR)
    s=im
    for _ in range(3):s=cv2.bilateralFilter(s,7,45,7)
    g=cv2.cvtColor(s,cv2.COLOR_BGR2GRAY).astype(np.float32)/255;lo,hi=np.percentile(g,(2,97));g=np.clip((g-lo)/max(.15,hi-lo),0,1)
    f=s.astype(np.float32)/255;f=np.clip((f-lo)/max(.15,hi-lo),0,1);gm=f.mean(2,keepdims=True);f=np.clip(gm+(f-gm)*1.35,0,1);f=np.round(f*6)/6*.6+f*.4
    paper=np.array([194,230,246.])/255;navy=np.array([38,26,16.])/255;f=f*paper*1.03
    y,x=np.mgrid[:S,:S].astype(np.float32);p=5.2;scr=(np.cos((x+y)*.7071/p*6.283)+np.cos((x-y)*.7071/p*6.283)+2)/4
    dot=np.clip((scr-g*1.55-.02)*5,0,1)[...,None]*.85;o=f*(1-dot)+navy*dot
    gg=cv2.cvtColor(s,cv2.COLOR_BGR2GRAY).astype(np.float32);e=cv2.GaussianBlur(gg,(0,0),1.0)-.985*cv2.GaussianBlur(gg,(0,0),1.9);ed=np.clip((-e-1.5)/7,0,1)[...,None]*.9;o=o*(1-ed)+navy*ed
    r=np.random.default_rng(seed);n=cv2.GaussianBlur(r.random((S,S)).astype(np.float32),(0,0),.8);o[n>.70]=o[n>.70]*.35+paper*.65;o[n<.27]=o[n<.27]*.5+navy*.5
    return (np.clip(o,0,1)*255).astype(np.uint8)
