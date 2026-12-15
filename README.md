# WorldClaus

Juego navideño en el navegador sobre calles reales de cualquier sitio del mundo (las de España salen primero en el buscador). La ciudad es la de Google (Photorealistic 3D Tiles), pintada de noche y con nieve, y las calles, semáforos y farolas salen de OpenStreetMap. Parte del código de WorldDrive.

## Estado

- Eliges desde qué calle empiezas, igual que en WorldDrive.
- Es de noche: cielo con estrellas y luna, farolas encendidas en todas las calles, ventanas con luz y nieve en los tejados, en el suelo y cayendo.
- Sales desde la calle con el trineo de Papá Noel y dos renos y despegas (W/S avanzar y frenar, A/D girar, Espacio subir, Mayús bajar).
- Papá Noel gira la cabeza hacia las curvas, se inclina y se balancea; los renos galopan por el aire y las ruedas giran.
- Pendiente: modo libre y modo contrarreloj repartiendo regalos (saltar del trineo y volar entre las casas).

Necesita internet: la ciudad 3D, el buscador, la descarga de calles y el mapa del GPS vienen de la red.

## Archivos

- `src/inicio.js`: pantalla de inicio, buscador de calles y recientes.
- `src/osm-vivo.js`: búsqueda (Nominatim), descarga de la zona (Overpass), altura del terreno (Open-Meteo) y conversión de OpenStreetMap a datos del juego.
- `src/juego.js`: el juego (noche, farolas, nieve, vuelo, cámaras, GPS y mapa).
- `src/trineo.js`: el trineo y los renos, hechos con código a partir de capturas de referencia, con sus animaciones.
- `src/papanoel.js`: Papá Noel sentado (modelo realista) con un esqueleto sencillo para mover la cabeza y el tronco.
- `public/modelos/`: Papá Noel sentado (`papanoel.glb`) y de pie (`papanoel-de-pie.glb`, para el modo de volar fuera del trineo).
- `tools/preparar_papanoel.py`: pasa las texturas de los modelos de Papá Noel a JPEG para que pesen menos.

## Arrancar en tu PC

Copia `.env.example` a `.env` con tu token de Cesium ion y ejecuta `npm install --legacy-peer-deps` y `npm run dev`.

## Créditos

- Modelos 3D de Papá Noel: aportados por Antonio (generados con IA).

- Imágenes 3D © Google.
- Calles y datos del mapa © colaboradores de OpenStreetMap (ODbL). Búsqueda con Nominatim y descarga con Overpass API.
- Mapa del GPS: teselas de openstreetmap.org (© colaboradores de OpenStreetMap), oscurecidas en el juego.
- Altura del terreno: Open-Meteo. Rutas largas: OSRM (router.project-osrm.org).
