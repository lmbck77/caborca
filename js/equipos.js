let ESTADO_E = null;
let categoriaActivaE = null;
let temporadaActivaE = null;
let equipoActivoE = null;

async function iniciarEquipos() {
  ESTADO_E = await cargarDatos();
  renderPatrocinadores(ESTADO_E.patrocinadores);

  // Si venimos de un link directo con ?equipo=ID, abrimos ese equipo de una vez.
  const params = new URLSearchParams(window.location.search);
  const equipoParam = params.get('equipo');

  iniciarSelectorTemporada(ESTADO_E.temporadas, (temp) => {
    temporadaActivaE = temp;
    renderEquipos();
  });

  iniciarTabs(ESTADO_E.categorias, (cat) => {
    categoriaActivaE = cat;
    if (equipoParam && ESTADO_E.equiposPorId[equipoParam]?.categoria_id === cat) {
      equipoActivoE = equipoParam;
    } else {
      equipoActivoE = null;
    }
    renderEquipos();
  });
}

function renderEquipos() {
  if (equipoActivoE) {
    renderDetalleEquipo(equipoActivoE);
  } else {
    renderListaEquipos();
  }
}

function renderListaEquipos() {
  const cont = document.getElementById('contenido');
  if (!categoriaActivaE) return;

  const equipos = ESTADO_E.equipos.filter(e => e.categoria_id === categoriaActivaE);

  if (equipos.length === 0) {
    cont.innerHTML = `<div class="empty">No hay equipos registrados en esta categoría todavía.</div>`;
    return;
  }

  cont.innerHTML = `
    <div class="equipos-grid">
      ${equipos.map(e => `
        <button class="equipo-card" data-id="${e.id}">
          <img src="${RUTA_IMG}${e.logo}" alt="${e.nombre}" loading="lazy">
          <span>${e.nombre}</span>
        </button>
      `).join('')}
    </div>
  `;

  cont.querySelectorAll('.equipo-card').forEach(btn => {
    btn.addEventListener('click', () => {
      equipoActivoE = btn.dataset.id;
      renderDetalleEquipo(equipoActivoE);
    });
  });
}

function juegosDelEquipo(equipoId) {
  return ESTADO_E.juegos.filter(j =>
    j.categoria_id === categoriaActivaE &&
    j.estatus === 'jugado' &&
    (!temporadaActivaE || j.temporada === temporadaActivaE) &&
    (j.local === equipoId || j.visita === equipoId)
  );
}

function resumenEquipo(equipoId) {
  const juegos = juegosDelEquipo(equipoId).filter(j => (j.fase ?? 'regular') === 'regular');
  const r = { jj: 0, g: 0, p: 0, ca: 0, cp: 0 };

  juegos.forEach(j => {
    const esLocal = j.local === equipoId;
    const propio = esLocal ? j.marcador_local : j.marcador_visita;
    const rival = esLocal ? j.marcador_visita : j.marcador_local;

    r.jj++; r.ca += propio; r.cp += rival;
    if (propio > rival) r.g++; else if (rival > propio) r.p++;
  });

  return r;
}

// Acumula bateo y pitcheo de cada jugador del equipo, juego por juego, usando
// la lista que corresponde a ESE equipo en ESE juego (no el roster actual),
// así el historial no se rompe si un jugador cambia de equipo después.
function totalesJugadores(equipoId) {
  const juegos = juegosDelEquipo(equipoId);
  const bateo = {};
  const pitcheo = {};

  juegos.forEach(juego => {
    const esLocal = juego.local === equipoId;
    const listaBateo = esLocal ? (juego.bateo_local ?? []) : (juego.bateo_visita ?? []);
    const listaPitcheo = esLocal ? (juego.pitcheo_local ?? []) : (juego.pitcheo_visita ?? []);

    listaBateo.forEach(b => {
      const jugador = ESTADO_E.jugadoresPorId[b.jugador];
      if (!jugador) return;
      const acc = (bateo[b.jugador] ??= { jugador, jj: 0, vb: 0, ca: 0, h: 0, dobles: 0, triples: 0, hr: 0, ci: 0, bb: 0, k: 0, br: 0 });
      sumaBateo(acc, b);
    });

    listaPitcheo.forEach(p => {
      const jugador = ESTADO_E.jugadoresPorId[p.jugador];
      if (!jugador) return;
      const acc = (pitcheo[p.jugador] ??= { jugador, j: 0, outs: 0, h: 0, c: 0, cl: 0, bb: 0, k: 0, g: 0, p: 0, sv: 0 });
      sumaPitcheo(acc, p);
    });
  });

  const bateoOut = Object.values(bateo).map(b => ({ ...b, ...calculaTasasBateo(b) })).sort((a,b) => b.h - a.h);
  const pitcheoOut = Object.values(pitcheo).map(p => ({ ...p, ...calculaTasasPitcheo(p) })).sort((a,b) => b.k - a.k);

  return { bateoOut, pitcheoOut };
}

