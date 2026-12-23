# 까만 화면으로 찍은 휴대폰 사진에 앱 화면을 원근에 맞춰 얹음. phone_scene.py <장면> <화면들> [미리보기 폭]
import numpy as np,json,sys
from PIL import Image,ImageDraw
from grade import agx
def H(src,dst):
    A=[];b=[]
    for (x,y),(u,v) in zip(src,dst):A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];b+=[u,v]
    return np.append(np.linalg.solve(np.array(A,float),np.array(b,float)),1)
def scene(n):
    a=np.load(f'fin/{n}.npy').astype(np.float32)[...,:3];J=json.load(open(f'fin/{n}.json'));return agx(a,1.15,1,1.25,1.25),J
def ui(k,J,w,h,ss=2):
    s=Image.open(f'app_{k}.png').convert('RGB');sw,sh=s.size;r=J['r']/J['sw']*sw;want=sw*J['sh']/J['sw'];t=(sh-want)/2   # 화면 비율 차이는 위아래로 조금 자름
    m=Image.new('L',s.size,0);ImageDraw.Draw(m).rounded_rectangle((0,max(t,0),sw-1,sh-1-max(t,0)),r,fill=255)
    q=[(x*w*ss,y*h*ss) for x,y in J['quad']];src=[(0,t),(sw,t),(sw,sh-t),(0,sh-t)];c=H(q,src)[:8]
    I=s.transform((w*ss,h*ss),Image.PERSPECTIVE,tuple(c),3);M=m.transform((w*ss,h*ss),Image.PERSPECTIVE,tuple(c),2)
    return np.asarray(I.resize((w,h),Image.BOX)).astype(np.float32)/255,np.asarray(M.resize((w,h),Image.BOX)).astype(np.float32)[...,None]/255
def put(base,k,J):
    h,w=base.shape[:2];I,M=ui(k,J,w,h);scr=1-(1-I*.97)*(1-np.clip(base,0,1));return base*(1-M)+scr*M,M
if __name__=='__main__':
    b,J=scene(sys.argv[1]);o,_=put(b,sys.argv[2],J);Image.fromarray((np.clip(o,0,1)*255+.5).astype(np.uint8)).save('v.png');print(J)
