// «Ciudad nevada»: el mismo mapa real de OpenStreetMap, pero construido en 3D por el juego en lugar del modelo de Google.
// Edificios con su planta y altura reales, fachadas texturizadas (ventanas encendidas, balcones, ladrillo, hormigón),
// tejados nevados con chimeneas, calles con asfalto, aceras y bordillos, árboles nevados, agua y guirnaldas de luces.
// Todo se agrupa por zonas y material para que se dibuje rápido.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BAHIA = 3.5, PLANTA = 3.2, TB = 4;          // la textura de fachada lleva 4 huecos × 4 plantas
const ZONA = 300;
let semilla = 1; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

/* ---------------- texturas pintadas por código ---------------- */
function lienzo(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function ruido(g, n, a, b, cant, tam) { for (let i = 0; i < cant; i++) { const v = a + Math.random() * (b - a); g.fillStyle = `rgba(${v},${v},${v},${0.04 + Math.random() * 0.06})`; const s = tam * (0.5 + Math.random()); g.fillRect(Math.random() * n, Math.random() * n, s, s); } }
// mapa de normales a partir de un mapa de alturas (gris)
function normales(alt, fuerza) {
  const n = alt.width, g = alt.getContext('2d'), src = g.getImageData(0, 0, n, n).data;
  const [c, o] = lienzo(n), img = o.createImageData(n, n), d = img.data, h = (x, y) => src[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza, dy = (h(x, y + 1) - h(x, y - 1)) * fuerza; const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  o.putImageData(img, 0, 0); return c;
}
function tex(c, srgb, ani) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ani; return t; }

// estilos de fachada: color de pared, marcos, contraventanas, ladrillo, ventanales modernos
const ESTILOS = [
  { nom: 'crema', pared: '#d9c7a1', marco: '#f2eee4', contra: '#2f5a3a', balcon: true },
  { nom: 'blanco', pared: '#ece8df', marco: '#d29a3c', contra: '#7a3b22', balcon: true },
  { nom: 'ladrillo', pared: '#8a4634', marco: '#e8e2d6', contra: null, ladrillo: true, balcon: false },
  { nom: 'moderno', pared: '#8d9299', marco: '#3a3f46', contra: null, moderno: true },
  { nom: 'albero', pared: '#c98c3c', marco: '#f4efe6', contra: '#24324a', balcon: true },
];
function fachada(E, ani) {
  const N = 1024, C = N / TB;
  const [col, g] = lienzo(N), [alt, a] = lienzo(N), [emi, e] = lienzo(N), [rug, r] = lienzo(N);
  g.fillStyle = E.pared; g.fillRect(0, 0, N, N); a.fillStyle = '#808080'; a.fillRect(0, 0, N, N); e.fillStyle = '#000'; e.fillRect(0, 0, N, N); r.fillStyle = '#e6e6e6'; r.fillRect(0, 0, N, N);
  if (E.ladrillo) { // hiladas de ladrillo
    for (let y = 0; y < N; y += 12) for (let x = -((y / 12) % 2) * 14; x < N; x += 28) { const v = Math.random() * 30 - 15; g.fillStyle = `rgb(${138 + v},${70 + v * 0.6},${52 + v * 0.5})`; g.fillRect(x + 1, y + 1, 26, 10); a.fillStyle = '#909090'; a.fillRect(x + 1, y + 1, 26, 10); }
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#b9ab98'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
    a.fillStyle = '#5a5a5a'; for (let y = 0; y < N; y += 12) a.fillRect(0, y, N, 1);
  } else { ruido(g, N, 60, 255, 9000, 6); }
  // manchas y suciedad bajo las ventanas
  for (let k = 0; k < 40; k++) { const x = Math.random() * N, y = Math.random() * N; const gr = g.createLinearGradient(x, y, x, y + 120); gr.addColorStop(0, 'rgba(40,30,20,0.12)'); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.fillRect(x - 10, y, 20, 120); }
  for (let fy = 0; fy < TB; fy++) for (let fx = 0; fx < TB; fx++) {
    const x0 = fx * C, y0 = fy * C;
    const enc = Math.random() < 0.38, tono = Math.random();
    const luz = tono < 0.75 ? [255, 196, 120] : tono < 0.9 ? [255, 230, 180] : [150, 190, 255];
    if (E.moderno) {
      const wx = x0 + 10, wy = y0 + 46, ww = C - 20, wh = C - 82;
      g.fillStyle = '#1a2533'; g.fillRect(wx, wy, ww, wh); const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, 'rgba(120,150,190,0.35)'); gr.addColorStop(0.5, 'rgba(20,30,45,0)'); gr.addColorStop(1, 'rgba(90,120,160,0.25)'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      a.fillStyle = '#4a4a4a'; a.fillRect(wx, wy, ww, wh); r.fillStyle = '#202020'; r.fillRect(wx, wy, ww, wh);
      g.fillStyle = E.marco; for (let m = 0; m <= 4; m++) g.fillRect(wx + m * ww / 4 - 2, wy, 4, wh); g.fillRect(x0, y0 + 30, C, 10);
      a.fillStyle = '#a0a0a0'; for (let m = 0; m <= 4; m++) a.fillRect(wx + m * ww / 4 - 2, wy, 4, wh);
      if (enc) { for (let m = 0; m < 4; m++) if (Math.random() < 0.7) { const lx = wx + m * ww / 4 + 3, gr2 = e.createLinearGradient(0, wy, 0, wy + wh); gr2.addColorStop(0, `rgba(${luz},0.55)`); gr2.addColorStop(1, `rgba(${luz},0.95)`); e.fillStyle = gr2; e.fillRect(lx, wy, ww / 4 - 6, wh); } }
      continue;
    }
    // ventana con marco, alféizar y contraventanas
    const ww = 84, wh = 142, wx = x0 + (C - ww) / 2, wy = y0 + 58;
    g.fillStyle = E.marco; g.fillRect(wx - 9, wy - 9, ww + 18, wh + 14); a.fillStyle = '#a8a8a8'; a.fillRect(wx - 9, wy - 9, ww + 18, wh + 14);
    g.fillStyle = '#121a24'; g.fillRect(wx, wy, ww, wh); a.fillStyle = '#3c3c3c'; a.fillRect(wx, wy, ww, wh); r.fillStyle = '#1c1c1c'; r.fillRect(wx, wy, ww, wh);
    const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gr.addColorStop(0, 'rgba(140,170,210,0.35)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = E.marco; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + wh * 0.38, ww, 5);
    a.fillStyle = '#9a9a9a'; a.fillRect(wx + ww / 2 - 3, wy, 6, wh); a.fillRect(wx, wy + wh * 0.38, ww, 5);
    g.fillStyle = '#cfc8bb'; g.fillRect(wx - 14, wy + wh + 4, ww + 28, 10); a.fillStyle = '#c8c8c8'; a.fillRect(wx - 14, wy + wh + 4, ww + 28, 10);
    if (E.contra) { for (const s of [-1, 1]) { const cx = s < 0 ? wx - 9 - 40 : wx + ww + 9; g.fillStyle = E.contra; g.fillRect(cx, wy - 6, 40, wh + 8); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let l = 0; l < wh; l += 9) g.fillRect(cx + 3, wy + l, 34, 3); a.fillStyle = '#909090'; a.fillRect(cx, wy - 6, 40, wh + 8); } }
    if (E.balcon && fy % 2 === 1) { g.fillStyle = '#1b1b1d'; g.fillRect(wx - 20, wy + wh - 40, ww + 40, 5); for (let b = 0; b < ww + 40; b += 9) g.fillRect(wx - 20 + b, wy + wh - 40, 3, 52); g.fillRect(wx - 22, wy + wh + 10, ww + 44, 6); a.fillStyle = '#b0b0b0'; a.fillRect(wx - 22, wy + wh + 10, ww + 44, 6); }
    if (enc) { // luz de dentro con cortinas
      const g2 = e.createLinearGradient(0, wy, 0, wy + wh); g2.addColorStop(0, `rgba(${luz},0.5)`); g2.addColorStop(1, `rgba(${luz},1)`); e.fillStyle = g2; e.fillRect(wx, wy, ww, wh);
      e.fillStyle = 'rgba(0,0,0,0.55)'; e.fillRect(wx + ww / 2 - 3, wy, 6, wh); e.fillRect(wx, wy + wh * 0.38, ww, 5);
      if (Math.random() < 0.6) { e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(wx, wy, ww * (0.2 + Math.random() * 0.2), wh); e.fillRect(wx + ww * (0.7 + Math.random() * 0.1), wy, ww, wh); }
      g.fillStyle = `rgba(${luz},0.35)`; g.fillRect(wx, wy, ww, wh);
    }
  }
  // cornisa entre plantas
  for (let fy = 0; fy < TB; fy++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, fy * C + 2, N, 4); a.fillStyle = '#b4b4b4'; a.fillRect(0, fy * C, N, 6); }
  const nor = normales(alt, 2.2);
  return { map: tex(col, true, ani), emissiveMap: tex(emi, true, ani), roughnessMap: tex(rug, false, ani), normalMap: tex(nor, false, ani) };
}
function texSuelo(tipo, ani) {
  const N = 512, [c, g] = lienzo(N), [h, a] = lienzo(N);
  if (tipo === 'nieve') { g.fillStyle = '#dfe7f2'; g.fillRect(0, 0, N, N); ruido(g, N, 170, 255, 12000, 4); a.fillStyle = '#808080'; a.fillRect(0, 0, N, N); for (let i = 0; i < 4000; i++) { const v = 100 + Math.random() * 60; a.fillStyle = `rgba(${v},${v},${v},0.25)`; const s = 4 + Math.random() * 20; a.beginPath(); a.arc(Math.random() * N, Math.random() * N, s, 0, 7); a.fill(); } }
  if (tipo === 'asfalto') { g.fillStyle = '#2b2d31'; g.fillRect(0, 0, N, N); ruido(g, N, 20, 120, 30000, 2); a.fillStyle = '#7a7a7a'; a.fillRect(0, 0, N, N); for (let i = 0; i < 20000; i++) { const v = 90 + Math.random() * 80; a.fillStyle = `rgb(${v},${v},${v})`; a.fillRect(Math.random() * N, Math.random() * N, 2, 2); }
    // rodadas con nieve aplastada
    for (const x of [0.18, 0.36, 0.64, 0.82]) { const gr = g.createLinearGradient(x * N - 26, 0, x * N + 26, 0); gr.addColorStop(0, 'rgba(200,210,225,0)'); gr.addColorStop(0.5, 'rgba(200,210,225,0.10)'); gr.addColorStop(1, 'rgba(200,210,225,0)'); g.fillStyle = gr; g.fillRect(x * N - 26, 0, 52, N); }
    const gr = g.createLinearGradient(0, 0, N, 0); gr.addColorStop(0, 'rgba(225,232,242,0.55)'); gr.addColorStop(0.07, 'rgba(225,232,242,0)'); gr.addColorStop(0.93, 'rgba(225,232,242,0)'); gr.addColorStop(1, 'rgba(225,232,242,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
  if (tipo === 'acera') { g.fillStyle = '#9a968e'; g.fillRect(0, 0, N, N); a.fillStyle = '#909090'; a.fillRect(0, 0, N, N); const s = N / 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = Math.random() * 24 - 12; g.fillStyle = `rgb(${150 + v},${146 + v},${138 + v})`; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); }
    a.fillStyle = '#404040'; for (let k = 0; k <= 8; k++) { a.fillRect(k * s - 2, 0, 4, N); a.fillRect(0, k * s - 2, N, 4); } ruido(g, N, 80, 220, 6000, 3);
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(235,240,248,0.5)'; g.beginPath(); g.arc(Math.random() * N, Math.random() * N, 8 + Math.random() * 30, 0, 7); g.fill(); } }
  if (tipo === 'tejado') { g.fillStyle = '#55575b'; g.fillRect(0, 0, N, N); ruido(g, N, 40, 160, 20000, 3); a.fillStyle = '#808080'; a.fillRect(0, 0, N, N); ruido(a, N, 60, 200, 15000, 3); }
  return { map: tex(c, true, ani), normalMap: tex(normales(h, tipo === 'acera' ? 3 : 1.5), false, ani) };
}

/* ---------------- material con nieve en lo horizontal y la luz de las farolas ---------------- */
function nocturno(m, NOCHE, nieve = 1) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { nLuz: NOCHE.luz, nMin: NOCHE.min, nTam: NOCHE.tam, cNieve: { value: nieve } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 cWP;varying vec3 cWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{vec4 wp=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwp=modelMatrix*wp;cWP=wp.xyz;vec3 wn=objectNormal;\n#ifdef USE_INSTANCING\nwn=mat3(instanceMatrix)*wn;\n#endif\ncWN=normalize(mat3(modelMatrix)*wn);}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 cWP;varying vec3 cWN;uniform sampler2D nLuz;uniform vec2 nMin;uniform vec2 nTam;uniform float cNieve;\nfloat cH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat cSn=smoothstep(0.55,0.85,cWN.y)*cNieve*(0.85+0.15*cH(floor(cWP.xz*3.0)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.86,0.9,0.97),cSn);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.75,cSn);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec2 uv=(cWP.xz-nMin)/nTam;float l=0.0;if(uv.x>0.0&&uv.y>0.0&&uv.x<1.0&&uv.y<1.0)l=texture2D(nLuz,uv).r;l*=clamp(1.0-(cWP.y-0.3)/12.0,0.0,1.0)*(0.35+0.65*max(cWN.y,0.0)+0.4*(1.0-abs(cWN.y)));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.0,0.68,0.36)*l*1.3;}');
  };
  m.customProgramCacheKey = () => 'ciudad-noche-' + nieve;
  return m;
}

/* ---------------- geometría ---------------- */
function areaXZ(p) { let s = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return s / 2; }
// acumulador de triángulos con posición, normal y uv
class Acu { constructor() { this.p = []; this.n = []; this.u = []; }
  tri(a, b, c, na, ua, ub, uc) { this.p.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) this.n.push(...na); this.u.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, n, ua, ub, uc, ud) { this.tri(a, b, c, n, ua, ub, uc); this.tri(a, c, d, n, ua, uc, ud); }
  geo() { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; } }
