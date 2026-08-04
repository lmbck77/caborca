// Carga los archivos de datos del sitio. Equipos, juegos y playoffs viven
// separados por categoría (así el panel /admin solo ofrece equipos de esa
// categoría, y cada bracket de playoffs es independiente).
// Basado en la arquitectura de la Liga de Veteranos de Básquetbol de Caborca,
// adaptado a béisbol para JK77 Caborca.

const RUTA_IMG = window.RUTA_IMG || '';
const CATS = ['pf', 'sf', 'sinf'];

// fetch con tiempo límite y reintento. En datos móviles una petición se puede
// quedar "colgada" sin fallar ni responder nunca, así que cada una tiene
// máximo 9s por intento (2 intentos) antes de seguir con datos vacíos.
async function fetchJSON(url, valorPorDefecto = {}, intentos = 2) {
  for (let i = 0; i < intentos; i++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      clearTimeout(timeoutId);
      if (i === intentos - 1) {
        console.warn('No se pudo cargar', url, err);
        return valorPorDefecto;
      }
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return valorPorDefecto;
}

async function cargarDatos() {
  const [categoriasRaw, sedesData, patrociniosData, temporadasData, equiposData, rosterData, ...resto] = await Promise.all([
    fetchJSON('data/categorias.json', []),
    fetchJSON('data/sedes.json', { sedes: [] }),
    fetchJSON('data/patrocinadores.json', { patrocinadores: [] }),
    fetchJSON('data/temporadas.json', { temporadas: [] }),
    fetchJSON('data/equipos.json', { equipos: [] }),
    fetchJSON('data/roster.json', { jugadores: [] }),
    ...CATS.map(c => fetchJSON(`data/juegos_${c}.json`, { juegos: [] })),
    ...CATS.map(c => fetchJSON(`data/playoffs_${c}.json`, { series: [] })),
  ]);

  const categorias = Array.isArray(categoriasRaw) ? categoriasRaw : [];
  const temporadas = temporadasData.temporadas ?? [];

  const juegosPorCat = resto.slice(0, CATS.length);
  const playoffsPorCat = resto.slice(CATS.length);

  const sedes = sedesData.sedes ?? sedesData;
  const patrocinadores = patrociniosData.patrocinadores ?? patrociniosData ?? [];

  // Equipos: cada equipo vive en UN solo registro y puede pertenecer a varias
  // categorías a la vez. Se "despliega" una fila por categoría para que el
  // resto del sitio filtre por una sola categoria_id sin cambios.
  const equipos = (equiposData.equipos ?? []).flatMap(e =>
    (e.categorias ?? []).map(catId => ({ ...e, categoria_id: catId }))
  );

  // Jugadores: un registro por persona, una fila por membresía (categoría +
  // equipo + temporada).
  const jugadores = (rosterData.jugadores ?? []).flatMap(j =>
    (j.membresias ?? []).map(m => ({
      id: j.id,
      nombre: j.nombre,
      numero: j.numero,
      categoria_id: m.categoria_id,
      equipo_id: m.equipo_id,
      temporada: m.temporada,
    }))
  );

  const juegos = CATS.flatMap((cat, i) =>
    (juegosPorCat[i].juegos ?? []).map(j => ({ ...j, categoria_id: cat }))
  );
  const playoffs = CATS.flatMap((cat, i) =>
    (playoffsPorCat[i].series ?? []).map(s => ({ ...s, categoria_id: cat }))
  );

  const equiposPorId = Object.fromEntries(equipos.map(e => [e.id, e]));
  const sedesPorId = Object.fromEntries(sedes.map(s => [s.id, s]));
  const jugadoresPorId = Object.fromEntries(jugadores.map(j => [j.id, j]));

  return { categorias, sedes, equipos, juegos, playoffs, jugadores, temporadas, patrocinadores, equiposPorId, sedesPorId, jugadoresPorId };
}

// ============ Helpers de estadísticas de béisbol ============

// Entradas lanzadas: se guardan como outs enteros internamente para sumar
// bien, pero se muestran/capturan en notación tradicional (5.1 = 5 y 1/3).
function ipAOuts(ip) {
  const entero = Math.floor(Number(ip) || 0);
  const decimal = Math.round(((Number(ip) || 0) - entero) * 10);
  return entero * 3 + Math.min(decimal, 2);
}
function outsAIp(outs) {
  const o = Math.max(0, Math.round(outs));
  const entero = Math.floor(o / 3);
  const resto = o % 3;
  return Number((entero + resto / 10).toFixed(1));
}

// Acumula una línea de bateo dentro de un objeto acumulador
function sumaBateo(acc, b) {
  acc.jj = (acc.jj ?? 0) + 1;
  acc.vb = (acc.vb ?? 0) + Number(b.vb ?? 0);
  acc.ca = (acc.ca ?? 0) + Number(b.ca ?? 0);
  acc.h = (acc.h ?? 0) + Number(b.h ?? 0);
  acc.dobles = (acc.dobles ?? 0) + Number(b.dobles ?? 0);
  acc.triples = (acc.triples ?? 0) + Number(b.triples ?? 0);
  acc.hr = (acc.hr ?? 0) + Number(b.hr ?? 0);
  acc.ci = (acc.ci ?? 0) + Number(b.ci ?? 0);
  acc.bb = (acc.bb ?? 0) + Number(b.bb ?? 0);
  acc.k = (acc.k ?? 0) + Number(b.k ?? 0);
  acc.br = (acc.br ?? 0) + Number(b.br ?? 0);
  return acc;
}

// Calcula AVG/OBP/SLG/OPS a partir de un acumulado de bateo
function calculaTasasBateo(acc) {
  const vb = acc.vb ?? 0, h = acc.h ?? 0, bb = acc.bb ?? 0;
  const dobles = acc.dobles ?? 0, triples = acc.triples ?? 0, hr = acc.hr ?? 0;
  const tb = (h - dobles - triples - hr) * 1 + dobles * 2 + triples * 3 + hr * 4;
  const avg = vb > 0 ? h / vb : 0;
  const obp = (vb + bb) > 0 ? (h + bb) / (vb + bb) : 0;
  const slg = vb > 0 ? tb / vb : 0;
  const ops = obp + slg;
  return { avg, obp, slg, ops, tb };
}

function fmt3(n) {
  if (!isFinite(n)) return '.000';
  const s = n.toFixed(3);
  return n < 1 ? s.replace(/^0/, '') : s;
}

// Acumula una línea de pitcheo (guardando outs internamente)
function sumaPitcheo(acc, p) {
  acc.j = (acc.j ?? 0) + 1;
  acc.outs = (acc.outs ?? 0) + ipAOuts(p.ip);
  acc.h = (acc.h ?? 0) + Number(p.h ?? 0);
  acc.c = (acc.c ?? 0) + Number(p.c ?? 0);
  acc.cl = (acc.cl ?? 0) + Number(p.cl ?? 0);
  acc.bb = (acc.bb ?? 0) + Number(p.bb ?? 0);
  acc.k = (acc.k ?? 0) + Number(p.k ?? 0);
  if (p.decision === 'G') acc.g = (acc.g ?? 0) + 1;
  if (p.decision === 'P') acc.p = (acc.p ?? 0) + 1;
  if (p.decision === 'SV') acc.sv = (acc.sv ?? 0) + 1;
  return acc;
}

function calculaTasasPitcheo(acc) {
  const outs = acc.outs ?? 0;
  const ipDecimal = outs / 3; // para el cálculo real de ERA/WHIP se usa el valor exacto en tercios
  const era = ipDecimal > 0 ? (acc.cl ?? 0) * 9 / ipDecimal : 0;
  const whip = ipDecimal > 0 ? ((acc.bb ?? 0) + (acc.h ?? 0)) / ipDecimal : 0;
  return { era, whip, ip: outsAIp(outs) };
}

function fmt2(n) {
  return isFinite(n) ? n.toFixed(2) : '0.00';
}

// Resuelve el nombre a mostrar como MVP
function nombreMVP(juego, jugadoresPorId) {
  if (juego.mvp_jugador && jugadoresPorId[juego.mvp_jugador]) {
    return jugadoresPorId[juego.mvp_jugador].nombre;
  }
  return juego.mvp_nombre || null;
}

// Hoja de estadísticas completa de un juego: marcador, líneas de bateo y
// pitcheo de ambos equipos. Se usa en Calendario, Equipos y Comparar.
function renderHojaEstadistica(juego, ESTADO) {
  const local = ESTADO.equiposPorId[juego.local];
  const visita = ESTADO.equiposPorId[juego.visita];

  const bateoLocal = juego.bateo_local ?? [];
  const bateoVisita = juego.bateo_visita ?? [];
  const pitcheoLocal = juego.pitcheo_local ?? [];
  const pitcheoVisita = juego.pitcheo_visita ?? [];

  const nombreJ = (id) => ESTADO.jugadoresPorId[id]?.nombre ?? '—';

  const tablaBateo = (nombreEquipo, lista) => `
    <div class="hoja__equipo">
      <h4 class="hoja__equipo-nombre">${nombreEquipo} · Bateo</h4>
      ${lista.length === 0 ? '<div class="empty" style="padding:16px;">Sin estadísticas capturadas.</div>' : `
        <div class="table-scroll">
          <table class="standing-table">
            <thead><tr><th style="text-align:left;">Jugador</th><th>VB</th><th>H</th><th>CA</th><th>CI</th><th>BB</th><th>K</th></tr></thead>
            <tbody>
              ${lista.map(b => `
                <tr>
                  <td style="text-align:left;">${nombreJ(b.jugador)}</td>
                  <td class="mono">${b.vb ?? 0}</td>
                  <td class="mono">${b.h ?? 0}</td>
                  <td class="mono">${b.ca ?? 0}</td>
                  <td class="mono">${b.ci ?? 0}</td>
                  <td class="mono">${b.bb ?? 0}</td>
                  <td class="mono">${b.k ?? 0}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  const tablaPitcheo = (nombreEquipo, lista) => lista.length === 0 ? '' : `
    <div class="hoja__equipo">
      <h4 class="hoja__equipo-nombre">${nombreEquipo} · Pitcheo</h4>
      <div class="table-scroll">
        <table class="standing-table">
          <thead><tr><th style="text-align:left;">Lanzador</th><th>IP</th><th>H</th><th>C</th><th>CL</th><th>BB</th><th>K</th><th>Dec</th></tr></thead>
          <tbody>
            ${lista.map(p => `
              <tr>
                <td style="text-align:left;">${nombreJ(p.jugador)}</td>
                <td class="mono">${p.ip ?? 0}</td>
                <td class="mono">${p.h ?? 0}</td>
                <td class="mono">${p.c ?? 0}</td>
                <td class="mono">${p.cl ?? 0}</td>
                <td class="mono">${p.bb ?? 0}</td>
                <td class="mono">${p.k ?? 0}</td>
                <td class="mono">${p.decision || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Líderes del encuentro
  const todosBateo = [...bateoLocal, ...bateoVisita];
  const liderH = todosBateo.length ? [...todosBateo].sort((a,b) => (b.h??0) - (a.h??0))[0] : null;
  const liderHR = todosBateo.filter(b => (b.hr ?? 0) > 0).sort((a,b) => b.hr - a.hr)[0];
  const liderCI = todosBateo.length ? [...todosBateo].sort((a,b) => (b.ci??0) - (a.ci??0))[0] : null;

  return `
    <div class="hoja">
      <div class="hoja__marcador">
        <span>${local?.nombre ?? ''}</span>
        <span class="mono" style="font-family:'Teko',sans-serif; font-size:26px;">${juego.marcador_local} – ${juego.marcador_visita}</span>
        <span>${visita?.nombre ?? ''}</span>
      </div>
      <div class="hoja__equipos">
        ${tablaBateo(local?.nombre ?? 'Local', bateoLocal)}
        ${tablaBateo(visita?.nombre ?? 'Visita', bateoVisita)}
      </div>
      <div class="hoja__equipos" style="margin-top:14px;">
        ${tablaPitcheo(local?.nombre ?? 'Local', pitcheoLocal)}
        ${tablaPitcheo(visita?.nombre ?? 'Visita', pitcheoVisita)}
      </div>
      ${todosBateo.length > 0 ? `
        <div class="hoja__lideres">
          ${liderH ? `<div>⚾ Más hits: <b>${nombreJ(liderH.jugador)}</b> (${liderH.h ?? 0})</div>` : ''}
          ${liderHR ? `<div>💥 Jonrón: <b>${nombreJ(liderHR.jugador)}</b> (${liderHR.hr})</div>` : ''}
          ${liderCI && liderCI.ci > 0 ? `<div>🏃 Más impulsadas: <b>${nombreJ(liderCI.jugador)}</b> (${liderCI.ci})</div>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// Genera un selector de temporada (<select>) dentro de #temporada-selector.
function iniciarSelectorTemporada(temporadas, callback) {
  const cont = document.getElementById('temporada-selector');
  if (!cont) return () => null;

  if (!temporadas || temporadas.length === 0) {
    cont.innerHTML = '';
    callback(null);
    return () => null;
  }

  const ordenadas = [...temporadas].sort((a,b) => b.id.localeCompare(a.id));
  const porDefecto = ordenadas.find(t => String(t.activa) === 'true')?.id ?? ordenadas[0].id;

  cont.innerHTML = `
    <select id="temporada-select" class="temporada-select">
      ${ordenadas.map(t => `<option value="${t.id}" ${t.id === porDefecto ? 'selected' : ''}>${t.nombre}</option>`).join('')}
    </select>
  `;

  const select = document.getElementById('temporada-select');
  select.addEventListener('change', () => callback(select.value));
  callback(porDefecto);
  return () => select.value;
}

function renderPatrocinadores(patrocinadores) {
  const cont = document.getElementById('patrocinadores');
  if (!cont || !patrocinadores || patrocinadores.length === 0) { if (cont) cont.innerHTML = ''; return; }
  cont.innerHTML = `
    <div class="patrocinadores__label">Con el apoyo de</div>
    <div class="patrocinadores__grid">
      ${patrocinadores.map(p => `
        <a href="${p.url || '#'}" target="_blank" rel="noopener">
          <img src="${RUTA_IMG}${p.logo}" alt="${p.nombre}" loading="lazy">
        </a>
      `).join('')}
    </div>
  `;
}

// Genera las pestañas de categoría y engancha el cambio de pestaña activa.
function iniciarTabs(categorias, callback, opciones = {}) {
  const cats = [...categorias].sort((a,b) => a.orden - b.orden);
  let activa = opciones.incluirTodos ? null : cats[0]?.id;

  const tabs = document.getElementById('tabs');
  const botonTodos = opciones.incluirTodos
    ? `<button class="tab ${activa === null ? 'is-active' : ''}" data-cat="">Todos</button>`
    : '';

  tabs.innerHTML = botonTodos + cats.map(c => `
    <button class="tab ${c.id === activa ? 'is-active' : ''}" data-cat="${c.id}">${c.nombre}</button>
  `).join('');

  tabs.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activa = btn.dataset.cat || null;
      tabs.querySelectorAll('.tab').forEach(b => b.classList.toggle('is-active', b === btn));
      callback(activa);
    });
  });

  callback(activa);
  return () => activa;
}

const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

function formatearFecha(fechaISO) {
  const [y,m,d] = fechaISO.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  return {
    diaSemana: DIAS[fecha.getDay()],
    texto: `${d} de ${MESES[m - 1]}`,
    fecha
  };
}
