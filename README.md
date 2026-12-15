# WorldClaus

Juego navideño en el navegador sobre calles reales de cualquier sitio del mundo (las de España salen primero en el buscador). La ciudad es la de Google (Photorealistic 3D Tiles), pintada de noche y con nieve, y las calles, semáforos y farolas salen de OpenStreetMap. Parte del código de WorldDrive.

## Estado

- Eliges desde qué calle empiezas, igual que en WorldDrive.
- Es de noche: cielo con estrellas y luna, farolas encendidas en todas las calles, ventanas con luz y nieve en los tejados, en el suelo y cayendo.
- Sales desde la calle con el trineo de Papá Noel y sus 9 renos (ocho en parejas y Rudolph delante, con la nariz roja) y despegas (W/S avanzar y frenar, A/D girar, Espacio subir, Mayús bajar).
- Papá Noel gira la cabeza hacia las curvas, se inclina y se balancea; los renos galopan por el aire con cascabeles en el collar y la cincha, y detrás de Papá Noel va el saco con los regalos.
- Suenan cascabeles suaves (sintetizados en el navegador), más seguidos cuanto más rápido vas. Tecla M para quitar el sonido.
- Pendiente: modo libre y modo contrarreloj repartiendo regalos (saltar del trineo y volar entre las casas).

Necesita internet: la ciudad 3D, el buscador, la descarga de calles y el mapa del GPS vienen de la red.

## Archivos

- `src/inicio.js`: pantalla de inicio, buscador de calles y recientes.
- `src/osm-vivo.js`: búsqueda (Nominatim), descarga de la zona (Overpass), altura del terreno (Open-Meteo) y conversión de OpenStreetMap a datos del juego.
- `src/juego.js`: el juego (noche, farolas, nieve, vuelo, cámaras, GPS y mapa).
- `src/trineo.js`: monta el trineo, los 9 renos, los arneses, los faroles y a Papá Noel (con piezas dibujadas por código mientras cargan los modelos).
- `src/renos.js`: endereza el modelo del reno y le pone un esqueleto (cadera y rodilla en cada pata, y cuello) para que galope.
- `src/papanoel.js`: Papá Noel sentado (modelo realista) con un esqueleto sencillo para mover la cabeza y el tronco.
- `public/modelos/`: Papá Noel sentado (`papanoel.glb`) y de pie (`papanoel-de-pie.glb`, para el modo de volar fuera del trineo).
- `tools/preparar_modelo.py`: pasa las texturas de un modelo a JPEG para que pese menos; `tools/reno_specgloss.py`: adapta el material del reno.

## Arrancar en tu PC

Copia `.env.example` a `.env` con tu token de Cesium ion y ejecuta `npm install --legacy-peer-deps` y `npm run dev`.

## Créditos

- Modelos 3D de Papá Noel: aportados por Antonio (generados con IA).
- Modelo «Reindeer 3D» de soufiane oujihi (Sketchfab), licencia CC BY 4.0, articulado por código.
- Modelo «Holiday decorated Sled» de assetfactory (Sketchfab), licencia Sketchfab Standard.
- Modelo «Jingle Bell | The Polar Express» de Vlad (Sketchfab), licencia CC BY 4.0, recoloreado en latón.
- Modelo «Stylized Christmas Gifts - Boxes, Bags & Sack» de WillowBoxArt (Sketchfab), licencia CC BY 4.0.

- Imágenes 3D © Google.
- Calles y datos del mapa © colaboradores de OpenStreetMap (ODbL). Búsqueda con Nominatim y descarga con Overpass API.
- Mapa del GPS: teselas de openstreetmap.org (© colaboradores de OpenStreetMap), oscurecidas en el juego.
- Altura del terreno: Open-Meteo. Rutas largas: OSRM (router.project-osrm.org).