const zonaDe = (x, z) => Math.floor(x / ZONA) + ',' + Math.floor(z / ZONA);
function acuDe(mapa, clave) { let a = mapa.get(clave); if (!a) { a = new Acu(); mapa.set(clave, a); } return a; }

// pared vertical entre dos puntos, con la normal hacia fuera
function pared(A, x1, z1, x2, z2, y0, y1, nx, nz, u0, u1, v0, v1) {
  const a = [x1, y0, z1], b = [x2, y0, z2], c = [x2, y1, z2], d = [x1, y1, z1];
  A.quad(a, b, c, d, [nx, 0, nz], [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
}
// cinta que sigue una polilínea (asfalto, aceras, sendas)
function cinta(A, pts, o0, o1, y, uEsc, vEsc, vOff = 0) {
  let L = vOff;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3]; const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < 0.01) continue;
    // normal media en los vértices para que las curvas no tengan huecos
    const nrm = (k) => { let tx = 0, tz = 0; for (const [a, b] of [[k - 2, k], [k, k + 2]]) { if (a < 0 || b + 1 >= pts.length) continue; const ex = pts[b] - pts[a], ez = pts[b + 1] - pts[a + 1], el = Math.hypot(ex, ez) || 1; tx += ex / el; tz += ez / el; } const tl = Math.hypot(tx, tz) || 1; return [-tz / tl, tx / tl]; };
    const [ax, az] = nrm(i), [bx, bz] = nrm(i + 2);
    const p1 = [x1 + ax * o0, y, z1 + az * o0], p2 = [x1 + ax * o1, y, z1 + az * o1], p3 = [x2 + bx * o1, y, z2 + bz * o1], p4 = [x2 + bx * o0, y, z2 + bz * o0];
    const v1 = L / vEsc, v2 = (L + l) / vEsc; L += l;
    // que mire hacia arriba
    const cr = (p2[2] - p1[2]) * (p4[0] - p1[0]) - (p2[0] - p1[0]) * (p4[2] - p1[2]);
    if (cr > 0) A.quad(p1, p2, p3, p4, [0, 1, 0], [o0 / uEsc, v1], [o1 / uEsc, v1], [o1 / uEsc, v2], [o0 / uEsc, v2]);
    else A.quad(p1, p4, p3, p2, [0, 1, 0], [o0 / uEsc, v1], [o0 / uEsc, v2], [o1 / uEsc, v2], [o1 / uEsc, v1]);
  }
  return L;
}

