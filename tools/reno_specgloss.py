# El reno de Sketchfab usa KHR_materials_pbrSpecularGlossiness, que three.js ya no lee: se pasa a metal-rugosidad con su textura difusa
import json,struct,sys
src,dst=sys.argv[1],sys.argv[2]
b=open(src,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);rest=b[20+l:]
for m in j['materials']:
    sg=m.get('extensions',{}).get('KHR_materials_pbrSpecularGlossiness')
    if sg:
        pb={'metallicFactor':0,'roughnessFactor':0.85}
        if 'diffuseTexture' in sg: pb['baseColorTexture']=sg['diffuseTexture']
        if 'diffuseFactor' in sg: pb['baseColorFactor']=sg['diffuseFactor']
        m['pbrMetallicRoughness']=pb;del m['extensions']['KHR_materials_pbrSpecularGlossiness']
        if not m['extensions']:del m['extensions']
for k in ['extensionsUsed','extensionsRequired']:
    if k in j:
        j[k]=[e for e in j[k] if e!='KHR_materials_pbrSpecularGlossiness']
        if not j[k]: del j[k]
js=json.dumps(j,separators=(',',':')).encode()
while len(js)%4:js+=b' '
open(dst,'wb').write(struct.pack('<III',0x46546C67,2,20+len(js)+len(rest))+struct.pack('<II',len(js),0x4E4F534A)+js+rest)
