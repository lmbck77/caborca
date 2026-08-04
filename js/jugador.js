let ESTADO_J = null;

async function iniciarJugador() {
  ESTADO_J = await cargarDatos();
  renderPatrocinadores(ESTADO_J.patrocinadores);

  const params = new URLSearchParams(window.location.search);
  const jugadorId = params.get('id');

  if (!jugadorId) {
    document.getElementById('contenido').innerHTML = `<div class="empty">No se indicó qué jugador mostrar.</div>`;
    return;
  }

  renderJugador(jugadorId);
}

function juegosDeJugador(jugadorId) {
  // Encuentra, para cada juego jugado, si el jugador bateó o lanzó, y de qué
  // equipo (usando la lista guardada en ESE juego, no el roster actual).
  return ESTADO_J.juegos
    .filter(j => j.estatus === 'jugado')
    .map(j => {
      const esLocalBateo = (j.bateo_local ?? []).some(b => b.jugador === jugadorId);
      const esVisitaBateo = (j.bateo_visita ?? []).some(b => b.jugador === jugadorId);
      const esLocalPitcheo = (j.pitcheo_local ?? []).some(p => p.jugador === jugadorId);
      const esVisitaPitcheo = (j.pitcheo_visita ?? []).some(p => p.jugador === jugadorId);
      if (!esLocalBateo && !esVisitaBateo && !esLocalPitcheo && !esVisitaPitcheo) return null;

      const equipoId = esLocalBateo || esLocalPitcheo ? j.local : j.visita;
      const lineaBateo = [...(j.bateo_local ?? []), ...(j.bateo_visita ?? [])].find(b => b.jugador === jugadorId);
      const lineaPitcheo = [...(j.pitcheo_local ?? []), ...(j.pitcheo_visita ?? [])].find(p => p.jugador === jugadorId);

      return { juego: j, equipoId, lineaBateo, lineaPitcheo };
    })
    .filter(Boolean)
    .sort((a, b) => b.juego.fecha.localeCompare(a.juego.fecha));
}