/* ---------------- árbol: pino nevado ---------------- */
function geoPino() {
  const partes = [];
  const tronco = new THREE.CylinderGeometry(0.11, 0.18, 1.6, 6, 1, true); tronco.translate(0, 0.8, 0); partes.push([tronco, [0.23, 0.15, 0.1]]);
  for (let k = 0; k < 4; k++) { const r = 1.9 - k * 0.42, h = 1.9 - k * 0.15; const c = new THREE.ConeGeometry(r, h, 11, 1); const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const rr = Math.hypot(x, z); if (rr > 0.05) { const a = Math.atan2(z, x); const f = 1 + Math.sin(a * 7 + k * 2) * 0.12 + Math.sin(a * 13 + y * 3) * 0.06; p.setX(i, x * f); p.setZ(i, z * f); p.setY(i, y - (rr / r) * 0.18); } }
    c.translate(0, 1.4 + k * 1.0 + h / 2, 0); partes.push([c, [0.06 + k * 0.01, 0.2 + k * 0.015, 0.12]]); }
  const geos = partes.map(([g, col]) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const n = g.attributes.position.count, cs = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = 0.85 + Math.random() * 0.3; cs.set([col[0] * v, col[1] * v, col[2] * v], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(geos);
}

/* =========================================================
   construir la ciudad
   ========================================================= */
export function construirCiudad({ D, E, NOCHE, renderer, bounds, avisar }) {
  semilla = 12345;
  const ani = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const grupo = new THREE.Group(); grupo.name = 'ciudad';
  const colision = new THREE.Group(); colision.name = 'colision';   // lo que pisa Papá Noel y los rayos de suelo
  const [minX, minZ, maxX, maxZ] = bounds;

  // materiales
  const tFach = ESTILOS.map(e => fachada(e, ani));
  const mFach = tFach.map((t, i) => nocturno(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, emissiveMap: t.emissiveMap, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.25, roughness: 1, metalness: 0.0, envMapIntensity: 0.6 }), NOCHE, 0));
  const tn = texSuelo('nieve', ani), ta = texSuelo('asfalto', ani), tc = texSuelo('acera', ani), tt = texSuelo('tejado', ani);
  const mNieve = nocturno(new THREE.MeshStandardMaterial({ map: tn.map, normalMap: tn.normalMap, roughness: 0.85, color: '#ffffff' }), NOCHE, 0);
  const mAsfalto = nocturno(new THREE.MeshStandardMaterial({ map: ta.map, normalMap: ta.normalMap, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), NOCHE, 0);
  const mAcera = nocturno(new THREE.MeshStandardMaterial({ map: tc.map, normalMap: tc.normalMap, roughness: 0.8 }), NOCHE, 0.35);
  const mBordillo = nocturno(new THREE.MeshStandardMaterial({ color: '#b8b4ac', roughness: 0.7, side: THREE.DoubleSide }), NOCHE, 0);
  const mTejado = nocturno(new THREE.MeshStandardMaterial({ map: tt.map, normalMap: tt.normalMap, roughness: 0.9 }), NOCHE, 1);
  const mPretil = nocturno(new THREE.MeshStandardMaterial({ color: '#cfc9bd', roughness: 0.85, side: THREE.DoubleSide }), NOCHE, 1);
  const mMarca = nocturno(new THREE.MeshStandardMaterial({ color: '#e8e6df', roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), NOCHE, 0);
  const mChimenea = nocturno(new THREE.MeshStandardMaterial({ color: '#7d3d2c', roughness: 0.85 }), NOCHE, 1);
  const mAgua = new THREE.MeshStandardMaterial({ color: '#0b1a2a', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.4 });
  for (const t of [tn, tc]) { t.map.repeat.set(1, 1); }

  /* ---- suelo nevado ---- */
  const pad = 1500, sw = maxX - minX + pad * 2, sd = maxZ - minZ + pad * 2;
  const sg = new THREE.PlaneGeometry(sw, sd, 1, 1); sg.rotateX(-Math.PI / 2); sg.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 9, p.getZ(i) / 9); }
  const suelo = new THREE.Mesh(sg, mNieve); suelo.receiveShadow = true; colision.add(suelo); grupo.add(colision);

  /* ---- agua ---- */
  for (const a of D.areas || []) if (a.k === 'water' && a.p.length >= 6) {
    const sh = new THREE.Shape(); for (let i = 0; i < a.p.length; i += 2) i ? sh.lineTo(a.p[i], -a.p[i + 1]) : sh.moveTo(a.p[i], -a.p[i + 1]);
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0); const m = new THREE.Mesh(g, mAgua); m.receiveShadow = true; grupo.add(m);
  }

  /* ---- calles: asfalto, aceras con bordillo y marcas ---- */
  const zAsf = new Map(), zAce = new Map(), zBor = new Map(), zMar = new Map();
  const grado = new Map(); for (const e of E) for (const n of [e.a, e.b]) grado.set(n, (grado.get(n) || 0) + 1);
  for (const e of E) {
    const p = e.p, w = e.w, x = p[0], z = p[1], k = zonaDe(x, z);
    const servicio = e.t === 'service';
    cinta(acuDe(zAsf, k), p, -w / 2 - 0.25, w / 2 + 0.25, 0.03 + (servicio ? 0 : 0.004), 7, 7);
    if (!servicio && e.L > 6) {
      // aceras: se recortan en los cruces para no cortar la otra calle
      const ra = (grado.get(e.a) || 0) >= 3 ? w / 2 + 6 : 0, rb = (grado.get(e.b) || 0) >= 3 ? w / 2 + 6 : 0;
      const trozo = recorte(e, ra, e.L - rb);
      if (trozo.length >= 4) for (const s of [-1, 1]) {
        const o0 = s * (w / 2 + 0.25), o1 = s * (w / 2 + 2.6);
        cinta(acuDe(zAce, k), trozo, Math.min(o0, o1), Math.max(o0, o1), 0.16, 3.2, 3.2);
        bordillo(acuDe(zBor, k), trozo, o0);
      }
      // línea discontinua en las calles de doble sentido anchas
      if (!e.o && w >= 6 && e.L > 20) { const t = recorte(e, 8, e.L - 8); for (let d = 0; d + 3 < longitud(t); d += 9) { const s = recorte({ p: t, L: longitud(t) }, d, d + 4.5); cinta(acuDe(zMar, k), s, -0.07, 0.07, 0.045, 1, 1); } }
    }
  }
  // cruces: un disco de asfalto que tapa las uniones
  for (const [n, gr] of grado) if (gr >= 3) { const x = D.nodes[2 * n], z = D.nodes[2 * n + 1]; let w = 6; for (const e of E) if (e.a === n || e.b === n) w = Math.max(w, e.w);
    const A = acuDe(zAsf, zonaDe(x, z)); const R = w / 2 + 1.2, seg = 20; for (let i = 0; i < seg; i++) { const a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
      A.tri([x, 0.037, z], [x + Math.cos(a2) * R, 0.037, z + Math.sin(a2) * R], [x + Math.cos(a1) * R, 0.037, z + Math.sin(a1) * R], [0, 1, 0], [x / 7, z / 7], [(x + Math.cos(a2) * R) / 7, (z + Math.sin(a2) * R) / 7], [(x + Math.cos(a1) * R) / 7, (z + Math.sin(a1) * R) / 7]); } }
  // sendas peatonales
  for (const pa of D.paths || []) { if (!pa.p || pa.p.length < 4) continue; cinta(acuDe(zAce, zonaDe(pa.p[0], pa.p[1])), pa.p, -1.2, 1.2, 0.05, 3.2, 3.2); }
  if (avisar) avisar('Levantando los edificios…');

  /* ---- edificios ---- */
  const zFach = new Map(), zTej = new Map(), zPre = new Map(), zChi = new Map();
  const chimeneas = [];
  for (const b of D.buildings) {
    let p = b.p; const n = p.length / 2; if (n < 3) continue;
    const ar = areaXZ(p); if (Math.abs(ar) < 6) continue;
    const y0 = Math.max(0, b.m || 0), y1 = Math.max(y0 + 2.5, b.h || 8);
    const cx = p.filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0) / n, cz = p.filter((_, i) => i % 2 === 1).reduce((s, v) => s + v, 0) / n;
    const k = zonaDe(cx, cz);
    const sem = b.s || rnd();
    let est = y1 > 24 ? (sem < 0.6 ? 3 : 2) : y1 < 10 ? (sem < 0.45 ? 1 : sem < 0.8 ? 0 : 4) : Math.floor(sem * 5) % 5;
    if (b.r) est = 3;
    const sgn = ar > 0 ? 1 : -1;
    const A = acuDe(zFach, k + '|' + est);
    // paredes con la textura alineada a las plantas; cada edificio empieza la fachada en un sitio distinto
    let u = Math.floor(sem * 997) * BAHIA; const vOff = Math.floor(sem * 7) * PLANTA;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1], dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const nx = sgn * dz / l, nz = -sgn * dx / l;
      // la cara tiene que mirar hacia fuera: si no, se dan la vuelta los vértices
      const fuera = (z1 - z2) * nx - (x1 - x2) * nz;   // no se usa: la orientación se fija con el signo del área
      const u0 = u / (BAHIA * TB), u1 = (u + l) / (BAHIA * TB), v0 = (y0 + vOff) / (PLANTA * TB), v1 = (y1 + vOff) / (PLANTA * TB);
      if (sgn > 0) pared(A, x2, z2, x1, z1, y0, y1, nx, nz, u1, u0, v0, v1); else pared(A, x1, z1, x2, z2, y0, y1, nx, nz, u0, u1, v0, v1);
      void fuera; u += l;
    }
    // tejado plano y pretil
    const contorno = []; for (let i = 0; i < n; i++) contorno.push(new THREE.Vector2(p[2 * i], p[2 * i + 1]));
    let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(contorno, []); } catch (_) { tris = []; }
    const T = acuDe(zTej, k);
    for (const [a, b2, c] of tris) { const P = i => [p[2 * i], y1, p[2 * i + 1]], U = i => [p[2 * i] / 6, p[2 * i + 1] / 6];
      const cr = (p[2 * b2 + 1] - p[2 * a + 1]) * (p[2 * c] - p[2 * a]) - (p[2 * b2] - p[2 * a]) * (p[2 * c + 1] - p[2 * a + 1]);
      if (cr > 0) T.tri(P(a), P(b2), P(c), [0, 1, 0], U(a), U(b2), U(c)); else T.tri(P(a), P(c), P(b2), [0, 1, 0], U(a), U(c), U(b2)); }
    if (!b.r && y1 - y0 > 4) { const Pr = acuDe(zPre, k); for (let i = 0; i < n; i++) { const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1], dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const nx = sgn * dz / l, nz = -sgn * dx / l;
      if (sgn > 0) pared(Pr, x2, z2, x1, z1, y1, y1 + 0.55, nx, nz, 0, 1, 0, 1); else pared(Pr, x1, z1, x2, z2, y1, y1 + 0.55, nx, nz, 0, 1, 0, 1);
      // remate: tapa del pretil
      const ix = -nx * 0.25, iz = -nz * 0.25; Pr.quad([x1, y1 + 0.55, z1], [x2, y1 + 0.55, z2], [x2 + ix, y1 + 0.55, z2 + iz], [x1 + ix, y1 + 0.55, z1 + iz], [0, 1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
      if (sgn < 0) { /* el remate puede salir al revés: se dibuja por las dos caras */ } } }
    // chimeneas (para que Papá Noel tenga por dónde entrar)
    if (!b.r && y1 < 26 && Math.abs(ar) > 50 && sem > 0.35) { const nch = Math.abs(ar) > 300 ? 2 : 1; for (let c = 0; c < nch; c++) { const t = 0.25 + rnd() * 0.5; const i = Math.floor(rnd() * n), j = (i + 1) % n;
      const ex = p[2 * i] + (p[2 * j] - p[2 * i]) * t, ez = p[2 * i + 1] + (p[2 * j + 1] - p[2 * i + 1]) * t; const x = ex + (cx - ex) * 0.35, z = ez + (cz - ez) * 0.35; chimeneas.push([x, y1, z, rnd() * Math.PI]); } }
  }
  if (avisar) avisar('Plantando los árboles…');

  // juntar por zona y material
  const meter = (mapa, mat, sombra, choca, clave) => { for (const [k, A] of mapa) { const g = A.geo(); if (!g) continue; g.computeBoundingSphere(); g.computeBoundingBox();
    if (mat.normalMap) g.computeTangents && false; const m = new THREE.Mesh(g, typeof mat === 'function' ? mat(k) : mat); m.castShadow = sombra; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    if (choca) { if (g.computeBoundsTree) try { g.computeBoundsTree(); } catch (_) {} colision.add(m); } else grupo.add(m); } };
  meter(zAsf, mAsfalto, false, false); meter(zAce, mAcera, false, false); meter(zBor, mBordillo, false, false); meter(zMar, mMarca, false, false);
  meter(zFach, k => mFach[+k.split('|')[1]], true, true); meter(zTej, mTejado, true, true); meter(zPre, mPretil, true, false);

  // chimeneas: ladrillo con su remate, en instancias
  if (chimeneas.length) {
    const cg = mergeGeometries([new THREE.BoxGeometry(0.75, 1.6, 0.75).translate(0, 0.8, 0), new THREE.BoxGeometry(0.95, 0.18, 0.95).translate(0, 1.65, 0)]);
    const im = new THREE.InstancedMesh(cg, mChimenea, chimeneas.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    chimeneas.forEach(([x, y, z, r], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 0.8 + rnd() * 0.6, 1)); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im);
  }

  /* ---- árboles nevados ---- */
  const arboles = [];
  for (let i = 0; i + 2 < (D.trees || []).length; i += 3) arboles.push([D.trees[i], D.trees[i + 1]]);
  // en parques y jardines, árboles repartidos al azar
  const dentro = (p, x, z) => { let c = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[2 * i], zi = p[2 * i + 1], xj = p[2 * j], zj = p[2 * j + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
  for (const a of D.areas || []) { if (!(a.k === 'green' || a.k === 'park')) continue; const xs = a.p.filter((_, i) => i % 2 === 0), zs = a.p.filter((_, i) => i % 2 === 1);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); const nt = Math.min(250, Math.abs(areaXZ(a.p)) / 140);
    for (let t = 0, k = 0; t < nt && k < nt * 4; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (dentro(a.p, x, z)) { arboles.push([x, z]); t++; } } }
  if (arboles.length) {
    const mArbol = nocturno(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), NOCHE, 1.15);
    const gp = geoPino(), porZona = new Map(); for (const a of arboles.slice(0, 6000)) { const k = zonaDe(a[0], a[1]); if (!porZona.has(k)) porZona.set(k, []); porZona.get(k).push(a); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const L of porZona.values()) { const im = new THREE.InstancedMesh(gp, mArbol, L.length);
      L.forEach(([x, z], i) => { const s = 0.75 + rnd() * 0.7; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28); m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.3), s)); im.setMatrixAt(i, m4); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im); }
  }

  /* ---- guirnaldas de luces de colores cruzando las calles principales ---- */
  const bombillas = [], cables = [];
  for (const e of E) { if (!/^(primary|secondary|tertiary|trunk|residential)$/.test(e.t) || e.L < 40) continue; const paso = e.t === 'residential' ? 55 : 38;
    for (let d = paso / 2; d < e.L - 10; d += paso) { const P = puntoEn(e, d); const nx = -P.tz, nz = P.tx; const o = e.w / 2 + 2.2, h = e.t === 'residential' ? 6 : 7.5;
      const ax = P.x + nx * o, az = P.z + nz * o, bx = P.x - nx * o, bz = P.z - nz * o; const n = Math.max(10, Math.round(o * 2 / 1.1));
      let prev = null; for (let i = 0; i <= n; i++) { const t = i / n; const y = h - Math.sin(t * Math.PI) * 1.0; const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (prev) cables.push(...prev, x, y, z); prev = [x, y, z]; if (i > 0 && i < n) bombillas.push([x, y - 0.1, z]); } } }
  if (bombillas.length) {
    const cols = [new THREE.Color(3, 0.35, 0.35), new THREE.Color(3, 2.3, 0.5), new THREE.Color(0.4, 2.6, 0.8), new THREE.Color(0.6, 1.2, 3.2), new THREE.Color(2.8, 2.6, 2.2)];
    const bg = new THREE.SphereGeometry(0.1, 6, 4), bm = new THREE.MeshBasicMaterial({ toneMapped: false }), porZona = new Map(), m4 = new THREE.Matrix4();
    bombillas.forEach((b, i) => { const k = zonaDe(b[0], b[2]); if (!porZona.has(k)) porZona.set(k, []); porZona.get(k).push([b, i]); });
    for (const L of porZona.values()) { const im = new THREE.InstancedMesh(bg, bm, L.length); L.forEach(([[x, y, z], j], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); im.setColorAt(i, cols[j % cols.length]); }); im.computeBoundingSphere(); grupo.add(im); }
    var bombMat = bm;
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
    grupo.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: '#141414' })));
  }
  // parpadeo suave de las guirnaldas
  let t = 0; const im = typeof bombMat !== 'undefined' ? { material: bombMat } : null;
  return {
    grupo, colision,
    actualizar(dt) { if (!im) return; t += dt; if (Math.floor(t * 1.5) !== Math.floor((t - dt) * 1.5)) { im.material.color.setScalar(0.85 + Math.random() * 0.3); } },
  };
}

