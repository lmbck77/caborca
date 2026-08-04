# JK77 Caborca — Sitio de la Liga de Béisbol

Sitio construido sobre la misma arquitectura del sitio de la Liga de Veteranos
de Básquetbol de Caborca (100% HTML/CSS/JS estático, sin build, sin servidor
ni base de datos). Los datos viven en archivos JSON dentro de `data/` y se
editan desde un panel de administración en `/admin` (sin tocar código),
usando Decap CMS vía DecapBridge — igual que ya conoces.

## Categorías

- Primera Fuerza
- Segunda Fuerza
- Sin Fuerza

## Qué trae el sitio

- **Calendario** (`index.html`) — rol por jornada, resultados y banner de próximo/juego destacado.
- **Standing** (`standing/`) — JJ, G, P, %, CA, CP, Dif y Racha, con desempates oficiales.
- **Equipos** (`equipos/`) — roster con bateo (AVG/OPS) y pitcheo (ERA/WHIP) acumulados, historial de juegos, exportar a PDF.
- **Perfil de Jugador** (`jugador/?id=...`) — totales de temporada, tasas (AVG/OBP/SLG/OPS, ERA/WHIP) y bitácora juego por juego. Se accede desde los links de nombre de jugador en Equipos, Líderes y Dashboard.
- **Rankings** (`rankings/`) — Más Ofensivos, Mejor Pitcheo, Más Jonroneros, Mejor Average, MVP y Campeón, por categoría.
- **Comparar** (`comparar/`) — comparativo de temporada + historial de enfrentamientos entre dos equipos.
- **Playoffs** (`playoffs/`) — llaves de Semifinal y Final a serie de 2 de 3.
- **Líderes** (`lideres/`) — top 10 individuales de bateo (AVG, OBP, SLG, OPS, H, HR, CI, CA, BB, BR, K) y pitcheo (ERA, WHIP, K, G, SV, IP).
- **Dashboard** (`dashboard/`) — panorama general: equipos, jugadores, juegos jugados, carreras totales, próximos juegos y top 3 + líder de average por categoría.
- **Noticias** (`noticias/`) — avisos con imagen.
- **Captura Rápida** (`captura/`) — el roster completo de ambos equipos se carga solo; solo llenas los números. El pitcheo se activa jugador por jugador con la casilla "Lanzó".

## Estructura

```
index.html                    → Calendario
standing/, equipos/, rankings/, comparar/, playoffs/, lideres/,
dashboard/, noticias/, jugador/, captura/  → una carpeta por sección
admin/                         → Panel de administración (Decap CMS)
css/style.css                  → Estilos (paleta negro + dorado + rojo, del escudo JK77)
js/datos.js                    → Motor de datos + helpers de estadísticas de béisbol
js/*.js                        → Lógica de cada sección
data/categorias.json           → Las 3 categorías (no se edita seguido)
data/sedes.json                → Estadio JK77 y campos de Caborca
data/equipos.json              → Equipos, categoría y logo de cada uno
data/roster.json               → Jugadores y sus membresías (categoría+equipo+temporada)
data/juegos_pf.json, _sf.json, _sinf.json → Rol de juegos y estadísticas por categoría
data/playoffs_pf.json, _sf.json, _sinf.json → Series de playoffs por categoría
data/temporadas.json           → Temporadas (crea aquí una nueva antes de usarla en Juegos)
data/noticias.json             → Avisos
data/patrocinadores.json       → Patrocinadores
img/equipos/                   → Logos de equipos + logo de la liga
```

## ⚠️ Antes de publicar

1. **Sube el logo real.** `img/equipos/logo-jk77.png` es un marcador de posición
   generado con la paleta del escudo — reemplázalo con tu PNG real (arrástralo
   directo en GitHub a esa ruta, o desde `/admin` una vez conectado).
2. **Edita `admin/config.yml`**: reemplaza `TU_USUARIO_GITHUB/TU_REPOSITORIO`
   por los datos reales de tu repositorio, e `identity_url` con la URL que te
   dé DecapBridge al conectar este repo (los mismos pasos que ya hiciste para
   LMBCV).
3. **Edita `captura/captura.js`**: reemplaza `OWNER` y `REPO` (líneas 1-2) con
   tu usuario y nombre de repositorio de GitHub, para que el botón "Guardar en
   GitHub" funcione.
4. Sigue los mismos Pasos 1-3 que usaste en LMBCV para subir a GitHub,
   conectar GitHub Pages (o Cloudflare Pages, si terminaste esa migración) y
   activar el panel de administración con DecapBridge.

## Datos de ejemplo incluidos

El sitio viene precargado con datos 100% ficticios para que puedas probar
cada sección de inmediato:

- 24 equipos (8 por categoría) con rosters completos (12-14 jugadores c/u, 315 jugadores en total).
- 90 juegos (30 por categoría): ~22 ya jugados con bateo y pitcheo capturados por jugador, y varios programados a futuro.
- Standing, Rankings, Líderes y Comparar calculados en vivo a partir de esas estadísticas — todo cuadra entre sí porque los totales de equipo y los líderes se derivan de las mismas líneas de bateo/pitcheo por jugador, no de números sueltos.
- Playoffs (Semifinal + Final) ya resueltos por categoría, con MVP de la Final.
- Todo bajo la temporada **2026-2** (marcada como activa). Cuando arranques
  una temporada real, créala en `📅 Temporadas` desde `/admin` y márcala como
  activa — los datos de ejemplo de 2026-2 se quedan como historial, tal como
  pide la liga.

Para borrar los datos de ejemplo y arrancar en limpio, vacía las listas
correspondientes desde `/admin` (Equipos, Jugadores, Juegos, Playoffs) o edita
directamente los JSON en `data/`.

## Modelo de estadísticas

**Bateo** (por jugador, por juego): VB, CA, H, 2B, 3B, HR, CI, BB, K, BR.
AVG, OBP, SLG y OPS se calculan automáticamente a partir de esos números
acumulados — no se capturan directamente.

**Pitcheo** (por jugador, por juego): IP (formato tradicional, ej. `5.1` =
5 entradas y 1 out / un tercio), H, C, CL, BB, K y Decisión (G/P/SV). ERA y
WHIP se calculan automáticamente.

**Equipo**: G, P, % (G / JJ), CA, CP, Dif (CA-CP) y Racha (ej. `G3`, `P2`),
calculados a partir de los juegos jugados — igual que el standing.
