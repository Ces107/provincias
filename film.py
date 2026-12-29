"""The film of cesio.es/provincias/: a finger draws Spain, the map falls on the drawing, four provinces stay outside. On a machine of GitHub: bash github.sh
   node drawing.cjs              the drawing of hand.json, judged by the game itself -> src/map.json
   python film.py voice [hear]   the sentences of words.json (Kokoro em_alex) and the sound of the finger -> work/sound.wav, work/times.json
   python film.py still [t..]    -> frames.jpg, cover.jpg
   python film.py film           -> provincias.mp4"""
import sys,os,json,math,subprocess
import numpy as np
W,H,FPS=1080,1920,30; SC=json.load(open("words.json",encoding="utf-8")); SAY=[b["say"] for b in SC["beats"]]; MAP=json.load(open("src/map.json",encoding="utf-8")); FOUR=["15","17","03","04"]; assert sorted(MAP["out"])==sorted(FOUR),MAP["out"]
s5=lambda x:(lambda t:t*t*t*(t*(6*t-15)+10))(min(max(x,0.),1.)); rp=lambda t,a,b:s5((t-a)/(b-a))
GAP=[.12,.35,.45,.5,.6]   # silence before each sentence
def times(): D=json.load(open("work/times.json")); return D["T"],D["say"],D["four"]
M=os.environ.get("MODELS",os.path.expanduser("~/.calma-video/models"))
# ---- the finger: how much of each of the three lines is drawn at the second t
LINES=[np.array(p) for p in MAP["line"]]; LINES=[np.vstack([p,p[:1]]) for p in LINES]; CUM=[np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))] for p in LINES]
def strokes(T):
    e=T[1][1]; a=e-1.55; return [(-1.1,a),(a+.28,a+.68),(a+.98,a+1.55)]
def done(i,t,T): a,b=strokes(T)[i]; u=min(1,max(0,(t-a)/(b-a))); return u+(.035*math.sin(u*2*math.pi*4)*(1-u)*u*2 if i==0 else 0)
def at(i,u): l=u*CUM[i][-1]; return np.array([np.interp(l,CUM[i],LINES[i][:,k]) for k in(0,1)])
def tip(t,T):
    S=strokes(T)
    for i,(a,b) in enumerate(S):
        if t<=b:
            if t>=a: return at(i,done(i,t,T))
            u=rp(t,S[i-1][1],a); return at(i-1,1)*(1-u)+at(i,0)*u
    return at(2,1)
LAND=lambda T:(T[2][0]+.1,T[2][0]+1.0)
def lufs(x): import pyloudnorm; return pyloudnorm.Meter(48000).integrated_loudness(x)
def limit(x,top):
    from scipy.ndimage import maximum_filter1d,gaussian_filter1d
    p=maximum_filter1d(np.abs(x).max(1),481); g=np.minimum(1,top/np.maximum(p,1e-9)); g=-maximum_filter1d(-g,481); return x*gaussian_filter1d(g,120)[:,None]
