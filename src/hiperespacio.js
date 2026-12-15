// Velocidad de la luz en 3D: un portal se abre delante del trineo, el trineo entra y viaja por un túnel de energía
// (todo hecho en la tarjeta gráfica, nítido a cualquier resolución) y sale por otro portal en el destino.
import * as THREE from 'three';

const RUIDO = `
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return s;}`;

// portal: anillo brillante y un remolino dentro
export function crearPortal() {
  const g = new THREE.Group();
  const u = { uT: { value: 0 }, uAbre: { value: 0 } };
  const disco = new THREE.Mesh(new THREE.CircleGeometry(9, 96), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: RUIDO + `uniform float uT;uniform float uAbre;varying vec2 vU;
      void main(){float r=length(vU);if(r>uAbre)discard;float a=atan(vU.y,vU.x);
        float rem=fbm(vec2(a*2.0+r*6.0-uT*3.0,r*4.0-uT*2.0));float bandas=pow(fbm(vec2(a*6.0-uT*4.0+r*10.0,r*12.0)),2.0);
        vec3 c=mix(vec3(0.05,0.8,0.65),vec3(0.35,0.45,1.0),rem);c=mix(c,vec3(1.0,0.82,0.4),bandas*0.8);
        float centro=exp(-r*r*6.0)*2.5;float borde=smoothstep(uAbre-0.25,uAbre,r);
        gl_FragColor=vec4((c*(0.6+rem)+vec3(1.0)*centro+vec3(0.7,1.0,0.95)*borde*2.0)*uAbre,1.0);}` }));
  g.add(disco);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 16, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.0), toneMapped: false }));
  g.add(aro);
  const aro2 = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.12, 8, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.7), toneMapped: false }));
  g.add(aro2);
  return {
    grupo: g,
    actualizar(dt, abre) { u.uT.value += dt; u.uAbre.value = abre; g.scale.setScalar(Math.max(0.001, abre)); aro.rotation.z += dt * 0.8; aro2.rotation.z -= dt * 1.3; },
  };
}