function renderDetalleEquipo(equipoId) {
  const cont = document.getElementById('contenido');
  const equipo = ESTADO_E.equiposPorId[equipoId];
  if (!equipo) { equipoActivoE = null; renderListaEquipos(); return; }

  const r = resumenEquipo(equipoId);
  const { bateoOut, pitcheoOut } = totalesJugadores(equipoId);
  const historial = juegosDelEquipo(equipoId).sort((a,b) => b.fecha.localeCompare(a.fecha));

  cont.innerHTML = `
    <button class="volver-btn" id="volver-equipos">← Todos los equipos</button>
    <button class="pdf-btn no-print" id="exportar-pdf">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 18 15 15"/></svg>
      Exportar a PDF
    </button>

    <div class="equipo-detalle-header">
      <img src="${RUTA_IMG}${equipo.logo}" alt="${equipo.nombre}">
      <div>
        <h2 class="display" style="font-size:32px; color:var(--navy);">${equipo.nombre}</h2>
        <div class="mono" style="color:var(--text-dim); font-size:13px;">
          ${r.jj} JJ · ${r.g}-${r.p} · ${fmt3(r.jj ? r.g / r.jj : 0)} · Dif ${r.ca - r.cp >= 0 ? '+' : ''}${r.ca - r.cp}
        </div>
      </div>
    </div>

    <h3 class="lideres__titulo display" style="margin-top:28px;">Bateo del Roster</h3>
    ${bateoOut.length === 0 ? `<div class="empty">Sin jugadores con estadísticas todavía.</div>` : `
      <div class="table-scroll">
        <table class="standing-table">
          <thead><tr><th style="text-align:left;">Jugador</th><th>JJ</th><th>VB</th><th>H</th><th>HR</th><th>CI</th><th>AVG</th><th>OPS</th></tr></thead>
          <tbody>
            ${bateoOut.map(b => `
              <tr>
                <td style="text-align:left;">
                  <a href="${RUTA_IMG}jugador/index.html?id=${b.jugador.id}" class="jugador-link">
                    ${b.jugador.nombre}${b.jugador.numero ? ` <span class="mono" style="color:var(--text-dim); font-weight:400;">#${b.jugador.numero}</span>` : ''}
                  </a>
                </td>
                <td>${b.jj}</td>
                <td class="mono">${b.vb}</td>
                <td class="mono">${b.h}</td>
                <td class="mono">${b.hr}</td>
                <td class="mono">${b.ci}</td>
                <td class="mono">${fmt3(b.avg)}</td>
                <td class="mono" style="font-weight:700;">${fmt3(b.ops)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `}

    ${pitcheoOut.length > 0 ? `
      <h3 class="lideres__titulo display" style="margin-top:28px;">Pitcheo del Roster</h3>
      <div class="table-scroll">
        <table class="standing-table">
          <thead><tr><th style="text-align:left;">Lanzador</th><th>J</th><th>G</th><th>P</th><th>SV</th><th>IP</th><th>K</th><th>ERA</th><th>WHIP</th></tr></thead>
          <tbody>
            ${pitcheoOut.map(p => `
              <tr>
                <td style="text-align:left;">
                  <a href="${RUTA_IMG}jugador/index.html?id=${p.jugador.id}" class="jugador-link">${p.jugador.nombre}</a>
                </td>
                <td>${p.j}</td>
                <td class="mono">${p.g}</td>
                <td class="mono">${p.p}</td>
                <td class="mono">${p.sv}</td>
                <td class="mono">${outsAIp(p.outs)}</td>
                <td class="mono">${p.k}</td>
                <td class="mono">${fmt2(p.era)}</td>
                <td class="mono" style="font-weight:700;">${fmt2(p.whip)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}

    <h3 class="lideres__titulo display" style="margin-top:28px;">Historial de Juegos</h3>
    ${historial.length === 0 ? `<div class="empty">Sin juegos jugados todavía en esta temporada.</div>` : historial.map(j => renderJuegoHistorial(j, equipoId)).join('')}
  `;

  document.getElementById('volver-equipos').addEventListener('click', () => {
    equipoActivoE = null;
    renderListaEquipos();
  });

  document.getElementById('exportar-pdf').addEventListener('click', () => {
    const hoy = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    document.body.dataset.fechaImpresion = hoy;
    window.print();
  });
}

function renderJuegoHistorial(j, equipoId) {
  const esLocal = j.local === equipoId;
  const rival = ESTADO_E.equiposPorId[esLocal ? j.visita : j.local];
  const propio = esLocal ? j.marcador_local : j.marcador_visita;
  const marcadorRival = esLocal ? j.marcador_visita : j.marcador_local;
  const gano = propio > marcadorRival;
  const { texto } = formatearFecha(j.fecha);
  const tieneStats = (((j.bateo_local ?? []).length + (j.bateo_visita ?? []).length) > 0);

  const resumen = `
    <div class="historial-item">
      <span class="historial-item__resultado ${gano ? 'gano' : 'perdio'}">${gano ? 'G' : 'P'}</span>
      <span class="historial-item__rival">${esLocal ? 'vs' : '@'} ${rival?.nombre ?? '—'}</span>
      <span class="mono">${propio}-${marcadorRival}</span>
      <span class="historial-item__fecha mono">${texto}</span>
      ${tieneStats ? '<span class="historial-item__ver">Ver hoja ▾</span>' : ''}
    </div>
  `;

  if (!tieneStats) return resumen;

  return `
    <details class="juego-toggle">
      <summary>${resumen}</summary>
      <div class="juego-detalle">${renderHojaEstadistica(j, ESTADO_E)}</div>
    </details>
  `;
}

iniciarEquipos();
