// WorldClaus: pantalla de inicio. Se busca una calle de cualquier país (o una reciente) y se descarga esa zona en directo.
import { buscarCalle, prepararCalle, RADIO } from './osm-vivo.js';
import { iniciarPortada } from './portada.js';
const $ = id => document.getElementById(id);
document.documentElement.style.setProperty('--cursor', `url(${import.meta.env.BASE_URL}img/cursor.png) 4 5, auto`); document.documentElement.classList.add('cursor');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function abrirJuego(cfg) {
  document.title = 'WorldClaus · ' + cfg.name; $('plaqueKind').textContent = cfg.region; $('mapName').textContent = cfg.region;
  $('intro1').innerHTML = cfg.p1; $('intro2').innerHTML = cfg.p2;
  if (portada) { try { portada.parar(); } catch (e) { console.warn(e); } portada = null; }
  $('chooser').hidden = true; $('intro').hidden = false;
}
/* ---------- portada animada y modo de juego ---------- */
let portada = null;
// viene de un salto lejano del mapa: se carga directamente la ciudad del destino, sin pasar por el menú
let salto = null; try { salto = JSON.parse(sessionStorage.getItem('worldclaus-salto') || 'null'); sessionStorage.removeItem('worldclaus-salto'); } catch (_) {}
if (!salto) { try { portada = iniciarPortada(); } catch (e) { console.warn('Portada sin 3D', e); } }
let modo = 'libre'; try { modo = localStorage.getItem('worldclaus-modo') === 'reparto' ? 'reparto' : 'libre'; } catch (_) {}
function ponerModo(m, ir) {
  modo = m; try { localStorage.setItem('worldclaus-modo', m); } catch (_) {}
  document.querySelectorAll('.modoM').forEach(b => b.classList.toggle('sel', b.dataset.modo === m));
  $('modoTxt').textContent = m === 'reparto' ? 'Reparto de regalos (5 minutos)' : 'Libre';
  if (ir && portada) portada.irA('#ciudad');
}
document.querySelectorAll('.modoM').forEach(b => b.onclick = () => ponerModo(b.dataset.modo, true));