// el túnel: escena aparte con su cámara; el trineo se mete dentro mientras dura el viaje
export function crearTunel() {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#010409');
  const camara = new THREE.PerspectiveCamera(75, 1, 0.1, 2000);
  const u = { uT: { value: 0 }, uVel: { value: 1 } };
  const L = 900;
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, L, 160, 1, true), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec2 vU;varying float vZ;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.0);vZ=w.z;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: RUIDO + `uniform float uT;uniform float uVel;varying vec2 vU;varying float vZ;
      void main(){
        float a=vU.x*6.2831853;float z=vZ;
        // corrientes de energía que fluyen hacia atrás y se retuercen
        vec2 q=vec2(vU.x*10.0+sin(z*0.01+uT*0.7)*0.6,z*0.02-uT*6.0*uVel);
        float f1=fbm(q),f2=fbm(q*2.3+vec2(f1*2.0,-uT));
        float hilos=pow(fbm(vec2(vU.x*60.0,z*0.004-uT*2.5*uVel)),5.0)*6.0;
        // estelas finas de luz
        float col=floor(vU.x*220.0);float rnd=h21(vec2(col,7.0));float est=step(0.86,rnd)*pow(fract(z*0.006*(0.5+rnd)-uT*(2.0+rnd*3.0)*uVel+rnd),12.0);
        vec3 verde=vec3(0.05,0.95,0.7),azul=vec3(0.25,0.4,1.0),oro=vec3(1.0,0.78,0.32),blanco=vec3(1.0);
        vec3 c=mix(verde,azul,smoothstep(0.35,0.75,f1));c=mix(c,oro,smoothstep(0.62,0.85,f2)*0.9);
        float brillo=0.03+0.95*pow(f2,3.2)+hilos*0.45;c=c*brillo+mix(c,blanco,0.5)*est*1.1;
        // al fondo, todo se funde en una luz blanca
        float fondo=smoothstep(220.0,520.0,z);c=mix(c,blanco*1.1,fondo*0.6);
        gl_FragColor=vec4(c,1.0);}` }));
  tubo.rotation.x = Math.PI / 2; tubo.position.z = L / 2 - 60; escena.add(tubo);
  // núcleo de luz al final
  const nucleoTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(220,255,245,0.8)'); gr.addColorStop(0.5, 'rgba(120,200,255,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const nucleo = new THREE.Sprite(new THREE.SpriteMaterial({ map: nucleoTex, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false }));
  nucleo.scale.set(90, 90, 1); nucleo.position.set(0, 0, 520); escena.add(nucleo);
  // partículas: rayas de luz que pasan junto al trineo
  const N = 1600, pos = new Float32Array(N * 6), col = new Float32Array(N * 6), dat = [];
  const paleta = [[0.15, 0.95, 0.7], [0.35, 0.5, 1.2], [1.2, 0.9, 0.35], [0.9, 0.95, 1.0]];
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.pow(Math.random(), 0.6) * 13.5; dat.push({ a, r, z: Math.random() * 500 - 60, v: 0.6 + Math.random() * 0.8 });
    const c = paleta[i % 4]; col.set([...c, c[0] * 0.05, c[1] * 0.05, c[2] * 0.05], i * 6); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const rayas = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  rayas.frustumCulled = false; escena.add(rayas);
  // luces de colores que iluminan el trineo
  escena.add(new THREE.HemisphereLight('#7fffe0', '#20306a', 0.8));
  const l1 = new THREE.PointLight('#3fffd0', 80, 30, 1.2), l2 = new THREE.PointLight('#7f8cff', 80, 30, 1.2), l3 = new THREE.PointLight('#ffd27a', 60, 25, 1.2);
  escena.add(l1, l2, l3);
  let t = 0;
  return {
    escena, camara,
    actualizar(dt, vel, aspecto) {
      t += dt; u.uT.value = t; u.uVel.value = vel;
      for (let i = 0; i < N; i++) { const d = dat[i]; d.z -= dt * 260 * d.v * vel; if (d.z < -80) { d.z += 560; d.a = Math.random() * Math.PI * 2; }
        const x = Math.cos(d.a) * d.r, y = Math.sin(d.a) * d.r, largo = 6 + 22 * vel * d.v;
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = d.z; pos[i * 6 + 3] = x; pos[i * 6 + 4] = y; pos[i * 6 + 5] = d.z + largo; }
      lg.attributes.position.needsUpdate = true;
      l1.position.set(Math.cos(t * 3) * 6, Math.sin(t * 3) * 4 + 2, 4); l2.position.set(Math.cos(t * 2.3 + 2) * 6, Math.sin(t * 2.3 + 2) * 4 + 2, -3); l3.position.set(0, 6, Math.sin(t * 4) * 5);
      nucleo.material.rotation += dt * 0.3;
      // cámara detrás del trineo, temblando un poco por la velocidad
      const tb = 0.08 * vel;
      camara.position.set(Math.sin(t * 1.3) * 1.0 + (Math.random() - 0.5) * tb, 4.2 + Math.sin(t * 1.7) * 0.4 + (Math.random() - 0.5) * tb, -9.5);
      camara.lookAt(0, 1.2, 10); camara.rotation.z += Math.sin(t * 0.9) * 0.06;
      camara.aspect = aspecto; camara.fov = 78 + Math.sin(t * 2) * 2; camara.updateProjectionMatrix();
    },
  };
}

// silbido de entrada y salida (ruido filtrado)
export function zumbido(ctx, salida, sube) {
  if (!ctx) return; const t0 = ctx.currentTime, dur = sube ? 1.6 : 1.1;
  const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
  f.frequency.setValueAtTime(sube ? 200 : 3000, t0); f.frequency.exponentialRampToValueAtTime(sube ? 4000 : 150, t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(sube ? 60 : 300, t0); o.frequency.exponentialRampToValueAtTime(sube ? 400 : 50, t0 + dur);
  const go = ctx.createGain(); go.gain.setValueAtTime(0.0001, t0); go.gain.exponentialRampToValueAtTime(0.08, t0 + dur * 0.6); go.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(salida); o.connect(go).connect(salida); s.start(t0); o.start(t0); s.stop(t0 + dur); o.stop(t0 + dur);
}
