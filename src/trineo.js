// Trineo de Papá Noel con dos renos, hecho con código a partir de las capturas de referencia.
// Medidas en metros. Hacia delante es +Z, arriba +Y, la izquierda del trineo +X.
// crearTrineo() devuelve { grupo, animar(dt, velocidad), ojos, faroles }.
import * as THREE from 'three';
import { crearReno } from './renos.js';
import { mergeGeometries as mezclar } from 'three/addons/utils/BufferGeometryUtils.js';

const ROJO = '#9e1f2b', ROJO_OSC = '#6e1420', ORO = '#c8913a', NEGRO = '#17181b', GRANATE = '#5a2430';

function textura(w, h, pintar) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; pintar(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// tela roja del trineo: terciopelo con vetas finas
const telaRoja = textura(256, 256, (g, w, h) => {
  g.fillStyle = ROJO; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { const v = Math.random(); g.fillStyle = `rgba(${v > 0.5 ? 255 : 40},${v > 0.5 ? 120 : 0},${v > 0.5 ? 130 : 10},0.05)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 6); }
});
// pelaje del reno: gris parduzco con mechones
const pelaje = textura(256, 256, (g, w, h) => {
  g.fillStyle = '#857669'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 90 + Math.random() * 90 | 0; g.strokeStyle = `rgba(${v},${v - 12},${v - 22},0.35)`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y + 3 + Math.random() * 5); g.stroke(); }
});

const M = {
  rojo: new THREE.MeshStandardMaterial({ map: telaRoja, roughness: 0.75, metalness: 0.05 }),
  rojoOsc: new THREE.MeshStandardMaterial({ color: ROJO_OSC, roughness: 0.7 }),
  granate: new THREE.MeshStandardMaterial({ color: GRANATE, roughness: 0.85 }),
  oro: new THREE.MeshStandardMaterial({ color: ORO, roughness: 0.3, metalness: 0.9 }),
  negro: new THREE.MeshStandardMaterial({ color: NEGRO, roughness: 0.45, metalness: 0.5 }),
  goma: new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 }),
  cristal: new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffb24a', emissiveIntensity: 1.3, roughness: 0.2, transparent: true, opacity: 0.85 }),
  vela: new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }),
  traje: new THREE.MeshStandardMaterial({ color: '#c3171f', roughness: 0.7 }),
  piel: new THREE.MeshStandardMaterial({ color: '#f1c6a8', roughness: 0.6 }),
  blanco: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.95 }),
  barba: new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 1 }),
  cuero: new THREE.MeshStandardMaterial({ color: '#3b2a22', roughness: 0.6 }),
  botas: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.4, metalness: 0.2 }),
  pelo: new THREE.MeshStandardMaterial({ map: pelaje, roughness: 0.95 }),
  peloClaro: new THREE.MeshStandardMaterial({ color: '#e4e1dc', roughness: 0.95 }),
  peloOsc: new THREE.MeshStandardMaterial({ color: '#5c4c42', roughness: 0.95 }),
  cuerno: new THREE.MeshStandardMaterial({ color: '#6b5444', roughness: 0.8 }),
  pezuna: new THREE.MeshStandardMaterial({ color: '#2a2522', roughness: 0.5 }),
  nariz: new THREE.MeshStandardMaterial({ color: '#e0202a', emissive: '#7a0008', emissiveIntensity: 0.6, roughness: 0.3 }),
  ojo: new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.15 }),
  correa: new THREE.MeshStandardMaterial({ color: '#5b2218', roughness: 0.6 }),
  hoja: new THREE.MeshStandardMaterial({ color: '#2f6b32', roughness: 0.6, side: THREE.DoubleSide }),
  baya: new THREE.MeshStandardMaterial({ color: '#d0101c', roughness: 0.3 }),
};

const malla = (geo, mat, p, padre) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(p[0], p[1], p[2]); m.castShadow = true; if (padre) padre.add(m); return m; };
const tubo = (puntos, r, mat, padre, seg = 40, cerrado = false) => malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)), cerrado), seg, r, 8, cerrado), mat, null, padre);
const esfera = (r, mat, p, esc, padre) => { const m = malla(new THREE.SphereGeometry(r, 24, 16), mat, p, padre); if (esc) m.scale.set(...esc); return m; };
const cilindro = (r1, r2, h, mat, p, padre, seg = 20) => malla(new THREE.CylinderGeometry(r1, r2, h, seg), mat, p, padre);
// pieza redondeada entre dos puntos (brazos, patas, cuernos)
function hueso(a, b, r, mat, padre, r2) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const g = r2 !== undefined ? new THREE.CylinderGeometry(r2, r, L, 14) : new THREE.CapsuleGeometry(r, Math.max(0.001, L), 6, 14);
  const m = malla(g, mat, null, padre); m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m;
}
// perfil (z, y) extruido a lo ancho en x
function perfil(puntos, ancho, mat, x, padre, bisel = 0.012) {
  const sh = new THREE.Shape(); puntos.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: ancho, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: 16 });
  g.rotateY(-Math.PI / 2); g.translate(x + ancho / 2, 0, 0); return malla(g, mat, null, padre);
}
// curva suave por puntos de control (para perfiles)
const suave = (pts, n = 60) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal').getPoints(n).map(v => [v.x, v.y]);

/* ---------------- rueda de radios dorados ---------------- */
function rueda(R, padre, p) {
  const g = new THREE.Group(); g.position.set(...p); padre.add(g);
  const llanta = malla(new THREE.TorusGeometry(R - 0.035, 0.035, 10, 48), M.goma, null, g); llanta.rotation.y = Math.PI / 2;
  const aro = malla(new THREE.TorusGeometry(R - 0.075, 0.018, 8, 48), M.oro, null, g); aro.rotation.y = Math.PI / 2;
  const cubo = cilindro(0.06, 0.06, 0.12, M.oro, [0, 0, 0], g); cubo.rotation.z = Math.PI / 2;
  const tapa = cilindro(0.035, 0.05, 0.05, M.oro, [Math.sign(p[0]) * 0.08, 0, 0], g); tapa.rotation.z = Math.PI / 2;
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; hueso([0, Math.cos(a) * 0.05, Math.sin(a) * 0.05], [0, Math.cos(a) * (R - 0.08), Math.sin(a) * (R - 0.08)], 0.011, M.oro, g, 0.008); }
  return g;
}

/* ---------------- farol con vela ---------------- */
function farol(padre, p) {
  const g = new THREE.Group(); g.position.set(...p); padre.add(g);
  cilindro(0.012, 0.012, 0.32, M.negro, [0, -0.2, 0], g, 8);
  cilindro(0.055, 0.075, 0.03, M.negro, [0, -0.03, 0], g, 6);
  cilindro(0.07, 0.055, 0.17, M.cristal, [0, 0.07, 0], g, 6);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; hueso([Math.cos(a) * 0.066, -0.02, Math.sin(a) * 0.066], [Math.cos(a) * 0.072, 0.16, Math.sin(a) * 0.072], 0.006, M.negro, g, 0.006); }
  malla(new THREE.ConeGeometry(0.09, 0.08, 6), M.negro, [0, 0.2, 0], g);
  esfera(0.02, M.oro, [0, 0.25, 0], null, g);
  cilindro(0.012, 0.012, 0.05, M.vela, [0, 0.03, 0], g, 8); esfera(0.012, M.vela, [0, 0.065, 0], [1, 1.6, 1], g);
  return g;
}

/* ---------------- adorno de acebo y flor de pascua ---------------- */
function acebo(padre, p, lado) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.y = lado > 0 ? Math.PI / 2 : -Math.PI / 2; padre.add(g);
  const hoja = new THREE.SphereGeometry(0.05, 10, 6); hoja.scale(1, 0.25, 0.5);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const m = malla(hoja, M.hoja, [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.01], g); m.rotation.set(Math.PI / 2, 0, a); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; const pt = malla(hoja, M.baya, [Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.03], g); pt.scale.set(0.8, 1, 0.8); pt.rotation.set(Math.PI / 2, 0, a); }
  esfera(0.018, M.oro, [0, 0, 0.04], null, g);
  for (const [x, y] of [[0.07, -0.08], [0.09, -0.05], [-0.06, -0.09]]) esfera(0.015, M.baya, [x, y, 0.03], null, g);
}

/* ---------------- Papá Noel sentado ---------------- */
function papaNoel(padre) {
  const g = new THREE.Group(); padre.add(g);
  // tronco y barriga
  esfera(0.23, M.traje, [0, 1.17, -0.38], [1, 1.25, 0.85], g);
  esfera(0.21, M.traje, [0, 1.05, -0.3], [1.05, 0.95, 1], g);
  malla(new THREE.TorusGeometry(0.215, 0.035, 10, 32), M.botas, [0, 1.04, -0.31], g).rotation.x = Math.PI / 2;   // cinturón
  malla(new THREE.BoxGeometry(0.09, 0.07, 0.02), M.oro, [0, 1.04, -0.09], g);
  hueso([0, 0.92, -0.33], [0, 1.4, -0.43], 0.03, M.blanco, g);                                                // franja blanca del abrigo
  // piernas sentadas y botas
  for (const s of [1, -1]) {
    hueso([s * 0.11, 0.92, -0.32], [s * 0.12, 0.93, 0.02], 0.085, M.traje, g);
    hueso([s * 0.12, 0.93, 0.02], [s * 0.12, 0.62, 0.1], 0.075, M.traje, g);
    malla(new THREE.TorusGeometry(0.075, 0.025, 8, 20), M.blanco, [s * 0.12, 0.66, 0.09], g).rotation.x = Math.PI / 2;
    esfera(0.08, M.botas, [s * 0.12, 0.56, 0.15], [0.9, 0.7, 1.5], g);
  }
  // brazos hacia las riendas
  const manos = [];
  for (const s of [1, -1]) {
    hueso([s * 0.24, 1.33, -0.4], [s * 0.27, 1.1, -0.2], 0.065, M.traje, g);
    hueso([s * 0.27, 1.1, -0.2], [s * 0.14, 1.16, 0.06], 0.06, M.traje, g);
    malla(new THREE.TorusGeometry(0.06, 0.022, 8, 18), M.blanco, [s * 0.155, 1.155, 0.035], g).rotation.y = Math.PI / 2 - s * 0.6;
    manos.push(esfera(0.05, M.cuero, [s * 0.12, 1.165, 0.1], [1, 0.9, 1.15], g));
  }
  // cabeza, cara, barba y gorro
  esfera(0.11, M.piel, [0, 1.56, -0.4], null, g);
  esfera(0.025, M.piel, [0, 1.56, -0.29], null, g);                                       // nariz
  for (const s of [1, -1]) { esfera(0.012, M.ojo, [s * 0.04, 1.6, -0.305], null, g); esfera(0.03, M.barba, [s * 0.045, 1.64, -0.32], [1.2, 0.4, 0.6], g); }  // ojos y cejas
  esfera(0.125, M.barba, [0, 1.46, -0.35], [1.15, 1.25, 0.8], g);                          // barba
  malla(new THREE.ConeGeometry(0.11, 0.2, 18), M.barba, [0, 1.32, -0.3], g).rotation.x = Math.PI;
  for (const s of [1, -1]) esfera(0.045, M.barba, [s * 0.04, 1.535, -0.3], [1.3, 0.55, 0.7], g);  // bigote
  esfera(0.12, M.barba, [0, 1.56, -0.44], [1.05, 0.9, 0.9], g);                           // pelo de detrás
  malla(new THREE.TorusGeometry(0.11, 0.035, 10, 28), M.blanco, [0, 1.65, -0.41], g).rotation.x = Math.PI / 2;  // borde del gorro
  const gorro = new THREE.Group(); gorro.position.set(0, 1.66, -0.41); g.add(gorro);
  hueso([0, 0, 0], [0, 0.14, -0.06], 0.1, M.traje, gorro, 0.06);
  hueso([0, 0.14, -0.06], [0, 0.17, -0.2], 0.06, M.traje, gorro, 0.03);
  esfera(0.045, M.blanco, [0, 0.15, -0.23], null, gorro);
  // cuello de pelo blanco
  malla(new THREE.TorusGeometry(0.13, 0.04, 10, 28), M.blanco, [0, 1.42, -0.42], g).rotation.x = Math.PI / 2;
  return { grupo: g, manos, ojos: new THREE.Vector3(0, 1.6, -0.3) };
}

/* ---------------- reno ---------------- */
function reno(padre, p) {
  const g = new THREE.Group(); g.position.set(...p); padre.add(g);
  const cuerpo = new THREE.Group(); g.add(cuerpo);
  esfera(0.26, M.pelo, [0, 1.0, 0], [1, 1.05, 2.3], cuerpo);                // cuerpo
  esfera(0.2, M.peloClaro, [0, 0.93, 0.32], [1.05, 1.0, 1.4], cuerpo);       // pecho blanco
  esfera(0.22, M.pelo, [0, 1.02, -0.42], [1.05, 1.0, 1.2], cuerpo);          // grupa
  esfera(0.07, M.peloClaro, [0, 1.12, -0.66], [1, 1.2, 0.6], cuerpo);        // cola
  // cuello y cabeza
  const cab = new THREE.Group(); cab.position.set(0, 1.18, 0.5); cuerpo.add(cab);
  hueso([0, -0.1, -0.08], [0, 0.22, 0.12], 0.13, M.peloClaro, cab, 0.1);
  esfera(0.13, M.peloClaro, [0, -0.02, 0.0], [1, 1.3, 1], cab);              // barba del cuello
  const cabeza = new THREE.Group(); cabeza.position.set(0, 0.3, 0.16); cab.add(cabeza);
  esfera(0.1, M.pelo, [0, 0, 0], [0.95, 0.95, 1.2], cabeza);
  hueso([0, -0.02, 0.06], [0, -0.06, 0.26], 0.065, M.pelo, cabeza, 0.05);   // hocico
  esfera(0.035, M.nariz, [0, -0.06, 0.29], null, cabeza);                    // nariz roja
  for (const s of [1, -1]) {
    esfera(0.018, M.ojo, [s * 0.075, 0.03, 0.07], null, cabeza);
    const oreja = esfera(0.045, M.pelo, [s * 0.1, 0.06, -0.04], [0.5, 0.35, 1.2], cabeza); oreja.rotation.set(0.3, s * 0.6, s * 0.6);
    // cuernos ramificados
    const base = [s * 0.05, 0.08, -0.02], A = [s * 0.12, 0.25, -0.08], B = [s * 0.2, 0.42, -0.04], C = [s * 0.24, 0.56, 0.08];
    tubo([base, A, B, C], 0.018, M.cuerno, cabeza, 20);
    hueso(A, [s * 0.1, 0.3, 0.1], 0.012, M.cuerno, cabeza, 0.006);
    hueso(B, [s * 0.14, 0.52, 0.1], 0.012, M.cuerno, cabeza, 0.006);
    hueso(B, [s * 0.3, 0.5, -0.12], 0.012, M.cuerno, cabeza, 0.006);
    hueso(C, [s * 0.2, 0.62, 0.18], 0.01, M.cuerno, cabeza, 0.005);
    hueso(C, [s * 0.32, 0.64, 0.02], 0.01, M.cuerno, cabeza, 0.005);
  }
  // arnés: correas granates con hebillas doradas
  for (const z of [0.18, -0.15]) { const c = malla(new THREE.TorusGeometry(1, 0.035, 8, 32), M.correa, [0, 1.0, z], cuerpo); c.scale.set(0.27, 0.285, 1); }
  const pechera = malla(new THREE.TorusGeometry(1, 0.03, 8, 32), M.correa, [0, 1.08, 0.42], cuerpo); pechera.scale.set(0.24, 0.24, 1); pechera.rotation.x = -0.6;
  for (const s of [1, -1]) { esfera(0.025, M.oro, [s * 0.27, 1.0, 0.18], null, cuerpo); esfera(0.025, M.oro, [s * 0.27, 1.0, -0.15], null, cuerpo); }
  // patas: muslo + caña + pezuña, con articulación para galopar
  const patas = [];
  for (const [x, z, del] of [[0.13, 0.36, 1], [-0.13, 0.36, 1], [0.13, -0.42, 0], [-0.13, -0.42, 0]]) {
    const cad = new THREE.Group(); cad.position.set(x, 0.92, z); cuerpo.add(cad);
    hueso([0, 0, 0], [0, -0.38, del ? 0.02 : -0.04], 0.065, M.pelo, cad, 0.045);
    const rod = new THREE.Group(); rod.position.set(0, -0.38, del ? 0.02 : -0.04); cad.add(rod);
    hueso([0, 0, 0], [0, -0.42, 0], 0.035, M.peloClaro, rod, 0.03);
    esfera(0.045, M.pezuna, [0, -0.43, 0.02], [1, 0.6, 1.3], rod);
    patas.push({ cad, rod, del, fase: (x > 0 ? 0 : 0.5) + (del ? 0 : 0.25) });
  }
  return { grupo: g, cuerpo, cab, patas, morro: new THREE.Vector3(p[0], p[1] + 1.4, p[2] + 0.8) };
}

/* ---------------- trineo completo ---------------- */
export function crearTrineo() {
  const grupo = new THREE.Group();
  const trineo = new THREE.Group(); grupo.add(trineo);
  // lateral: respaldo alto y redondeado detrás, baja por el asiento y sube en el frontal
  const lado = suave([[-1.02, 0.78], [-1.12, 1.25], [-1.06, 1.72], [-0.82, 1.8], [-0.55, 1.62], [-0.38, 1.28], [-0.1, 1.22], [0.45, 1.2], [0.82, 1.28], [0.95, 1.12], [0.9, 0.78], [0.3, 0.72], [-0.5, 0.7]]);
  for (const s of [1, -1]) {
    perfil(lado, 0.04, M.rojo, s * 0.6, trineo);
    tubo(lado.map(([z, y]) => [s * 0.645, y, z]), 0.014, M.oro, trineo, 160, true);          // ribete dorado
    // ventana en arco con su marco dorado y el adorno de acebo
    const ven = suave([[-0.84, 1.0], [-0.84, 1.36], [-0.72, 1.5], [-0.58, 1.36], [-0.58, 1.0]], 30);
    perfil(ven, 0.01, M.granate, s * 0.66, trineo, 0.004);
    tubo(ven.map(([z, y]) => [s * 0.67, y, z]), 0.012, M.oro, trineo, 80, true);
    acebo(trineo, [s * 0.68, 1.02, -0.62], s);
  }
  // respaldo curvo, asiento, suelo y frontal
  perfil(suave([[-1.0, 0.8], [-1.08, 1.3], [-1.02, 1.7], [-0.92, 1.72], [-0.96, 1.3], [-0.9, 0.8]]), 1.2, M.rojo, 0, trineo);
  malla(new THREE.BoxGeometry(1.18, 0.06, 1.85), M.rojoOsc, [0, 0.76, -0.05], trineo);                 // suelo
  malla(new THREE.BoxGeometry(1.15, 0.42, 0.6), M.granate, [0, 1.0, -0.6], trineo);                  // asiento
  esfera(0.3, M.granate, [0, 1.24, -0.62], [1.85, 0.3, 1.05], trineo);                                  // cojín del asiento
  perfil(suave([[0.78, 0.76], [0.84, 1.0], [0.9, 1.24], [0.84, 1.26], [0.76, 1.0], [0.7, 0.76]]), 1.2, M.rojo, 0, trineo);   // frontal
  tubo([[-0.62, 1.27, 0.88], [0, 1.3, 0.9], [0.62, 1.27, 0.88]], 0.016, M.oro, trineo, 20);
  // rollos acolchados sobre el respaldo
  for (let k = 0; k < 4; k++) { const c = cilindro(0.14, 0.14, 0.5, M.granate, [-0.42 + k * 0.28, 1.86, -0.8], trineo, 20); c.rotation.x = Math.PI / 2 - 0.25; c.scale.set(1, 1, 0.9); }
  // volutas doradas detrás
  for (const s of [1, -1]) {
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; let y, z; if (t < 0.6) { y = 0.8 + t / 0.6 * 1.25; z = -1.12 - Math.sin(t / 0.6 * Math.PI) * 0.06; } else { const a = (t - 0.6) / 0.4 * Math.PI * 1.7, r = 0.11 * (1 - (t - 0.6) / 0.4 * 0.6); y = 2.05 + Math.sin(a) * r; z = -1.12 + 0.11 - Math.cos(a) * r; } pts.push([s * 0.26, y, z]); }
    tubo(pts, 0.022, M.oro, trineo, 80);
  }
  // chasis negro: largueros, ejes y ballestas
  for (const s of [1, -1]) { tubo([[s * 0.5, 0.62, -1.0], [s * 0.5, 0.6, 0], [s * 0.5, 0.62, 0.9]], 0.025, M.negro, trineo, 20); tubo([[s * 0.5, 0.62, 0.9], [s * 0.5, 0.75, 1.05], [s * 0.42, 0.9, 1.1]], 0.02, M.negro, trineo, 12); }
  for (const z of [-0.78, 0.72]) { const e = cilindro(0.025, 0.025, 1.5, M.negro, [0, 0.45, z], trineo, 10); e.rotation.z = Math.PI / 2; }
  for (const z of [-0.78, 0.72]) for (const s of [1, -1]) hueso([s * 0.5, 0.62, z], [s * 0.6, 0.45, z], 0.02, M.negro, trineo);
  // ruedas
  const ruedas = [rueda(0.46, trineo, [0.72, 0.46, -0.78]), rueda(0.46, trineo, [-0.72, 0.46, -0.78]), rueda(0.42, trineo, [0.72, 0.42, 0.72]), rueda(0.42, trineo, [-0.72, 0.42, 0.72])];
  // faroles en las esquinas delanteras
  const faroles = [farol(trineo, [0.66, 1.52, 0.72]), farol(trineo, [-0.66, 1.52, 0.72])];
  // Papá Noel
  const santa = papaNoel(trineo);
  // renos delante, con la lanza central y las riendas
  const renos = [reno(grupo, [0.36, 0, 2.55]), reno(grupo, [-0.36, 0, 2.55])];
  const dibujado = [trineo, ...renos.map(r => r.grupo)];
  dibujado.push(tubo([[0, 0.7, 0.95], [0, 0.78, 1.6], [0, 0.95, 2.4], [0, 1.0, 3.0]], 0.03, M.negro, grupo, 20));
  for (const s of [1, -1]) dibujado.push(tubo([[s * 0.36, 1.0, 2.12], [s * 0.18, 0.98, 1.6], [0, 0.95, 1.5]], 0.012, M.correa, grupo, 16));
  const riendas = [];
  for (const s of [1, -1]) riendas.push(tubo([[s * 0.12, 1.165, 0.1], [s * 0.18, 1.18, 0.9], [s * 0.3, 1.32, 2.0], [s * 0.36, 1.48, 3.2]], 0.008, M.correa, grupo, 40));

  let t = 0, ph = 0, pn = null, nuevos = null, caja = null, curva = 0, manos = null;
  // estado de los muelles: curva vertical del tiro y balanceo del trineo
  const D = { vyL: 0, cv: 0, sx: 0, svx: 0, sy: 0, svy: 0, syaw: 0, svyaw: 0, sroll: 0, svroll: 0, spit: 0, svpit: 0 };
  const muelle = (k, z, x, v, obj, dt) => { const a = (obj - x) * k - v * 2 * z * Math.sqrt(k); v += a * dt; return [x + v * dt, v]; };
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  function tuboDe(m, pts, r, seg) { m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6, false); }
  // punto de un reno (en su sistema) pasado al del trineo
  const enTrineo = (r, x, y, z) => { _v.set(x, y, z); r.grupo.updateMatrix(); return _v.applyMatrix4(r.grupo.matrix).clone(); };
  function rehacerCorreas() {
    const R = api.renosNuevos, C = api.correas;
    // tiro central: pasa por el centro de cada pareja
    caja.updateMatrix(); const tiro = [new THREE.Vector3(0, 0.85, 1.4).applyMatrix4(caja.matrix)];
    for (let k = 0; k < 4; k++) { const a = enTrineo(R[2 * k], 0, 1.0, 0.5), b = enTrineo(R[2 * k + 1], 0, 1.0, 0.5); tiro.push(a.add(b).multiplyScalar(0.5)); }
    tiro.push(enTrineo(R[8], 0, 1.02, 0.5));
    tuboDe(C.tiro, tiro, 0.018, 60);
    // tirantes: de la cincha de cada reno al tiro
    R.forEach((r, i) => { const k = Math.min(4, i >> 1), a = enTrineo(r, 0, 1.02, 0.5), c = tiro[k + 1].clone().lerp(tiro[k], 0.35); const m = a.clone().lerp(c, 0.5); m.y -= 0.04; tuboDe(C.tirantes[i], [a, m, c], 0.012, 10); });
    // riendas: de las manos de Papá Noel a la primera pareja, con algo de comba que se mueve
    if (pn && !manos && pn.espalda) {
      grupo.updateMatrixWorld(true); manos = [1, -1].map(s => { const o = new THREE.Object3D(); _w.set(s * 0.22, 1.32, 0.05); grupo.localToWorld(_w); pn.espalda.add(o); pn.espalda.worldToLocal(o.position.copy(_w)); return o; });
    }
    [1, -1].forEach((s, i) => {
      let h; if (manos) { grupo.updateMatrixWorld(true); h = manos[i].getWorldPosition(new THREE.Vector3()); grupo.worldToLocal(h); } else h = new THREE.Vector3(s * 0.22, 1.32, 0.05);
      const fin = enTrineo(R[i], 0, 1.42, 0.75);
      const tensa = 1 - Math.max(0, s * curva) * 0.8;   // la rienda del lado del giro va tensa
      const comba = (0.18 + 0.05 * Math.sin(t * 5 + i)) * tensa;
      const m1 = h.clone().lerp(fin, 0.33), m2 = h.clone().lerp(fin, 0.66); m1.y -= comba; m2.y -= comba * 0.8;
      tuboDe(C.riendas[i], [h, m1, m2, fin], 0.009, 30);
    });
  }
  const asiento = new THREE.Group(); trineo.add(asiento);
  const api = {
    grupo, trineo, ruedas, faroles, renos, santa,
    ojos: santa.ojos,
    // cambia el Papá Noel dibujado por el modelo realista (con su esqueleto) y le lleva las riendas a las manos
    ponerPapaNoel(p) {
      pn = p; santa.grupo.visible = false; p.grupo.position.set(0.02, 1.64, -0.36); asiento.add(p.grupo);
      if (!nuevos) api.ojos.set(0.07, 1.98, -0.45);
      riendas.forEach((r, i) => { const s = i ? -1 : 1; r.geometry.dispose();
        r.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.2, 1.38, -0.12], [s * 0.22, 1.36, 0.6], [s * 0.3, 1.38, 1.8], [s * 0.36, 1.48, 3.2]].map(q => new THREE.Vector3(...q))), 40, 0.008, 8); });
    },
    // vel en m/s; en el aire los renos «galopan» por el cielo
    // trineo de verdad (holiday decorated sled) y los 9 renos (ocho en parejas y Rudolph delante)
    ponerModelos(sled, renoBase) {
      for (const o of dibujado) o.visible = false; for (const r of riendas) r.visible = false;
      nuevos = new THREE.Group(); grupo.add(nuevos);
      sled.rotation.y = Math.PI / 2; sled.scale.setScalar(0.6); sled.position.y = 1.135;
      sled.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const m = o.material; if (m && m.name === 'Gold') { m.metalness = 0.85; m.roughness = 0.35; } } });
      caja = api.caja = new THREE.Group(); nuevos.add(caja); caja.add(sled);
      // Papá Noel en el asiento acolchado
      caja.add(asiento); asiento.position.set(0, 1.335 - 1.64, -0.13 + 0.36); api.ojos.set(0.07, 1.98 + asiento.position.y, -0.45 + asiento.position.z);
      for (const f of faroles) { caja.add(f); f.position.set(Math.sign(f.position.x) * 0.62, 1.55, 0.95); }
      // renos: cuatro parejas y Rudolph en cabeza. Cada uno lleva su cincha y su collar
      const sitio = api.sitios = []; for (let k = 0; k < 4; k++) for (const x of [0.5, -0.5]) sitio.push([x, 2.6 + k * 1.9]); sitio.push([0, 2.6 + 4 * 1.9]);
      api.renosNuevos = sitio.map(([x, z], i) => {
        const r = crearReno(renoBase, i === 8); r.x0 = x; r.z0 = z; r.grupo.position.set(x, 0, z); nuevos.add(r.grupo);
        const c = malla(new THREE.TorusGeometry(1, 0.03, 8, 28), M.correa, [0, 0.92, 0.22], r.grupo); c.scale.set(0.26, 0.3, 1);
        const col = malla(new THREE.TorusGeometry(1, 0.028, 8, 28), M.correa, [0, 1.28, 0.62], r.grupo); col.scale.set(0.15, 0.17, 1); col.rotation.x = -0.5;
        return r;
      });
      // correas que se mueven con los renos: se rehacen en cada fotograma
      api.correas = { tiro: malla(new THREE.BufferGeometry(), M.correa, null, nuevos), tirantes: sitio.map(() => malla(new THREE.BufferGeometry(), M.correa, null, nuevos)), riendas: [0, 1].map(() => malla(new THREE.BufferGeometry(), M.correa, null, nuevos)) };
      for (const m of [api.correas.tiro, ...api.correas.tirantes, ...api.correas.riendas]) m.frustumCulled = false;
    },
    // cascabeles en el collar y la cincha de cada reno; el saco grande de regalos atrás y algunos paquetes alrededor
    ponerAdornos(cascabel, regalos) {
      if (!nuevos || !api.renosNuevos) return false;
      const sitios = [];
      for (let k = 0; k < 3; k++) { const a = Math.PI * (1.25 + k * 0.25); sitios.push([Math.cos(a) * 0.16, 1.2 + Math.sin(a) * 0.1, 0.6 + Math.sin(a) * 0.06]); }
      for (const s of [1, -1]) sitios.push([s * 0.27, 0.86, 0.22]);
      cascabel.updateMatrixWorld(true);
      const piezas = []; cascabel.traverse(o => { if (o.isMesh) piezas.push(o); });
      const base = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).multiply(new THREE.Matrix4().makeScale(0.0018, 0.0018, 0.0018));
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (const o of piezas) {
        // las 5 campanas de un reno en una sola geometría
        const g0 = o.geometry.clone(); g0.applyMatrix4(o.matrixWorld); g0.applyMatrix4(base);
        const gs = sitios.map((p, i) => { q.setFromEuler(e.set(0, i * 1.7, 0)); m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1)); return g0.clone().applyMatrix4(m4); });
        const g = mezclar(gs); const mat = o.material.clone();
        if (/Bell/i.test(mat.name)) { mat.map = null; mat.color.set('#d9a640'); mat.metalness = 0.85; mat.roughness = 0.28; }
        for (const r of api.renosNuevos) malla(g, mat, null, r.grupo);
      }
      // el saco, mucho más grande, en la trasera; las cajas y bolsas alrededor
      regalos.updateMatrixWorld(true);
      let saco = null; const resto = [];
      regalos.traverse(o => { if (o.isMesh) { o.castShadow = true; (/Sack/i.test(o.name) || /Sack/i.test(o.parent && o.parent.name) ? (saco = saco || o) : resto.push(o)); } });
      const paquetes = new THREE.Group(); paquetes.position.set(0, 1.46, -0.97); caja.add(paquetes);
      if (saco) {
        // el saco cuelga de un pivote en su boca: así se puede coger por ahí y que cuelgue
        const pieza = saco.clone(); pieza.applyMatrix4(saco.parent.matrixWorld); const bb = new THREE.Box3().setFromObject(pieza), c = bb.getCenter(new THREE.Vector3());
        const alto = bb.max.y - bb.min.y, boca = alto * 0.9;
        pieza.position.sub(new THREE.Vector3(c.x, bb.min.y + boca, c.z));
        const sacoG = new THREE.Group(); sacoG.add(pieza); const esc = 0.95;
        sacoG.scale.setScalar(esc); sacoG.position.set(0, 1.4 + boca * esc, -0.98); caja.add(sacoG);
        api.saco = sacoG; api.sacoSitio = { pos: sacoG.position.clone(), esc, boca: boca * esc };
      }
      const cajas = [[0.42, -0.62, 0.4, 0.5], [-0.44, -0.66, -0.3, 0.46], [0.4, -1.3, 1.1, 0.42], [-0.42, -1.28, 2.2, 0.4]];
      resto.slice(0, cajas.length).forEach((o, i) => {
        const [x, z, ry, sc] = cajas[i]; const p = o.clone(); p.applyMatrix4(o.parent.matrixWorld); const bb = new THREE.Box3().setFromObject(p), c = bb.getCenter(new THREE.Vector3());
        p.position.sub(new THREE.Vector3(c.x, bb.min.y, c.z)); const g = new THREE.Group(); g.add(p); g.scale.setScalar(sc); g.position.set(x, 1.4, z); g.rotation.y = ry; caja.add(g);
      });
      // cada regalo se deja de unos 40 cm (el modelo viene en otra escala): si no, los regalos lanzados y los del reparto salían gigantes
      api.plantillasRegalo = resto.filter(o => /Box/i.test(o.name)).map(o => { const p = o.clone(); p.applyMatrix4(o.parent.matrixWorld); const bb = new THREE.Box3().setFromObject(p), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); p.position.sub(c);
        const norma = new THREE.Group(); norma.add(p); norma.scale.setScalar(0.4 / Math.max(sz.x, sz.y, sz.z, 1e-6)); const g = new THREE.Group(); g.add(norma); return g; });
      return true;
    },
    verPapaNoel(v) { (pn ? pn.grupo : santa.grupo).visible = v; },
    // vel en m/s; giro -1..1; quieto: los renos se quedan de pie
    animar(dt, vel, giro = 0, vy = 0, aire = 0) {
      t += dt; dt = Math.min(dt, 0.05);
      const v = Math.abs(vel), fuerza = Math.min(1, Math.max(0, (v - 0.3) / 4)), sv = Math.min(1, v / 30);
      curva += (giro * Math.min(1, v / 12) - curva) * Math.min(1, dt * 2.2);
      // curva vertical: al empezar a subir, los renos de delante suben antes y el trineo va detrás; al bajar, al revés
      D.vyL += (vy - D.vyL) * Math.min(1, dt * 0.9);
      const cvObj = Math.max(-1, Math.min(1, (vy - D.vyL) / 9 + vy / 40)) * (0.35 + 0.65 * Math.max(sv, aire));
      D.cv += ((cvObj < 0 ? cvObj * aire : cvObj) - D.cv) * Math.min(1, dt * 3);   // cerca del suelo no se curvan hacia abajo
      if (pn) pn.animar(dt, giro, vel);
      const ritmo = 1.4 + Math.min(2.6, v * 0.05);
      // la fase se acumula: si se calculara como t·ritmo, al acelerar (ritmo cambiando) la fase daría saltos enormes y los renos botarían a lo loco
      ph += dt * ritmo;
      for (const w of ruedas) w.rotation.x += vel * dt / 0.45;
      if (api.renosNuevos) {
        // el tiro se curva hacia el lado del giro y hacia arriba o abajo: cada reno va por su sitio en la curva y mira hacia ella
        const K = 0.05, KV = 0.025, Z0 = 1.4;
        api.renosNuevos.forEach((r, i) => {
          const d = r.z0 - Z0, off = -curva * K * d * d, pend = -2 * curva * K * d;
          const offY = D.cv * KV * d * d, pendY = 2 * D.cv * KV * d;
          // cada reno va a su ritmo: en el aire galopa dando saltos, unos arriba y otros abajo
          const fase = ph * Math.PI * 2 * 0.7 + i * 1.37;
          const salto = Math.sin(fase) * (0.05 + 0.13 * aire) * fuerza + Math.sin(t * 1.3 + i * 2.1) * 0.06 * aire * (1 - fuerza);
          r.grupo.position.set(r.x0 * Math.cos(Math.atan(pend)) + off + Math.sin(t * 0.8 + i) * 0.05 * aire, offY + salto, r.z0 - Math.abs(off) * 0.12 - Math.abs(offY) * 0.1);
          r.grupo.rotation.set(-Math.atan(pendY) - Math.cos(fase) * 0.06 * fuerza * aire, Math.atan(pend), -curva * 0.12 * fuerza);
          r.animar(dt, ritmo * 0.7, fuerza, -curva);
        });
      }
      // el trineo cuelga del tiro: se abre hacia fuera en las curvas, se queda un poco atrás al subir y rebota
      if (caja) {
        [D.sx, D.svx] = muelle(5, 0.35, D.sx, D.svx, curva * 0.35 * sv, dt);
        [D.syaw, D.svyaw] = muelle(6, 0.4, D.syaw, D.svyaw, -curva * 0.1 * sv, dt);
        [D.sroll, D.svroll] = muelle(7, 0.3, D.sroll, D.svroll, -curva * 0.12 * sv, dt);
        [D.sy, D.svy] = muelle(8, 0.3, D.sy, D.svy, -D.cv * 0.35 + Math.sin(ph * Math.PI * 1.4) * 0.03 * fuerza * aire, dt);
        [D.spit, D.svpit] = muelle(7, 0.35, D.spit, D.svpit, D.cv * 0.08, dt);
        caja.position.set(D.sx, D.sy, 0); caja.rotation.set(-D.spit, D.syaw, D.sroll);
      }
      if (api.correas) rehacerCorreas();
      for (const r of renos) {
        r.cuerpo.position.y = Math.sin(ph * Math.PI * 2) * 0.05 * fuerza;
        r.cuerpo.rotation.x = Math.sin(ph * Math.PI * 2 + 0.6) * 0.04 * fuerza;
        r.cab.rotation.x = Math.sin(ph * Math.PI * 2 + 1.2) * 0.08 * fuerza;
        for (const p of r.patas) {
          const a = (ph + p.fase) * Math.PI * 2;
          p.cad.rotation.x = Math.sin(a) * (p.del ? 0.55 : 0.5) * fuerza;
          p.rod.rotation.x = (p.del ? Math.max(0, -Math.cos(a)) * 1.1 : -Math.max(0, Math.cos(a)) * 0.9) * fuerza;
        }
      }
      for (const f of faroles) f.children[2].material.emissiveIntensity = 1.2 + Math.sin(t * 17) * 0.1 + Math.sin(t * 7.3) * 0.1;
    },
  };
  return api;
}
