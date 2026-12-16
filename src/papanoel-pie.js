// Papá Noel de pie (modelo hecho con IA: una sola malla, sin esqueleto, brazo derecho suelto y la mano izquierda en la cadera).
// Se le monta un esqueleto (cadera, columna, pecho, cabeza, brazo derecho y las dos piernas) repartiendo la malla
// entre los huesos por zonas con transiciones suaves, y se anima por código: quieto, andar, correr, saltar,
// agacharse para coger el saco, cargarlo al hombro, dejarlo y saludar.
import * as THREE from 'three';

export const ALTURA = 1.8;                     // metros con el gorro
const ESC = ALTURA / 1.9, PIES = 0.94;         // el modelo mide 1,9 unidades y tiene los pies en y = -0,94
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// articulaciones medidas sobre el modelo (mira hacia +Z; su derecha es -X)
const J = {
  raiz: [0, -0.16, 0], columna: [0, 0.06, 0], pecho: [0, 0.3, 0], cabeza: [-0.03, 0.58, 0.02],
  hombroD: [-0.27, 0.48, 0], codoD: [-0.355, 0.27, 0], manoD: [-0.36, 0.01, 0.02],
  caderaD: [-0.11, -0.22, 0], rodillaD: [-0.125, -0.46, 0.01], tobilloD: [-0.125, -0.84, -0.04],
  caderaI: [0.09, -0.22, 0], rodillaI: [0.165, -0.46, 0.01], tobilloI: [0.215, -0.84, -0.04],
};
export const ESPALDA = [0, 0.2, -0.24];   // en el hueso del pecho, entre los omóplatos
const PADRE = { columna: 'raiz', pecho: 'columna', cabeza: 'pecho', hombroD: 'pecho', codoD: 'hombroD', manoD: 'codoD', caderaD: 'raiz', rodillaD: 'caderaD', tobilloD: 'rodillaD', caderaI: 'raiz', rodillaI: 'caderaI', tobilloI: 'rodillaI' };
const NOMBRES = Object.keys(J);
const I = Object.fromEntries(NOMBRES.map((n, i) => [n, i]));

// distancia en XZ al eje de una pierna a la altura y
function ejePierna(lado, y) {
  const c = J['cadera' + lado], r = J['rodilla' + lado], t = J['tobillo' + lado];
  const [a, b] = y > r[1] ? [c, r] : [r, t]; const k = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])));
  return [lerp(a[0], b[0], k), lerp(a[2], b[2], k)];
}

