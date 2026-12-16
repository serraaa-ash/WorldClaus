# WorldClaus

Juego navideño en el navegador del mapa del mundo entero. El modelo es de Google (Photorealistic 3D Tiles), pintada de noche y con nieve, y las calles, semáforos y farolas salen de OpenStreetMap. Parte del código de WorldDrive.

**Jugar:** https://serraaa-ash.github.io/WorldClaus/

## Qué tiene

- Menú principal animado: Papá Noel saludando junto al título, el trineo cruzando el cielo al hacer scroll (GSAP + ScrollTrigger + Lenis) y elección de modo.
- Eliges desde qué calle empiezas, en cualquier sitio del mundo.
- De noche: cielo con estrellas y luna, farolas encendidas, ventanas con luz, nieve cayendo y resplandor en las luces.
- El trineo de Papá Noel con sus 9 renos (Rudolph delante) vuela hasta 200 km/h. Los renos se curvan y miran hacia los giros, las riendas y los tirantes se mueven, y cuando el trineo está parado los renos se quedan quietos.
- Cascabeles y viento que solo suenan cuando te mueves (más fuertes cuanto más rápido).
- Ratón: moverlo mueve la cámara; clic y arrastrar dirige el trineo (a los lados gira; hacia abajo sube y hacia arriba baja, como un avión). Encima del juego no se ve el cursor; en los menús y el mapa sale un cursor navideño.
- F: Papá Noel se levanta, coge el saco de la trasera, se lo echa a la espalda y salta del trineo (también si está en el aire). A pie anda, corre, salta y vuela con magia. F otra vez: el trineo viene a buscarle, sube, se quita el saco de la espalda, lo deja en su sitio y se sienta.
- Si salta desde alto cae en picado, cabeza abajo. Q abre el paracaídas, que sale del saco: se estiran las cuerdas, se infla y vuela con física real (sustentación, resistencia del aire, viento con rachas y Papá Noel balanceándose como un péndulo). A y D giran, S frena para aterrizar suave y W baja más rápido.
- E: lanza un regalo (cae con gravedad y rebota; en el reparto apunta solo al tejado de la casa). L: velocidad de la luz: se abre un portal, el trineo entra en un túnel de energía en 3D y sale por otro portal en la marca del mapa, junto al siguiente regalo o en otra zona.
- Mapa (P): se puede alejar hasta ver el mundo entero y poner una marca en cualquier sitio. Para ir hasta ella se usa la velocidad de la luz; si está muy lejos, el túnel se queda mientras se carga el sitio nuevo. El minimapa va con el norte arriba.
- Modo reparto: 5 minutos para dejar regalos en 15 casas de distintas zonas, marcadas con una luz dorada.
- Menú de pausa (Esc) con partida, controles, audio y gráficos.

Necesita internet: la ciudad 3D, el buscador, la descarga de calles y el mapa del GPS vienen de la red.

## Archivos

- `src/inicio.js`: pantalla de inicio, buscador de calles, recientes y túnel de carga al saltar lejos.
- `src/portada.js`: escena 3D y animaciones del menú principal.
- `src/osm-vivo.js`: búsqueda (Nominatim), descarga de la zona (Overpass), altura del terreno (Open-Meteo) y conversión de OpenStreetMap a datos del juego.
- `src/juego.js`: el juego (noche, farolas, nieve, vuelo, cámaras, GPS, mapa, reparto, regalos, caída en picado y paracaídas).
- `src/hiperespacio.js`: portales y túnel de la velocidad de la luz.
- `src/trineo.js`: monta el trineo, los 9 renos, los arneses, los faroles y a Papá Noel (con piezas dibujadas por código mientras cargan los modelos).
- `src/renos.js`: endereza el modelo del reno y le pone un esqueleto (cadera y rodilla en cada pata, y cuello) para que galope.
- `src/papanoel.js`: Papá Noel sentado (modelo realista) con un esqueleto sencillo para mover la cabeza y el tronco.
- `src/papanoel-pie.js`: Papá Noel de pie con esqueleto montado por código y sus animaciones (andar, correr, saltar, coger el saco, picado y colgado del paracaídas).
- `public/modelos/`: Papá Noel sentado (`papanoel.glb`) y de pie (`papanoel-de-pie.glb`), trineo, reno, cascabel, regalos, pino navideño (`pino.glb`) y paracaídas (`paracaidas.glb`).
- `tools/preparar_modelo.py`: pasa las texturas de un modelo a JPEG para que pese menos; `tools/reno_specgloss.py`: adapta el material del reno.

## Arrancar en tu PC

Para jugar no hace falta poner nada: la web ya lleva el token. Para desarrollarlo en local, copia `.env.example` a `.env` con tu token de Cesium ion y ejecuta `npm install --legacy-peer-deps` y `npm run dev`.

## Créditos

- Modelos 3D de Papá Noel: aportados por Antonio (generados con IA).
- Modelo «Reindeer 3D» de soufiane oujihi (Sketchfab), licencia CC BY 4.0, articulado por código.
- Modelo «Holiday decorated Sled» de assetfactory (Sketchfab), licencia Sketchfab Standard.
- Modelo «Jingle Bell | The Polar Express» de Vlad (Sketchfab), licencia CC BY 4.0, recoloreado en latón.
- Modelo «Stylized Christmas Gifts - Boxes, Bags & Sack» de WillowBoxArt (Sketchfab), licencia CC BY 4.0.
- Modelo «Pino Navideño» de Marckz Marchan (Sketchfab), licencia CC BY 4.0, en el menú principal.
- Modelo del paracaídas y cursor navideño: aportados por Antonio.
- Sonidos de cascabeles y de viento: aportados por Antonio.

- Imágenes 3D © Google.
- Calles y datos del mapa © colaboradores de OpenStreetMap (ODbL). Búsqueda con Nominatim y descarga con Overpass API.
- Mapa del GPS: teselas de openstreetmap.org (© colaboradores de OpenStreetMap), oscurecidas en el juego.
- Altura del terreno: Open-Meteo. Rutas largas: OSRM (router.project-osrm.org).