function renderJugador(jugadorId) {
  const cont = document.getElementById('contenido');

  const membresias = ESTADO_J.jugadores.filter(j => j.id === jugadorId);
  if (membresias.length === 0) {
    cont.innerHTML = `<div class="empty">No se encontró información de este jugador.</div>`;
    return;
  }

  const infoBase = membresias[0];
  const membresiaActual = [...membresias].sort((a,b) => (b.temporada || '').localeCompare(a.temporada || ''))[0];
  const equipoActual = ESTADO_J.equiposPorId[membresiaActual.equipo_id];
  const categoriaActual = ESTADO_J.categorias.find(c => c.id === membresiaActual.categoria_id);

  const apariciones = juegosDeJugador(jugadorId);

  const totalesBateo = apariciones.reduce((acc, a) => {
    if (a.lineaBateo) sumaBateo(acc, a.lineaBateo);
    return acc;
  }, { jj: 0, vb: 0, ca: 0, h: 0, dobles: 0, triples: 0, hr: 0, ci: 0, bb: 0, k: 0, br: 0 });
  const tasasBateo = calculaTasasBateo(totalesBateo);

  const totalesPitcheo = apariciones.reduce((acc, a) => {
    if (a.lineaPitcheo) sumaPitcheo(acc, a.lineaPitcheo);
    return acc;
  }, { j: 0, outs: 0, h: 0, c: 0, cl: 0, bb: 0, k: 0, g: 0, p: 0, sv: 0 });
  const tasasPitcheo = calculaTasasPitcheo(totalesPitcheo);

  const tieneBateo = totalesBateo.jj > 0;
  const tienePitcheo = totalesPitcheo.j > 0;

  cont.innerHTML = `
    <a href="${RUTA_IMG}equipos/index.html${equipoActual ? '?equipo=' + equipoActual.id : ''}" class="volver-btn">← Volver a ${equipoActual?.nombre ?? 'equipos'}</a>

    <div class="equipo-detalle-header">
      ${equipoActual ? `<img src="${RUTA_IMG}${equipoActual.logo}" alt="${equipoActual.nombre}">` : ''}
      <div>
        <h2 class="display" style="font-size:32px; color:var(--navy);">${infoBase.nombre}${infoBase.numero ? ` <span class="mono" style="color:var(--gold); font-weight:400;">#${infoBase.numero}</span>` : ''}</h2>
        <div class="mono" style="color:var(--text-dim); font-size:13px;">
          ${equipoActual?.nombre ?? 'Sin equipo'} · ${categoriaActual?.nombre ?? ''}
        </div>
      </div>
    </div>

    ${tieneBateo ? `
      <h3 class="lideres__titulo display" style="margin-top:28px;">Estadísticas de Bateo</h3>
      <div class="table-scroll">
        <table class="standing-table">
          <thead><tr><th>JJ</th><th>VB</th><th>H</th><th>2B</th><th>3B</th><th>HR</th><th>CA</th><th>CI</th><th>BB</th><th>K</th><th>BR</th><th>AVG</th><th>OBP</th><th>SLG</th><th>OPS</th></tr></thead>
          <tbody>
            <tr>
              <td>${totalesBateo.jj}</td>
              <td class="mono">${totalesBateo.vb}</td>
              <td class="mono">${totalesBateo.h}</td>
              <td class="mono">${totalesBateo.dobles}</td>
              <td class="mono">${totalesBateo.triples}</td>
              <td class="mono">${totalesBateo.hr}</td>
              <td class="mono">${totalesBateo.ca}</td>
              <td class="mono">${totalesBateo.ci}</td>
              <td class="mono">${totalesBateo.bb}</td>
              <td class="mono">${totalesBateo.k}</td>
              <td class="mono">${totalesBateo.br}</td>
              <td class="mono" style="font-weight:700;">${fmt3(tasasBateo.avg)}</td>
              <td class="mono">${fmt3(tasasBateo.obp)}</td>
              <td class="mono">${fmt3(tasasBateo.slg)}</td>
              <td class="mono" style="font-weight:700;">${fmt3(tasasBateo.ops)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    ` : ''}

    ${tienePitcheo ? `
      <h3 class="lideres__titulo display" style="margin-top:28px;">Estadísticas de Pitcheo</h3>
      <div class="table-scroll">
        <table class="standing-table">
          <thead><tr><th>J</th><th>G</th><th>P</th><th>SV</th><th>IP</th><th>H</th><th>C</th><th>CL</th><th>BB</th><th>K</th><th>ERA</th><th>WHIP</th></tr></thead>
          <tbody>
            <tr>
              <td>${totalesPitcheo.j}</td>
              <td class="mono">${totalesPitcheo.g}</td>
              <td class="mono">${totalesPitcheo.p}</td>
              <td class="mono">${totalesPitcheo.sv}</td>
              <td class="mono">${tasasPitcheo.ip}</td>
              <td class="mono">${totalesPitcheo.h}</td>
              <td class="mono">${totalesPitcheo.c}</td>
              <td class="mono">${totalesPitcheo.cl}</td>
              <td class="mono">${totalesPitcheo.bb}</td>
              <td class="mono">${totalesPitcheo.k}</td>
              <td class="mono" style="font-weight:700;">${fmt2(tasasPitcheo.era)}</td>
              <td class="mono" style="font-weight:700;">${fmt2(tasasPitcheo.whip)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    ` : ''}

    ${!tieneBateo && !tienePitcheo ? `<div class="empty" style="margin-top:24px;">Este jugador todavía no tiene estadísticas capturadas.</div>` : ''}

    <h3 class="lideres__titulo display" style="margin-top:28px;">Bitácora de Juegos</h3>
    ${apariciones.length === 0 ? `<div class="empty">Sin juegos registrados todavía.</div>` : apariciones.map(a => renderAparicion(a, jugadorId)).join('')}
  `;
}

function renderAparicion(a, jugadorId) {
  const { juego, equipoId } = a;
  const esLocal = juego.local === equipoId;
  const rival = ESTADO_J.equiposPorId[esLocal ? juego.visita : juego.local];
  const propio = esLocal ? juego.marcador_local : juego.marcador_visita;
  const rivalMarcador = esLocal ? juego.marcador_visita : juego.marcador_local;
  const gano = propio > rivalMarcador;
  const { texto } = formatearFecha(juego.fecha);

  const b = a.lineaBateo;
  const p = a.lineaPitcheo;

  const lineaBateoHTML = b ? `<span class="mono" style="font-size:11px;">${b.vb ?? 0}VB ${b.h ?? 0}H ${b.hr ? b.hr + 'HR ' : ''}${b.ci ?? 0}CI</span>` : '';
  const lineaPitcheoHTML = p ? `<span class="mono" style="font-size:11px;">${p.ip ?? 0}IP ${p.k ?? 0}K ${p.decision ? '· ' + p.decision : ''}</span>` : '';

  return `
    <div class="historial-item" style="grid-template-columns: auto 1fr auto auto;">
      <span class="historial-item__resultado ${gano ? 'gano' : 'perdio'}">${gano ? 'G' : 'P'}</span>
      <span class="historial-item__rival">${esLocal ? 'vs' : '@'} ${rival?.nombre ?? '—'} <span class="mono" style="color:var(--text-dim); font-weight:400;">(${propio}-${rivalMarcador})</span></span>
      <span class="historial-item__fecha mono">${texto}</span>
      <span style="display:flex; gap:10px; flex-wrap:wrap;">${lineaBateoHTML} ${lineaPitcheoHTML}</span>
    </div>
  `;
}

iniciarJugador();