def voice():
    import soundfile as sf,scipy.signal as sg; from kokoro_onnx import Kokoro; from faster_whisper import WhisperModel; R=48000; K=Kokoro(M+"/kokoro-v1.0.onnx",M+"/voices-v1.0.bin"); X=[]
    for n,s in enumerate(SAY):
        p=K.tokenizer.phonemize(s,"es"); x,sr=K.create(p,voice="em_alex",speed=.98,lang="es",is_phonemes=True); x=sg.resample_poly(np.asarray(x,np.float32),R//sr,1); e=np.convolve(np.abs(x),np.ones(480)/480,"same"); i=np.where(e>.006)[0]; x=x[max(0,i[0]-960):i[-1]+2400].copy(); x[:240]*=np.linspace(0,1,240); x[-960:]*=np.linspace(1,0,960); X.append((x,p))
    del K; m=WhisperModel("small",device="cpu",compute_type="int8"); heard=[]
    for s,(x,p) in zip(SAY,X):
        w=[(q.word.strip(),q.start) for g in m.transcribe(sg.resample_poly(x,1,3).astype(np.float32),language="es",beam_size=5,word_timestamps=True)[0] for q in g.words]; heard.append(w); print(s,"|",p,"| heard:",w,flush=True)
    t=0; T=[]
    for (x,_),g in zip(X,GAP): t+=g; T.append([round(t,3),round(t+len(x)/R,3)]); t=T[-1][1]
    def find(n,part,or_): return round(T[n][0]+next((b for a,b in heard[n] if part in a.lower()),or_*(T[n][1]-T[n][0])),3)
    said=[find(3,"coru",.05),find(3,"iron",.3),find(3,"alic",.5),find(3,"almer",.78)]; assert said==sorted(said),said
    four=find(2,"fuera",.6); json.dump({"T":T,"say":said,"four":four},open("work/times.json","w")); E=T[4][1]+2.4; n=int(E*R); v=np.zeros(n); tt=np.arange(n)/R
    for (x,_),(a,b) in zip(X,T): i=int(a*R); v[i:i+len(x)]+=x[:n-i]
    q=np.arange(int(E*200)+2)/200; on=np.array([any(a<=t<=b for a,b in strokes(T)) for t in q]); B=np.array([tip(t,T) for t in q]); sp=np.hypot(*np.gradient(B,axis=0).T)*200*on; sp=np.interp(tt,q,np.minimum(sp/1500,1.4)); z=sg.sosfilt(sg.butter(2,(700,3200),"band",fs=R,output="sos"),np.random.default_rng(3).normal(size=n)); y=z*sp; y*=10**(-33/20)/max(1e-9,np.sqrt((y[y!=0]**2).mean()))
    k=int((LAND(T)[1]-.1)*R); u=np.arange(int(.5*R))/R; y[k:k+len(u)]+=.16*np.sin(2*np.pi*(62*u+9*(1-np.exp(-u*18))))*np.exp(-u*11)*np.minimum(1,u*400)   # the map lands
    for s in said: k=int((s-.03)*R); u=np.arange(int(.12*R))/R; y[k:k+len(u)]+=.035*np.sin(2*np.pi*520*u)*np.exp(-u*45)*np.minimum(1,u*600)
    w=np.stack([v,v],1); w*=10**((-15-lufs(w))/20); w=w+np.stack([y,y],1)
    for _ in range(4): w*=10**((-15-lufs(w))/20); w=limit(w,10**(-2.2/20))
    k=int(.4*R); w[-k:]*=np.linspace(1,0,k)[:,None]; sf.write("work/sound.wav",w,R,subtype="PCM_24"); print("times",T,"names",said,"four",four,"end",E,"words",sum(len(s.split()) for s in SAY),"LUFS",round(lufs(w),1))
def scene():
    import cv2; from PIL import Image,ImageDraw,ImageFont; cv2.setNumThreads(2); T,said,four=times(); E=T[4][1]+2.4; SEA,FAR,INK,YES,NO,WH=[np.array(c,float) for c in((15,159,220),(143,211,240),(17,17,17),(255,229,0),(229,0,125),(255,255,255))]
    P={k:[np.array(r) for r in v["r"]] for k,v in MAP["P"].items()}; C={k:np.array(v["c"]) for k,v in MAP["P"].items()}; NAME={k:v["n"] for k,v in MAP["P"].items()}; FARR=[np.array(r) for r in MAP["far"]]; far0=max(np.hypot(*(c-(760,430))) for c in C.values()); BOX=np.array([(200,1022),(688,1022),(688,1242),(200,1242)],float)
    font=lambda z,b=1:ImageFont.truetype("src/L800.ttf" if b else "src/L500.ttf",z)
    def words(L,z,gap=1.1,b=1,fill=(17,17,17,255),halo=0):   # lines in the middle, with a white edge if it is a name on the map
        F=font(z,b); w=int(max(F.getlength(s) for s in L))+2*halo+8; h=int(z*gap); im=Image.new("RGBA",(w,h*len(L)+2*halo+8),(255,255,255,0) if halo else fill[:3]+(0,)); d=ImageDraw.Draw(im)
        for i,s in enumerate(L): d.text((w/2,halo+4+h*(i+.5)),s,font=F,fill=fill,anchor="mm",stroke_width=halo,stroke_fill=(255,255,255,255))
        return np.asarray(im).astype(np.float32)
    def put(fr,a,x,y,k=1.):
        x,y=round(x),round(y); h,w=a.shape[:2]; x0,y0,x1,y1=max(0,x),max(0,y),min(W,x+w),min(H,y+h)
        if k>0 and x1>x0 and y1>y0: c=a[y0-y:y1-y,x0-x:x1-x]; m=k*c[...,3:4]/255; fr[y0:y1,x0:x1]=fr[y0:y1,x0:x1]*(1-m)+c[...,:3]*m
    Q=words(["¿Sabes dibujar","España sin mirar?"],100); R4=words(["Me he dejado fuera","4 provincias"],100); END=words(["¿Cuántas","te dejas tú?"],100); CR=words(["Mapa: IGN, CC BY 4.0"],25,b=0); g=words(["cesio.es/provincias"],88,fill=(255,229,0,255)); URL=np.zeros((g.shape[0]+44,g.shape[1]+64,4),np.float32); URL[...,:3]=INK; URL[...,3]=255; put(URL[...,:3],g,32,22)
    LBL={k:words([NAME[k]],50,halo=8) for k in FOUR}; OFF={"15":(-14,-92),"17":(-20,-66),"03":(96,34),"04":(60,62)}
    q=Image.open("src/hand.png").convert("RGBA"); a=np.asarray(q)[...,3]; y0=int(np.where(a.max(1)>200)[0][0]); x0=int(np.where(a[y0+12]>200)[0].mean()); big=Image.new("RGBA",(1200,1200)); big.paste(q,(600-x0,600-y0-6)); HAND=np.asarray(big.rotate(24,Image.BICUBIC,center=(600,600)).resize((960,960),Image.LANCZOS)).astype(np.float32)
    A,Z=(.84,-124.,440.),(.62,50.,735.)
    def cam(t): u=rp(t,T[4][0]-.35,T[4][0]+.65); return tuple(a*(1-u)+b*u for a,b in zip(A,Z))
    pt=lambda R,V:[np.round((r*V[0]+V[1:])*16).astype(np.int32) for r in R]
    def fill(fr,R,V,c): cv2.fillPoly(fr,pt(R,V),tuple(map(float,c)),cv2.LINE_AA,4)
    def ink(fr,R,V,c,w,shut=True): cv2.polylines(fr,pt(R,V),shut,tuple(map(float,c)),max(1,round(w)),cv2.LINE_AA,4)
    def land(fr,V,t):
        fill(fr,FARR,V,FAR); u=(t-LAND(T)[1]+.05)/.7; k4=rp(t,four-.05,four+.3)
        for i in range(2):   # the sea of the box of the Canary Islands goes under them
            for k,R in P.items():
                if (k in("35","38"))!=bool(i): continue
                d=np.hypot(*(C[k]-(760,430)))/far0; y=0 if k in("51","52") else s5((u-d*.75)/.25); c=WH*(1-y)+YES*y; c=c*(1-k4)+NO*k4 if k in FOUR else c; fill(fr,R,V,c); ink(fr,R,V,INK,2.6*V[0])
            if i==0: fill(fr,[BOX],V,SEA); ink(fr,[BOX],V,INK,3*V[0])
    def frame(t):
        fr=np.empty((H,W,3),np.uint8); fr[:]=SEA; V=cam(t); a,b=LAND(T)
        if t>a:
            z=1+.55*(1-rp(t,a,b)); cx,cy=790,560; V2=(V[0]*z,V[1]+cx*V[0]*(1-z),V[2]+cy*V[0]*(1-z)); k=rp(t,a,a+.4); f2=fr.copy(); land(f2,V2,t); fr=f2 if k>=1 else cv2.addWeighted(fr,1-k,f2,k,0)
        for c,w in((WH,22),(INK,12)):
            if c is WH and t<=a: continue
            for i in range(3):
                u=done(i,t,T)
                if u<=0: continue
                l=u*CUM[i][-1]; n=np.searchsorted(CUM[i],l); p=np.vstack([LINES[i][:n],at(i,u)]) if u<1 else LINES[i]
                if len(p)>1: ink(fr,[p],V,c,w*V[0]/A[0],False)
        fr=fr.astype(np.float32)
        e=strokes(T)[2][1]
        if t<e+.7: u=rp(t,e+.05,e+.7); p=tip(t,T)*V[0]+V[1:]; put(fr,HAND,p[0]-480+520*u,p[1]-480+1000*u)
        for k,s in zip(FOUR,said):
            m=rp(t,s-.12,s+.1)
            if m>0: p=C[k]*V[0]+V[1:]+np.array(OFF[k])*V[0]/A[0]; L=LBL[k]; put(fr,L,min(W-24-L.shape[1],max(24,p[0]-L.shape[1]/2)),p[1]-L.shape[0]/2,m)
        k2,k3=rp(t,four-.2,four+.15),rp(t,T[4][0]-.35,T[4][0]+.05)
        for im,k in((Q,(1-rp(t,four-.45,four-.15))),(R4,k2*(1-rp(t,T[4][0]-.65,T[4][0]-.3))),(END,k3)): put(fr,im,(W-im.shape[1])/2,205,k)
        put(fr,URL,(W-URL.shape[1])/2,470,k3); put(fr,CR,W-CR.shape[1]-24,1500,rp(t,b,b+.3)); return np.clip(fr,0,255).astype(np.uint8)
    return frame,E,T,said,four
if __name__=="__main__":
    if sys.argv[1]=="voice": voice()
    else:
        from PIL import Image; F,E,T,said,four=scene()
        if sys.argv[1]=="still":
            a,b=LAND(T); ts=[float(x) for x in sys.argv[2:]] or [0,1.6,T[1][0]+.5,T[1][1]-.9,T[1][1],a+.3,b-.15,b+.35,four+.4,said[1]+.2,said[3]+.4,E-1.5]; S=Image.new("RGB",(6*330,2*582),"white")
            for i,t in enumerate(ts[:12]): S.paste(Image.fromarray(F(t)).resize((324,576),Image.LANCZOS),(i%6*330,i//6*582))
            S.save("frames.jpg",quality=88); Image.fromarray(F(0)).save("cover.jpg",quality=92); print(ts,E)
        else:
            n=round(E*FPS); p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-i","work/sound.wav","-c:v","libx264","-preset","slow","-threads","2","-crf","16","-maxrate","3500k","-bufsize","7M","-pix_fmt","yuv420p","-vf","scale=out_color_matrix=bt709","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-c:a","aac","-b:a","128k","-movflags","+faststart","-shortest","provincias.mp4"],stdin=subprocess.PIPE)
            for i in range(n): p.stdin.write(F(i/FPS).tobytes())
            p.stdin.close(); assert p.wait()==0; print(n,"frames",os.path.getsize("provincias.mp4"))