// utilidades sobre las calles del juego (E: polilínea p, longitud L)
function longitud(p) { let L = 0; for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return L; }
function recorte(e, d0, d1) { const p = e.p, out = []; if (d1 <= d0) return out; let L = 0;
  for (let i = 0; i + 3 < p.length; i += 2) { const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], l = Math.hypot(x2 - x1, z2 - z1); const a = L, b = L + l; L = b; if (b < d0 || a > d1 || l < 1e-6) continue;
    const t0 = Math.max(0, (d0 - a) / l), t1 = Math.min(1, (d1 - a) / l); if (!out.length) out.push(x1 + (x2 - x1) * t0, z1 + (z2 - z1) * t0); out.push(x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1); }
  return out; }
function puntoEn(e, d) { const p = e.p; let L = 0; for (let i = 0; i + 3 < p.length; i += 2) { const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], l = Math.hypot(x2 - x1, z2 - z1); if (L + l >= d || i + 4 >= p.length) { const t = l ? Math.min(1, (d - L) / l) : 0; return { x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, tx: (x2 - x1) / (l || 1), tz: (z2 - z1) / (l || 1) }; } L += l; } return { x: p[0], z: p[1], tx: 1, tz: 0 }; }
// bordillo: cara vertical en el borde de la acera
function bordillo(A, pts, o) {
  for (let i = 0; i + 3 < pts.length; i += 2) { const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3], dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < 0.01) continue;
    const nx = -dz / l, nz = dx / l; const s = Math.sign(o); const ax = x1 + nx * o, az = z1 + nz * o, bx = x2 + nx * o, bz = z2 + nz * o;
    // mira hacia la calzada (lado contrario a la acera)
    const fx = -nx * s, fz = -nz * s;
    const a = [ax, 0.03, az], b = [bx, 0.03, bz], c = [bx, 0.16, bz], d = [ax, 0.16, az];
    const cr = ((b[0] - a[0]) * (d[1] - a[1]) - 0) ; void cr;
    // orden de vértices según hacia dónde mira
    const nxp = (bz - az) * (0.13), nzp = -(bx - ax) * 0.13; // normal de (a,b,d) en XZ
    if (nxp * fx + nzp * fz > 0) A.quad(a, b, c, d, [fx, 0, fz], [0, 0], [l / 3, 0], [l / 3, 1], [0, 1]); else A.quad(b, a, d, c, [fx, 0, fz], [0, 0], [l / 3, 0], [l / 3, 1], [0, 1]);
  }
}
