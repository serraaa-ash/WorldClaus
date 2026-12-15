// Renos de Papá Noel. El modelo («Reindeer 3D» de soufiane oujihi, CC BY 4.0) es una sola malla sin esqueleto:
// aquí se endereza, se pone a escala (2 m con los cuernos) y se le monta un esqueleto con cadera y rodilla en cada pata
// y un cuello. Todos los renos comparten la malla; cada uno lleva su esqueleto para galopar a su ritmo.
import * as THREE from 'three';

// alineación medida sobre el modelo original: centro del cuerpo, giro y escala
const C0 = [-0.00236436, 0.00339941], GIRO = -34.54162799879233 * Math.PI / 180, Y0 = -0.00011, ESC = 29.46810078090467;
// eje de cada pata (x, z) a 0,1 / 0,35 / 0,6 m de altura, ya alineado (+Z hacia delante, +X a la izquierda)
const PATAS = [
  { nom: 'DI', del: 1, p: [[0.13, 0.658], [0.127, 0.563], [0.086, 0.362]] },
  { nom: 'DD', del: 1, p: [[-0.071, 0.412], [-0.105, 0.447], [-0.102, 0.395]] },
  { nom: 'TI', del: 0, p: [[0.061, -0.425], [0.065, -0.437], [0.089, -0.264]] },
  { nom: 'TD', del: 0, p: [[-0.053, -0.497], [-0.075, -0.479], [-0.106, -0.303]] },
];
const ALT = [0.1, 0.35, 0.6], CADERA = 0.64, RODILLA = 0.33, CUELLO = new THREE.Vector3(0, 1.0, 0.45);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function ejePata(pt, y) { const k = y <= ALT[1] ? 0 : 1, t = Math.min(1, Math.max(0, (y - ALT[k]) / (ALT[k + 1] - ALT[k]))); return [pt.p[k][0] + (pt.p[k + 1][0] - pt.p[k][0]) * t, pt.p[k][1] + (pt.p[k + 1][1] - pt.p[k][1]) * t]; }

// prepara la malla compartida (una vez)
export function prepararReno(escena) {
  let malla = null; escena.traverse(o => { if (o.isMesh && !malla) malla = o; });
  escena.updateMatrixWorld(true);
  const geo = malla.geometry.clone(); geo.applyMatrix4(malla.matrixWorld);
  const P = geo.attributes.position, N = geo.attributes.normal, n = P.count, cg = Math.cos(GIRO), sg = Math.sin(GIRO);
  for (let i = 0; i < n; i++) {
    const X = P.getX(i) - C0[0], Z = P.getZ(i) - C0[1];
    P.setXYZ(i, (cg * X + sg * Z) * ESC, (P.getY(i) - Y0) * ESC, (-sg * X + cg * Z) * ESC);
    if (N) { const nx = N.getX(i), nz = N.getZ(i); N.setXYZ(i, cg * nx + sg * nz, N.getY(i), -sg * nx + cg * nz); }
  }
  // cabeza: centro y punta del hocico (para enderezarla y para la nariz de Rudolph)
  let hx = 0, hz = 0, hn = 0, nariz = new THREE.Vector3(0, 0, -9);
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (y > 1.2 && y < 1.6) { hx += x; hz += z; hn++; if (z > nariz.z) nariz.set(x, y, z); } }
  hx /= hn; hz /= hn;
  // pesos: cada vértice bajo la barriga va a la pata más cercana (cadera arriba, rodilla abajo); el cuello lleva la cabeza
  const idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const wPata = 1 - ss(0.56, 0.74, y);
    let mejor = 0, md = 1e9; PATAS.forEach((pt, k) => { const [px, pz] = ejePata(pt, Math.min(y, 0.6)); const d = Math.hypot(x - px, z - pz); if (d < md) { md = d; mejor = k; } });
    const wRod = wPata * (1 - ss(0.28, 0.4, y)), wCad = wPata - wRod;
    const wCue = (1 - wPata) * ss(0.25, 0.55, z) * ss(0.8, 1.1, y);
    const wRaiz = Math.max(0, 1 - wPata - wCue);
    idx.set([0, 1, 2 + mejor * 2, 3 + mejor * 2], i * 4); pes.set([wRaiz, wCue, wCad, wRod], i * 4);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pes, 4));
  geo.computeBoundingSphere();
  const mat = malla.material; mat.side = THREE.FrontSide; mat.metalness = 0; mat.roughness = 0.85;
  return { geo, mat, giroCabeza: Math.atan2(hx - CUELLO.x, hz - CUELLO.z), nariz };
}

