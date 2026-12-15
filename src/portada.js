// WorldClaus · portada del menú principal: escena 3D de noche (Papá Noel saludando junto al título y el trineo
// con los nueve renos cruzando el cielo), scroll suave con Lenis y coreografía con GSAP + ScrollTrigger.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { prepararPapaNoelPie, crearPapaNoelPie } from './papanoel-pie.js';
import { crearTrineo } from './trineo.js';
import { prepararReno } from './renos.js';
import { montarPapaNoel } from './papanoel.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = id => document.getElementById(id);
const BASE = import.meta.env.BASE_URL + 'modelos/';
const lerp = (a, b, t) => a + (b - a) * t;

export function iniciarPortada() {
  const raiz = $('chooser'), contenido = $('chooserIn'), canvas = $('portada3d');
  const movil = matchMedia('(pointer:coarse)').matches;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- escena ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !movil; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#0a1626', 25, 120);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  // cielo: degradado con estrellas que titilan y una luna
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform float uT;varying vec3 vP;float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
      void main(){float y=vP.y;vec3 c=mix(vec3(0.07,0.13,0.22),vec3(0.008,0.016,0.045),smoothstep(-0.05,0.6,y));
        vec3 q=floor(vP*260.0);float s=h(q);float st=step(0.9965,s)*smoothstep(0.02,0.25,y)*(0.6+0.4*sin(uT*2.0+s*60.0));c+=vec3(st);
        vec3 lu=normalize(vec3(-0.45,0.42,-0.78));float d=distance(vP,lu);c+=vec3(1.0,0.96,0.85)*smoothstep(0.035,0.03,d)+vec3(0.5,0.6,0.8)*0.25*smoothstep(0.35,0.0,d);
        gl_FragColor=vec4(c,1.0);}` }));
  scene.add(cielo);
  scene.add(new THREE.HemisphereLight('#5d7bb0', '#0b1020', 0.7));
  const luna = new THREE.DirectionalLight('#b6c8ff', 1.6); luna.position.set(-8, 10, -6); luna.castShadow = true; luna.shadow.mapSize.set(1024, 1024);
  Object.assign(luna.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(luna);
  const calida = new THREE.PointLight('#ffb35c', 40, 16, 1.6); calida.position.set(3.2, 2.4, 3); scene.add(calida);
  const rim = new THREE.PointLight('#7fa8ff', 50, 14, 1.4); rim.position.set(0.5, 3, -2.5); scene.add(rim);
  // suelo nevado con dunas suaves
  const sg = new THREE.PlaneGeometry(160, 160, 120, 120); sg.rotateX(-Math.PI / 2);
  { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 0.18) * Math.cos(z * 0.13) * 0.35 + Math.sin(x * 0.05 + z * 0.07) * 0.9 * Math.min(1, Math.hypot(x, z) / 25)); } sg.computeVertexNormals(); }
  const suelo = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#8fa3c4', roughness: 0.95 })); suelo.receiveShadow = true; scene.add(suelo);
  // abetos con nieve y luces
  const abetos = new THREE.Group(); scene.add(abetos);
  const verde = new THREE.MeshStandardMaterial({ color: '#16422f', roughness: 0.9 }), nieveM = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 1 });
  const bombillas = []; const colores = ['#ff4d5e', '#ffd25a', '#3fe08a', '#6fb6ff'];
  const sitiosAbeto = [[-5.5, -4], [-8, -9], [-3, -12], [6.5, -6], [9, -11], [12, -3], [-11, -2], [4, -15], [-14, -12], [15, -14]];
  for (const [x, z] of sitiosAbeto) {
    const a = new THREE.Group(); a.position.set(x, 0, z); const esc = 0.8 + Math.random() * 0.7; a.scale.setScalar(esc); abetos.add(a);
    for (let k = 0; k < 4; k++) { const r = 1.5 - k * 0.32, y = 0.7 + k * 0.85; const c = new THREE.Mesh(new THREE.ConeGeometry(r, 1.5, 9), verde); c.position.y = y; c.castShadow = true; a.add(c);
      const n = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, 0.45, 9), nieveM); n.position.y = y + 0.42; a.add(n);
      for (let b = 0; b < 7; b++) { const ang = b / 7 * Math.PI * 2 + k; const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: colores[(b + k) % 4], toneMapped: false })); m.position.set(Math.cos(ang) * r * 0.75, y - 0.45, Math.sin(ang) * r * 0.75); a.add(m); bombillas.push(m); } }
    const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false })); estrella.position.y = 4.1; a.add(estrella);
  }
  // nieve cayendo
  const N = movil ? 1200 : 3000, np = new Float32Array(N * 3); for (let i = 0; i < N; i++) { np[3 * i] = (Math.random() - 0.5) * 50; np[3 * i + 1] = Math.random() * 20; np[3 * i + 2] = (Math.random() - 0.5) * 40; }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
  const copos = new THREE.Points(ng, new THREE.PointsMaterial({ color: '#ffffff', size: 0.07, transparent: true, opacity: 0.85, depthWrite: false })); scene.add(copos);

  /* ---------- modelos ---------- */
  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/'));
  const carga = n => loader.loadAsync(BASE + n);
  let santa = null, trineo = null;
  const santaG = new THREE.Group(); santaG.position.set(1.7, 0, 0.3); santaG.rotation.y = -0.45; scene.add(santaG);
  carga('papanoel-de-pie.glb').then(gl => { santa = crearPapaNoelPie(prepararPapaNoelPie(gl.scene)); santaG.add(santa.grupo);
    gsap.from(santaG.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 1.2, ease: 'back.out(1.6)' }); $('cargaM').textContent = ''; }).catch(e => { console.warn(e); $('cargaM').textContent = ''; });
  const trineoG = new THREE.Group(); scene.add(trineoG); trineoG.visible = false;
  Promise.all([carga('trineo.glb'), carga('reno.glb')]).then(async ([sl, rn]) => {
    trineo = crearTrineo(); trineo.ponerModelos(sl.scene, prepararReno(rn.scene)); trineoG.add(trineo.grupo); trineoG.visible = true;
    const luz = new THREE.PointLight('#ffb35c', 30, 12, 1.4); luz.position.set(0, 2.2, 0.5); trineo.grupo.add(luz);
    const [pn, cb, rg] = await Promise.all([carga('papanoel.glb'), carga('cascabel.glb'), carga('regalos.glb')]);
    const p = montarPapaNoel(pn.scene); if (p) trineo.ponerPapaNoel(p); trineo.ponerAdornos(cb.scene, rg.scene);
  }).catch(e => console.warn(e));

  /* ---------- recorrido del trineo por el cielo (lo marca el scroll) ---------- */
  const ruta = new THREE.CatmullRomCurve3([[-46, 9, -30], [-20, 7, -14], [-6, 5.5, -6], [6, 6, -4], [16, 8, -14], [12, 11, -30], [-6, 12, -34], [-24, 10, -24], [-46, 9, -30]].map(p => new THREE.Vector3(...p)), true, 'centripetal');
  const prog = { hero: 0, vuelo: 0, resto: 0 };
  const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _m = new THREE.Vector3(0, 0, 0), _cam = new THREE.Vector3(), _look = new THREE.Vector3();
  let t = 0, uRuta = 0, ratonX = 0, ratonY = 0, giroPrev = 0;
  addEventListener('pointermove', e => { ratonX = e.clientX / innerWidth - 0.5; ratonY = e.clientY / innerHeight - 0.5; });

  function tam() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', tam); tam();

  function cuadro(_, dtms) {
    const dt = Math.min(0.05, (dtms || 16) / 1000); t += dt;
    cielo.material.uniforms.uT.value = t;
    // copos
    const p = ng.attributes.position; for (let i = 0; i < N; i++) { let y = p.getY(i) - dt * (0.6 + (i % 7) * 0.08); if (y < 0) y += 20; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.15); } p.needsUpdate = true;
    for (let i = 0; i < bombillas.length; i += 3) bombillas[i].visible = Math.sin(t * 3 + i) > -0.6;
    // cámara: del retrato de Papá Noel a una vista amplia del cielo, con un poco de paralaje del ratón
    const h = prog.hero, v = prog.vuelo, r = prog.resto;
    _cam.set(lerp(0.2, -1.5, h) + lerp(0, 3, v), lerp(1.45, 2.4, h) + v * 2.5, lerp(6.2, 9.5, h) + v * 6);
    _look.set(lerp(1.2, 0.5, h) - v * 2, lerp(1.1, 2.2, h) + v * 3.2, lerp(0.2, -2, h) - v * 6);
    _cam.x += ratonX * 0.6; _cam.y -= ratonY * 0.3; _cam.y += Math.sin(t * 0.4) * 0.05;
    camera.position.lerp(_cam, reducido ? 1 : Math.min(1, dt * 4)); camera.lookAt(_look);
    // Papá Noel saluda en la portada y mira al trineo cuando pasa
    if (santa) { const saludo = h < 0.6 && v < 0.05 ? 1 : 0; santa.animar(dt, { vel: 0, saludo: saludo * (Math.sin(t * 0.8) > -0.7 ? 1 : 0), giro: v > 0 ? -0.8 : 0 }); }
    // trineo: avanza con el scroll en el tramo pinchado y luego da vueltas solo
    if (trineo) {
      const objetivo = v > 0 && v < 1 ? v * 0.62 : uRuta + dt * 0.02 * (r > 0 || v >= 1 ? 1 : 0.4);
      const du = objetivo - uRuta; uRuta += v > 0 && v < 1 ? du * Math.min(1, dt * 5) : du;
      const u = ((uRuta % 1) + 1) % 1; ruta.getPointAt(u, _p); ruta.getTangentAt(u, _t);
      trineoG.position.copy(_p); trineoG.rotation.set(0, Math.atan2(_t.x, _t.z), 0);
      const giro = THREE.MathUtils.clamp((Math.atan2(_t.x, _t.z) - giroPrev) * 30, -1, 1); giroPrev = Math.atan2(_t.x, _t.z);
      trineo.grupo.rotation.set(-_t.y * 0.6, 0, -giro * 0.3);
      trineo.animar(dt, 22, giro);
    }
    $('velo').style.opacity = Math.min(1, r * 1.4).toFixed(3);
    renderer.render(scene, camera);
  }

  /* ---------- scroll suave + coreografía ---------- */
  const lenis = new Lenis({ wrapper: raiz, content: contenido, lerp: 0.085, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = time => lenis.raf(time * 1000); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(cuadro);
  ScrollTrigger.defaults({ scroller: raiz });
  const ctx = gsap.context(() => {
    // título letra a letra
    const split = new SplitText('#heroTit', { type: 'chars', charsClass: 'ch' });
    gsap.from(split.chars, { yPercent: 120, rotateX: -90, opacity: 0, duration: 1.1, ease: 'back.out(1.7)', stagger: 0.05, delay: 0.2 });
    gsap.from('.heroTxt .tag, #heroSub, .heroBtns > *', { y: 30, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.1, delay: 0.7 });
    gsap.to(prog, { hero: 1, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: 1 } });
    gsap.to('.heroTxt', { yPercent: -35, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: '30% top', end: 'bottom top', scrub: 1 } });
    // tramo fijo: el trineo cruza el cielo y aparecen las frases
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#vuelo', start: 'top top', end: 'bottom bottom', scrub: 1, pin: '#vueloPin', onUpdate: s => { prog.vuelo = s.progress; } } });
    document.querySelectorAll('.frase').forEach((f, i) => {
      tl.fromTo(f, { opacity: 0, y: 70, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'power3.out' }, i * 2)
        .to(f, { opacity: 0, y: -60, duration: 0.8, ease: 'power2.in' }, i * 2 + 1.4);
    });
    gsap.to(prog, { resto: 1, ease: 'none', scrollTrigger: { trigger: '#modos', start: 'top bottom', end: 'top 20%', scrub: 1 } });
    // secciones: títulos y tarjetas
    document.querySelectorAll('.titSec').forEach(el => { const s = new SplitText(el, { type: 'words' });
      gsap.from(s.words, { yPercent: 100, opacity: 0, rotate: 4, duration: 0.9, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: el, start: 'top 85%' } }); });
    gsap.from('.modoM', { y: 90, opacity: 0, rotateX: 14, transformPerspective: 900, duration: 1, ease: 'back.out(1.4)', stagger: 0.12, scrollTrigger: { trigger: '.modosM', start: 'top 85%' } });
    gsap.from('#ciudad .card', { y: 80, opacity: 0, scale: 0.96, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#ciudad .card', start: 'top 88%' } });
    // las tarjetas de modo se inclinan hacia el ratón
    document.querySelectorAll('.modoM').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); gsap.to(b, { rotateY: ((e.clientX - r.left) / r.width - 0.5) * 10, rotateX: -((e.clientY - r.top) / r.height - 0.5) * 10, transformPerspective: 900, duration: 0.4, ease: 'power2.out' }); });
      b.addEventListener('pointerleave', () => gsap.to(b, { rotateX: 0, rotateY: 0, duration: 0.6, ease: 'power3.out' }));
    });
  }, raiz);
  // recalcula posiciones cuando cargan las fuentes y las imágenes
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh()); addEventListener('load', () => ScrollTrigger.refresh());
  // enlaces internos con scroll suave
  document.querySelectorAll('[data-ir]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); lenis.scrollTo(a.dataset.ir, { duration: 1.6 }); }));

  return {
    lenis,
    irA(sel) { lenis.scrollTo(sel, { duration: 1.4 }); },
    // al empezar la partida se apaga todo para dejar la tarjeta gráfica al juego
    parar() {
      gsap.ticker.remove(cuadro); gsap.ticker.remove(tick); lenis.destroy(); ctx.revert(); ScrollTrigger.getAll().forEach(s => s.kill());
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