let base = null;   // malla y pesos compartidos por todas las copias
export function prepararPapaNoelPie(escena) {
  if (base) return base;
  let malla = null; escena.traverse(o => { if (o.isMesh && !malla) malla = o; });
  escena.updateMatrixWorld(true);
  const geo = malla.geometry.clone(); geo.applyMatrix4(malla.matrixWorld);
  const P = geo.attributes.position, n = P.count;
  const idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4), brazo = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const w = new Float32Array(NOMBRES.length);
    // cabeza (y la barba, que va con ella)
    const rc = Math.hypot(x + 0.04, z - 0.03);
    let wCab = ss(0.55, 0.63, y) * (1 - ss(0.2, 0.3, rc));
    wCab = Math.max(wCab, ss(0.42, 0.52, y) * ss(0.02, 0.09, z) * (1 - ss(0.1, 0.17, Math.abs(x + 0.05))) * 0.9);
    // brazo derecho: suelto del cuerpo; abajo (la mano) solo lo que queda fuera del abrigo
    const xt = y < 0.06 ? -0.315 : -0.268;
    let wBr = ss(xt + 0.004, xt - 0.01, x) * (1 - ss(0.44, 0.56, y)) * ss(-0.26, -0.2, y) * (1 - wCab);
    brazo[i] = wBr;
    // piernas: por debajo del faldón del abrigo
    let wPi = (1 - ss(-0.3, -0.15, y)) * (1 - wBr);
    const [dx, dz] = ejePierna('D', y), [ix, iz] = ejePierna('I', y);
    const lado = Math.hypot(x - dx, z - dz) < Math.hypot(x - ix, z - iz) ? 'D' : 'I';
    const wTronco = Math.max(0, 1 - wCab - wBr - wPi);
    if (wBr > 0) { const wMano = 1 - ss(-0.03, 0.05, y), wAnte = (1 - ss(0.2, 0.32, y)) - wMano; w[I.manoD] += wBr * wMano; w[I.codoD] += wBr * Math.max(0, wAnte); w[I.hombroD] += wBr * Math.max(0, 1 - wMano - Math.max(0, wAnte)); }
    if (wPi > 0) { const wPie = 1 - ss(-0.86, -0.78, y), wRod = (1 - ss(-0.52, -0.4, y)) - wPie; w[I['tobillo' + lado]] += wPi * wPie; w[I['rodilla' + lado]] += wPi * Math.max(0, wRod); w[I['cadera' + lado]] += wPi * Math.max(0, 1 - wPie - Math.max(0, wRod)); }
    w[I.cabeza] += wCab;
    if (wTronco > 0) { const wPe = ss(0.16, 0.34, y), wCo = ss(-0.06, 0.1, y) - wPe; w[I.pecho] += wTronco * wPe; w[I.columna] += wTronco * Math.max(0, wCo); w[I.raiz] += wTronco * Math.max(0, 1 - wPe - Math.max(0, wCo)); }
    // los 4 huesos que más pesan
    const orden = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let s = 0; for (const k of orden) s += w[k];
    orden.forEach((k, j) => { idx[i * 4 + j] = k; pes[i * 4 + j] = s > 0 ? w[k] / s : (j === 0 ? 1 : 0); });
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pes, 4));
  geo.setAttribute('aBrazo', new THREE.Float32BufferAttribute(brazo, 1));
  const mat = malla.material; mat.metalness = 0.05; mat.roughness = 0.85; if (mat.metalnessMap) mat.metalnessMap = null; mat.emissiveIntensity = 0.25; mat.side = THREE.DoubleSide;
  base = { geo, mat }; return base;
}
// el brazo está pegado al abrigo por dentro: al levantarlo, la tira de malla que los une se estiraría.
// Esa tira (los vértices a medio camino entre brazo y cuerpo) no se dibuja mientras el brazo está separado.
function materialConBrazo(mat0) {
  const mat = mat0.clone(); const u = { uAbre: { value: 0 } };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uAbre = u.uAbre;
    sh.vertexShader = 'attribute float aBrazo;\nvarying float vBrazo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrazo = aBrazo;');
    sh.fragmentShader = 'uniform float uAbre;\nvarying float vBrazo;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (uAbre > 0.5 && vBrazo > 0.02 && vBrazo < 0.98) discard;');
  };
  mat.customProgramCacheKey = () => 'papanoel-brazo';
  return { mat, u };
}

