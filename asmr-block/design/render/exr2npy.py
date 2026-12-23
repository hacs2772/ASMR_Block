import bpy,sys,numpy as np
for f in sys.argv[1:]:
    im=bpy.data.images.load(f);w,h=im.size;a=np.empty(w*h*im.channels,np.float32);im.pixels.foreach_get(a);np.save(f[:-4]+'.npy',a.reshape(h,w,im.channels)[::-1].astype(np.float16))