ponerModo(modo, false);
/* ---------- calles recientes (las que has elegido antes, la última primero) ---------- */
const REC = 'worldclaus-recientes', MAXREC = 15;
function leerRecientes() { try { const a = JSON.parse(localStorage.getItem(REC) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function guardarReciente(sel) {
  const a = leerRecientes().filter(r => !(r.calle === sel.calle && r.lugar === sel.lugar));
  a.unshift({ calle: sel.calle, lugar: sel.lugar, provincia: sel.provincia || '', pais: sel.pais || '', es: !!sel.es, lat: sel.lat, lon: sel.lon });
  try { localStorage.setItem(REC, JSON.stringify(a.slice(0, MAXREC))); } catch (_) {}
}
function pintarLista(res) {
  $('calleRes').innerHTML = res.map((r, i) => `<li><button type="button" data-i="${i}"><b>${esc(r.calle)}</b><span>${esc(r.lugar)}${r.provincia && r.provincia !== r.lugar ? ' · ' + esc(r.provincia) : ''}${r.pais && !r.es ? ' · ' + esc(r.pais) : ''}</span></button></li>`).join('');
  $('calleRes').querySelectorAll('button').forEach(b => b.onclick = () => elegir(res[+b.dataset.i]));
}
function recientes() {
  if (buscando) return; const a = leerRecientes();
  $('calleTxt').textContent = a.length ? 'Calles que has elegido antes:' : 'Todavía no has elegido ninguna calle. Busca una y aparecerá aquí.';
  pintarLista(a);
}

/* ---------- buscador de calles ---------- */
let buscando = false;
async function buscar() {
  const q = $('calleQ').value.trim(); if (!q || buscando) return;
  buscando = true; $('calleGo').disabled = true; $('calleRes').innerHTML = ''; $('calleTxt').textContent = 'Buscando «' + q + '»…';
  try {
    const res = await buscarCalle(q);
    if (!res.length) { $('calleTxt').textContent = 'No encuentro ninguna calle con ese nombre. Prueba a escribirlo de otra forma (por ejemplo «Calle Larga» o «Avenida de la Constitución»).'; return; }
    res.sort((a, b) => (b.es - a.es) || a.lugar.localeCompare(b.lugar, 'es'));   // primero las de España
    $('calleTxt').textContent = res.length === 1 ? 'He encontrado esta calle:' : `Hay ${res.length} sitios con una calle así. Elige dónde empezar:`;
    pintarLista(res);
  } catch (e) {
    $('calleTxt').textContent = 'No he podido buscar: ' + (e.name === 'AbortError' ? 'el buscador tarda demasiado' : e.message) + '. Comprueba la conexión y vuelve a probar.';
  } finally { buscando = false; $('calleGo').disabled = false; }
}
async function elegir(sel, auto) {
  $('calleRes').querySelectorAll('button').forEach(b => b.disabled = true);
  const avisar = auto ? (t => { $('loadTxt').textContent = t; }) : (t => { $('calleTxt').textContent = t + ` (${sel.calle}, ${sel.lugar})`; });
  try {
    const { D, H0, sinCalles } = await prepararCalle(sel, avisar);
    const region = (sel.provincia && sel.provincia !== sel.lugar ? sel.provincia + ' · ' : '') + sel.lugar;
    const cfg = {
      key: 'worldclaus', live: true, sinCalles, modo: auto && auto.modo ? auto.modo : modo, auto: !!auto, name: sel.lugar, title: 'WorldClaus', region, H0, startStreet: sel.calle, pad: 0,
      p1: `Vuela sobre <b>${esc(sel.lugar)}</b>${sel.calle ? ` desde <b>${esc(sel.calle)}</b>` : ''}. Las calles, los semáforos y los edificios de ${(RADIO / 1000).toLocaleString('es')} km a la redonda se acaban de descargar de OpenStreetMap, y las fachadas son las escaneadas por Google.`,
      p2: 'Vuelas con el trineo de Papá Noel y sus nueve renos por toda la ciudad, de noche y con nieve.'
    };
    // las marcas del mapa grande son de la zona anterior: si cambias de sitio, se borran
    try { const o = sel.lat.toFixed(4) + ',' + sel.lon.toFixed(4); if (localStorage.getItem('worldclaus-origen') !== o) { localStorage.removeItem('worldclaus-marcas'); localStorage.setItem('worldclaus-origen', o); } } catch (_) {}
    if (!auto) guardarReciente(sel);
    abrirJuego(cfg); $('loadTxt').textContent = 'Cargando el mapa…';
    window.__MAPDATA = D; window.__CFG = cfg; await import('./juego.js');
  } catch (e) {
    $('calleRes').querySelectorAll('button').forEach(b => b.disabled = false);
    if (auto) { $('loadTxt').textContent = 'No he podido cargar esa zona: ' + e.message + '. Vuelve al menú con «Cambiar calle».'; return; }
    $('calleTxt').textContent = 'No he podido cargar esa zona: ' + (e.name === 'AbortError' ? 'el servidor de mapas tarda demasiado' : e.message) + '. Vuelve a intentarlo en un rato o elige otra.';
  }
}
$('calleGo').onclick = buscar;
$('calleRec').onclick = recientes;
$('calleQ').addEventListener('keydown', e => { if (e.key === 'Enter') buscar(); });

$('bMapa').onclick = () => { location.href = location.pathname; };


/* ---------- salto lejano ---------- */
async function nombreDe(lat, lon) {
  try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=es&lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(5000) }); const j = await r.json(); const a = j.address || {};
    return { calle: a.road || a.pedestrian || '', lugar: a.city || a.town || a.village || a.municipality || a.county || 'Destino', provincia: a.province || a.state || '' }; } catch (_) { return { calle: '', lugar: 'Destino', provincia: '' }; }
}
// mientras se carga la ciudad del destino, el trineo sigue viajando por el túnel de la velocidad de la luz
async function tunelDeCarga() {
  const caja = document.createElement('div'); caja.id = 'tunelCarga'; const cv = document.createElement('canvas'); const txt = document.createElement('p'); txt.textContent = 'Viajando a la velocidad de la luz…';
  caja.append(cv, txt); document.body.appendChild(caja);
  const [THREE, { crearTunel }, { crearTrineo }, { prepararReno }, { montarPapaNoel }, { GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import('three'), import('./hiperespacio.js'), import('./trineo.js'), import('./renos.js'), import('./papanoel.js'),
    import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/loaders/DRACOLoader.js')]);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const T = crearTunel(); let tr = null;
  const L = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')); const B = import.meta.env.BASE_URL + 'modelos/';
  Promise.all([L.loadAsync(B + 'trineo.glb'), L.loadAsync(B + 'reno.glb'), L.loadAsync(B + 'papanoel.glb')]).then(([sl, rn, pn]) => {
    tr = crearTrineo(); tr.ponerModelos(sl.scene, prepararReno(rn.scene)); const p = montarPapaNoel(pn.scene); if (p) tr.ponerPapaNoel(p); T.escena.add(tr.grupo); }).catch(e => console.warn(e));
  let t = 0, viva = true, prev = performance.now();
  const bucle = now => { if (!viva) return; const dt = Math.min(0.05, (now - prev) / 1000); prev = now; t += dt;
    r.setSize(innerWidth, innerHeight, false); T.actualizar(dt, 1, innerWidth / innerHeight);
    if (tr) { tr.grupo.rotation.set(Math.sin(t * 2.1) * 0.05, 0, Math.sin(t * 1.4) * 0.12); tr.animar(dt, 45, Math.sin(t * 1.4) * 0.4); }
    r.render(T.escena, T.camara); requestAnimationFrame(bucle); };
  requestAnimationFrame(bucle);
  const fuera = () => { txt.textContent = ''; caja.style.transition = 'opacity .5s'; caja.style.opacity = '0'; setTimeout(() => { viva = false; r.dispose(); r.forceContextLoss(); caja.remove(); }, 550); };
  addEventListener('worldclaus-llegada', fuera, { once: true });
  return txt;
}
if (salto) {
  tunelDeCarga().then(txt => { const o = $('loadTxt'); new MutationObserver(() => { if (txt.isConnected && txt.textContent) txt.textContent = o.textContent || txt.textContent; }).observe(o, { childList: true, characterData: true, subtree: true }); }).catch(e => console.warn(e));
  $('chooser').hidden = true; $('intro').hidden = false; $('intro1').textContent = 'Viajando a la marca…'; $('intro2').textContent = ''; $('loadTxt').textContent = 'Buscando el sitio…';
  nombreDe(salto.lat, salto.lon).then(n => elegir({ ...n, lat: salto.lat, lon: salto.lon, es: true, radio: 800 }, { modo: salto.modo }));
}
