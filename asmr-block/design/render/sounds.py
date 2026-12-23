import subprocess,json,os,sys
import numpy as np
SR=44100
def rd(f,s,t,fl='anull'):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(s),'-t',str(t),'-i',f,'-af',fl,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
def seam(a,d,X):
    n=int(d*SR);x=int(X*SR);t=np.sin(np.linspace(0,np.pi/2,x))[:,None];o=a[:n].copy();o[:x]=a[:x]*t+a[n:n+x]*t[::-1];return o
def save(k,o,tg):
    o=o*tg/np.sqrt((o**2).mean());o=np.tanh(o*1.05)/1.05
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k',f'out/s_{k}.mp3'],input=o.astype(np.float32).tobytes())
    print(k,round(len(o)/SR,2),'s','peak',round(float(np.abs(o).max()),2),os.path.getsize(f'out/s_{k}.mp3')//1024,'KB')
    return round(len(o)/SR,3)
D={}
for k,f,s,d,X,fl,tg in (('rain','snd/rain.ogg',9,16,2,'highpass=f=90',.085),('fire','snd/burn_WWSBonfir.ogg',8,16,2,'highpass=f=60',.075),('key','snd/typing_Typingmed.ogg',10.2,14,.2,'highpass=f=140,afftdn=nf=-52,volume=20dB',.055),
    ('thunder','snd/n_thunder.mp3',147.5,18,2.5,'highpass=f=30',.085),('crickets','snd/n_crickets.mp3',10,13,1.2,'highpass=f=900,volume=24dB',.045),('mud','snd/n_mud.mp3',31,14,.6,'highpass=f=45',.06),('wind','snd/n_wind.mp3',194,17,3,'highpass=f=50',.07)):
    a=rd(f,s,d+X+.05,fl);D[k]=save(k,seam(a,d,X),tg)
# 파도: 6.6초짜리 녹음을 빠르기를 조금씩 다르게 겹쳐 14초로
o=np.zeros((14*SR,2),np.float32)
for at,sp,fl in ((0,1,'anull'),(3.7,.9,'pan=stereo|c0=c1|c1=c0'),(8.4,1.06,'anull'),(11.0,.95,'pan=stereo|c0=c1|c1=c0')):
    a=rd('snd/n_ocean.mp3',.9,5.6,f'highpass=f=45,lowpass=f=9000,{fl},asetrate=44100*{sp},aresample=44100' );n=len(a);f=int(1.5*SR);w=np.ones(n);w[:f]=np.sin(np.linspace(0,np.pi/2,f));w[-f:]=np.sin(np.linspace(np.pi/2,0,f));a*=w[:,None]
    i=(int(at*SR)+np.arange(n))%len(o);np.add.at(o,i,a)
D['wave']=save('wave',o,.08);json.dump(D,open('out/dur.json','w'));print(D)