// una copia animable. Devuelve { grupo (pies en y = 0, mira hacia +Z), mano (hueso de la mano derecha), animar(dt, estado) }
export function crearPapaNoelPie(b) {
  const huesos = {};
  for (const n of NOMBRES) { huesos[n] = new THREE.Bone(); huesos[n].name = n; }
  for (const n of NOMBRES) {
    const p = J[n], h = huesos[n];
    if (PADRE[n]) { const q = J[PADRE[n]]; h.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); huesos[PADRE[n]].add(h); } else h.position.set(...p);
  }
  const { mat, u } = materialConBrazo(b.mat);
  const sk = new THREE.SkinnedMesh(b.geo, mat); sk.castShadow = true; sk.frustumCulled = false;
  sk.add(huesos.raiz); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(NOMBRES.map(n => huesos[n])));
  const cuerpo = new THREE.Group(); cuerpo.add(sk); cuerpo.scale.setScalar(ESC); cuerpo.position.y = PIES * ESC;
  const grupo = new THREE.Group(); grupo.add(cuerpo);
  // punto de agarre en la palma (para colgar el saco)
  const agarre = new THREE.Object3D(); agarre.position.set(-0.005, -0.12, 0.02); huesos.manoD.add(agarre);
  // la espalda: de aquí cuelga el saco cuando se lo echa a la espalda (y de su boca sale el paracaídas)
  const espalda = new THREE.Object3D(); espalda.position.set(ESPALDA[0], ESPALDA[1], ESPALDA[2]); huesos.pecho.add(espalda);
  const H = huesos;
  let t = 0, fase = 0, mira = 0, miraT = 0;
  const S = { andar: 0, correr: 0, aire: 0, agache: 0, alcance: 0, carga: 0, saludo: 0, sentado: 0, picado: 0, colgado: 0, tiron: 0 };
  return {
    grupo, huesos, agarre, espalda,
    // e: { vel (m/s), aire (0/1), agache 0..1, alcance 0..1 (brazo hacia el suelo), carga 0..1 (saco al hombro), saludo 0/1, giro, vy }
    animar(dt, e) {
      t += dt; const k = Math.min(1, dt * 8);
      const v = Math.abs(e.vel || 0);
      S.andar = lerp(S.andar, Math.min(1, v / 1.6) * (1 - (e.aire ? 1 : 0)), k);
      S.correr = lerp(S.correr, Math.min(1, Math.max(0, (v - 4) / 4)), k);
      S.aire = lerp(S.aire, e.aire ? 1 : 0, Math.min(1, dt * 6));
      for (const q of ['agache', 'alcance', 'carga', 'saludo', 'sentado', 'picado', 'colgado', 'tiron']) S[q] = e[q] !== undefined ? e[q] : lerp(S[q], 0, k);
      const vib = Math.sin(t * 23) * 0.5 + Math.sin(t * 37 + 1) * 0.5;   // el aire sacude brazos y piernas en la caída
      fase += dt * (v > 0.05 ? (1.6 + v * 0.36) : 0) * Math.sign(e.vel || 1);
      const a = fase * Math.PI;   // un paso por cada media vuelta
      const amp = S.andar * (0.5 + 0.35 * S.correr);
      // mirada: echa vistazos cuando está quieto
      miraT -= dt; if (miraT < 0) { miraT = 2.5 + Math.random() * 3; mira = (Math.random() - 0.5) * 0.8; }
      const mir = mira * (1 - S.andar) * (1 - S.agache);
      // piernas
      const pierna = (lado, sgn) => {
        const s = Math.sin(a + (sgn > 0 ? 0 : Math.PI)), c = Math.cos(a + (sgn > 0 ? 0 : Math.PI));
        let cad = -s * amp * 0.62, rod = Math.max(0, c) * amp * 1.15 + Math.max(0, -s) * amp * 0.2, tob = -Math.max(0, -c) * amp * 0.3;
        // en el aire: rodillas recogidas; agachado: cadera y rodillas dobladas; sentado
        cad = lerp(cad, -0.35 - (sgn > 0 ? 0.15 : -0.05), S.aire); rod = lerp(rod, 0.75, S.aire); tob = lerp(tob, 0.25, S.aire);
        cad = lerp(cad, -1.05, S.agache); rod = lerp(rod, 1.75, S.agache); tob = lerp(tob, -0.55, S.agache);
        cad = lerp(cad, -1.45, S.sentado); rod = lerp(rod, 1.45, S.sentado); tob = lerp(tob, 0.05, S.sentado);
        // en picado: piernas juntas y estiradas, puntas hacia atrás; colgado del paracaídas: piernas sueltas que se balancean
        cad = lerp(cad, 0.1 + vib * 0.03 * sgn, S.picado); rod = lerp(rod, 0.08, S.picado); tob = lerp(tob, 0.55, S.picado);
        cad = lerp(cad, -0.22 + Math.sin(t * 1.3 + (sgn > 0 ? 0 : 1.9)) * 0.1, S.colgado); rod = lerp(rod, 0.28 + Math.sin(t * 1.1 + sgn) * 0.08, S.colgado); tob = lerp(tob, 0.35, S.colgado);
        H['cadera' + lado].rotation.set(cad, 0, sgn > 0 ? 0.02 : -0.02); H['rodilla' + lado].rotation.set(rod, 0, 0); H['tobillo' + lado].rotation.set(tob, 0, 0);
      };
      pierna('D', 1); pierna('I', -1);
      // cadera: bota al andar y baja al agacharse
      const bote = Math.abs(Math.cos(a)) * 0.035 * amp;
      H.raiz.position.y = J.raiz[1] + bote - S.agache * 0.28 - S.sentado * 0.22;
      H.raiz.position.z = J.raiz[2] - S.agache * 0.06;
      H.raiz.rotation.set(0.08 * S.correr * S.andar + S.agache * 0.25, Math.sin(a) * 0.08 * amp, 0);
      const inclina = (e.giro || 0) * 0.1 * S.andar;
      H.columna.rotation.set(0.05 * S.andar + S.agache * 0.45 + S.alcance * 0.25 - S.carga * 0.05 - S.picado * 0.18 + S.colgado * 0.06, -Math.sin(a) * 0.06 * amp, inclina);
      H.pecho.rotation.set(0.02 * S.correr + S.alcance * 0.15 + Math.sin(t * 1.6) * 0.012 * (1 - S.andar) - S.picado * 0.1, -Math.sin(a) * 0.08 * amp, 0);
      H.cabeza.rotation.set(-S.agache * 0.35 - S.alcance * 0.1 + Math.sin(t * 1.1) * 0.02 - S.picado * 0.55 - S.colgado * (0.2 + Math.max(0, Math.sin(t * 0.4)) * 0.35), mir * (1 - S.picado) + (e.giro || 0) * 0.25, 0, 'YXZ');
      // brazo derecho: balanceo al andar, alcanzar el suelo, cargar el saco al hombro o saludar
      let hx = Math.sin(a) * 0.55 * amp, hz = -0.06 - 0.12 * S.aire, cx = -0.15 - 0.35 * S.correr * S.andar;
      hx = lerp(hx, -0.55, S.aire);
      hx = lerp(hx, -1.05, S.alcance); hz = lerp(hz, -0.05, S.alcance); cx = lerp(cx, -0.05, S.alcance);
      hx = lerp(hx, -1.55, S.carga); hz = lerp(hz, -0.25, S.carga); cx = lerp(cx, -2.6, S.carga);
      // en picado el brazo va pegado al cuerpo hacia atrás; colgado, arriba agarrando el mando del paracaídas (tira de él para girar o frenar)
      hx = lerp(hx, 0.5 + vib * 0.05, S.picado); hz = lerp(hz, -0.32 + vib * 0.04, S.picado); cx = lerp(cx, -0.05, S.picado);
      hx = lerp(hx, lerp(-2.75, -1.7, S.tiron), S.colgado); hz = lerp(hz, -0.28, S.colgado); cx = lerp(cx, lerp(-0.3, -1.3, S.tiron), S.colgado);
      const ola = Math.sin(t * 9) * 0.35;
      hx = lerp(hx, -2.7, S.saludo); hz = lerp(hz, -0.35, S.saludo); cx = lerp(cx, -0.6 + ola, S.saludo);
      H.hombroD.rotation.set(hx, 0, hz); u.uAbre.value = Math.min(1, Math.max(0, (Math.hypot(hx, hz * 2) - 0.3) / 0.15)); H.codoD.rotation.set(cx, 0, 0); H.manoD.rotation.set(S.carga * 0.4, 0, S.saludo * 0.3);
    },
  };
}