// un reno con su esqueleto; rudolph: con la nariz roja que brilla
export function crearReno(base, rudolph) {
  const raiz = new THREE.Bone(), cuello = new THREE.Bone(); raiz.add(cuello); cuello.position.copy(CUELLO);
  const bones = [raiz, cuello], patas = [];
  for (const pt of PATAS) {
    const [cx, cz] = ejePata(pt, 0.6), [rx, rz] = ejePata(pt, RODILLA);
    const cad = new THREE.Bone(), rod = new THREE.Bone(); cad.position.set(cx, CADERA, cz); rod.position.set(rx - cx, RODILLA - CADERA, rz - cz);
    raiz.add(cad); cad.add(rod); bones.push(cad, rod); patas.push({ cad, rod, del: pt.del, izq: pt.p[0][0] > 0 });
  }
  const sk = new THREE.SkinnedMesh(base.geo, base.mat); sk.castShadow = true; sk.frustumCulled = false;
  sk.add(raiz); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(bones));
  const grupo = new THREE.Group(); grupo.add(sk);
  if (rudolph) {
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }));
    nariz.position.copy(base.nariz).sub(CUELLO).add(new THREE.Vector3(0, 0, 0.01)); cuello.add(nariz);
    const luz = new THREE.PointLight('#ff3020', 1.2, 3, 1.8); nariz.add(luz);
  }
  const fase = Math.random();
  let t = 0, fz = 0, mira = 0, miraT = 0, ciclo = 0;
  return {
    grupo, cuello,
    // ritmo: galopes por segundo; fuerza 0..1 (0 = quieto, de pie); giro -1..1 (cuello hacia la curva)
    animar(dt, ritmo, fuerza = 1, giro = 0) {
      t += dt; fz += (fuerza - fz) * Math.min(1, dt * 4);
      ciclo += dt * ritmo * (0.25 + 0.75 * fz);
      const a0 = (ciclo + fase) * Math.PI * 2;
      // quieto: respira, mueve un poco la cabeza y de vez en cuando mira a un lado
      miraT -= dt; if (miraT < 0) { miraT = 2 + Math.random() * 4; mira = (Math.random() - 0.5) * 0.7 * (1 - fz); }
      const resp = Math.sin(t * 1.7 + fase * 6) * 0.006;
      raiz.position.y = Math.sin(a0 * 2) * 0.04 * fz + resp; raiz.rotation.x = Math.sin(a0 + 0.6) * 0.035 * fz;
      raiz.rotation.z = -giro * 0.08 * fz;
      const giroCuello = giro * 0.35 + mira;
      cuello.rotation.set(Math.sin(a0 * 2 + 1.2) * 0.06 * fz + (1 - fz) * (0.05 + Math.sin(t * 0.6 + fase * 4) * 0.04), -base.giroCabeza + giroCuello * (fz > 0.5 ? 1 : 0.8), 0, 'YXZ');
      for (const p of patas) {
        const a = a0 + (p.del ? 0 : Math.PI * 0.5) + (p.izq ? 0 : Math.PI * 0.18);
        // en las curvas, las patas de fuera dan zancadas más largas
        const lado = (p.izq ? 1 : -1) * giro, amp = fz * (1 + lado * 0.25);
        p.cad.rotation.x = (Math.sin(a) * (p.del ? 0.55 : 0.5) - (p.del ? 0.15 : -0.1)) * amp;
        p.rod.rotation.x = (p.del ? Math.max(0, Math.cos(a)) * 1.2 : -Math.max(0, -Math.cos(a)) * 1.0) * amp;
      }
    },
  };
}
