// Papá Noel sentado (modelo hecho con IA, una sola malla sin esqueleto).
// Se le pone un esqueleto sencillo (cadera → espalda → cabeza) y se reparte la malla entre los huesos por zonas,
// con transiciones suaves: así puede girar la cabeza, inclinarse en las curvas y balancearse con el galope.
import * as THREE from 'three';

const ESCALA = 0.85;                          // el modelo mide 1,9 unidades sentado con el gorro: queda en ~1,6 m
const CABEZA = new THREE.Vector3(0.08, 0.48, -0.3), ESPALDA = new THREE.Vector3(0, -0.12, -0.35);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function montarPapaNoel(escena) {
  let malla = null; escena.traverse(o => { if (o.isMesh && !malla) malla = o; });
  if (!malla) return null;
  escena.updateMatrixWorld(true);
  const geo = malla.geometry.clone(); geo.applyMatrix4(malla.matrixWorld);
  const P = geo.attributes.position, n = P.count;
  const idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    // cabeza: por encima del cuello y cerca de su eje (los hombros se quedan en la espalda)
    const wc = ss(0.4, 0.56, y) * (1 - ss(0.17, 0.26, Math.hypot(x - CABEZA.x, z - CABEZA.z)));
    // espalda: el tronco por encima del asiento; las rodillas y los pies (delante) se quedan quietos
    const we = (1 - wc) * ss(-0.25, 0.05, y) * (1 - ss(-0.12, 0.08, z) * (1 - ss(0.1, 0.3, y)));
    const wr = Math.max(0, 1 - wc - we);
    idx.set([0, 1, 2, 0], i * 4); pes.set([wr, we, wc, 0], i * 4);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pes, 4));
  const raiz = new THREE.Bone(), espalda = new THREE.Bone(), cabeza = new THREE.Bone();
  raiz.position.set(0, -0.3, -0.3); espalda.position.copy(ESPALDA).sub(raiz.position); cabeza.position.copy(CABEZA).sub(ESPALDA);
  raiz.add(espalda); espalda.add(cabeza);
  const mat = malla.material;
  // el modelo trae metal al máximo y brillo propio: de noche se vería negro o encendido
  mat.metalness = 0.05; mat.roughness = 0.85; if (mat.metalnessMap) mat.metalnessMap = null; mat.emissiveIntensity = 0.25; mat.side = THREE.FrontSide;
  const sk = new THREE.SkinnedMesh(geo, mat); sk.castShadow = true; sk.frustumCulled = false;
  sk.add(raiz); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton([raiz, espalda, cabeza]));
  const grupo = new THREE.Group(); grupo.add(sk); grupo.scale.setScalar(ESCALA);
  let t = 0, mira = 0, inclina = 0;
  return {
    grupo, espalda, cabeza,
    // giro: -1..1 (hacia dónde se gira), vel: m/s
    animar(dt, giro, vel) {
      t += dt;
      mira += ((giro * 0.45 + Math.sin(t * 0.37) * 0.12 * (1 - Math.abs(giro))) - mira) * Math.min(1, dt * 3);   // mira hacia la curva; si no, echa vistazos
      inclina += (-giro * 0.12 - inclina) * Math.min(1, dt * 2.5);
      const bote = Math.sin(t * (2 + Math.min(4, vel * 0.1)) * Math.PI) * 0.025;
      espalda.rotation.set(-0.04 + bote, mira * 0.25, inclina);
      cabeza.rotation.set(-bote * 0.6 + Math.sin(t * 1.1) * 0.02, mira * 0.75, -inclina * 0.5);
    },
  };
}
