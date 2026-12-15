# Prepara un modelo .glb para el juego: texturas PNG a JPEG con la misma resolución (pesa mucho menos).
# (el .glb baja de ~24 MB a unos 8 MB sin perder detalle visible). La geometría la comprime luego el workflow (Draco).
import json,struct,io,sys
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
maxpx=int(sys.argv[3]) if len(sys.argv)>3 else 0   # opcional: lado máximo de las texturas (para piezas pequeñas)
b=open(src,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);n=struct.unpack('<I',b[20+l:24+l])[0];bin_=b[28+l:28+l+n]
views=[bytes(bin_[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]
for im in j['images']:
    I=Image.open(io.BytesIO(views[im['bufferView']])).convert('RGB')
    if maxpx and max(I.size)>maxpx: I=I.resize((maxpx,maxpx*I.size[1]//I.size[0]),Image.LANCZOS)
    o=io.BytesIO();I.save(o,'JPEG',quality=90,subsampling=0);views[im['bufferView']]=o.getvalue();im['mimeType']='image/jpeg'
nb=bytearray()
for k,v in enumerate(views):
    while len(nb)%4:nb.append(0)
    j['bufferViews'][k]['byteOffset']=len(nb);j['bufferViews'][k]['byteLength']=len(v);nb+=v
while len(nb)%4:nb.append(0)
j['buffers'][0]['byteLength']=len(nb)
js=json.dumps(j,separators=(',',':')).encode()
while len(js)%4:js+=b' '
open(dst,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(nb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(nb),0x004E4942)+bytes(nb))
print(dst,round((28+len(js)+len(nb))/1e6,1),'MB')
