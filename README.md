# WorldClaus

Juego navideño en el navegador del mapa del mundo entero. El modelo es de Google (Photorealistic 3D Tiles), pintada de noche y con nieve, y las calles, semáforos y farolas salen de OpenStreetMap. Parte del código de WorldDrive.

**Jugar:** https://serraaa-ash.github.io/WorldClaus/

## Qué tiene

- Menú principal animado: Papá Noel saludando junto al título, el trineo cruzando el cielo al hacer scroll (GSAP + ScrollTrigger + Lenis) y elección de modo.
- Eliges desde qué calle empiezas, en cualquier sitio del mundo.
- De noche: cielo con estrellas y luna, farolas encendidas, ventanas con luz, nieve cayendo y resplandor en las luces.
- El trineo de Papá Noel con sus 9 renos (Rudolph delante) vuela hasta 200 km/h. Los renos se curvan y miran hacia los giros, las riendas y los tirantes se mueven, y cuando el trineo está parado los renos se quedan quietos.
- Cascabeles y viento que solo suenan cuando te mueves (más fuertes cuanto más rápido).
- F: Papá Noel se levanta, coge el saco de la trasera, se lo echa al hombro y salta del trineo (también si está en el aire). A pie anda, corre, salta y vuela con magia. F otra vez: el trineo viene a buscarle, sube, deja el saco y se sienta.
- E: lanza un regalo (cae con gravedad y rebota; en el reparto apunta solo al tejado de la casa). L: velocidad de la luz: se abre un portal, el trineo entra en un túnel de energía en 3D y sale por otro portal en la marca del mapa, junto al siguiente regalo o en otra zona.
- Dos mundos: «Ciudad real» (modelo 3D de Google) y «Ciudad nevada» (la ciudad la construye el juego con OpenStreetMap: edificios texturizados con ventanas encendidas, tejados nevados con chimeneas, aceras, árboles, guirnaldas de luces y sombras de la luna).
- Modo reparto: 5 minutos para dejar regalos en 15 casas de distintas zonas, marcadas con una luz dorada.
- Menú de pausa (Esc) con partida, controles, audio y gráficos.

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
- Sonidos de cascabeles y de viento: aportados por Antonio.

- Imágenes 3D © Google.
- Calles y datos del mapa © colaboradores de OpenStreetMap (ODbL). Búsqueda con Nominatim y descarga con Overpass API.
- Mapa del GPS: teselas de openstreetmap.org (© colaboradores de OpenStreetMap), oscurecidas en el juego.
- Altura del terreno: Open-Meteo. Rutas largas: OSRM (router.project-osrm.org).
