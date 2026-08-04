let ESTADO_L = null;
let categoriaActivaL = null;
let temporadaActivaL = null;
let grupoActivoL = 'bateo';
let statActivoL = 'avg';

const STATS_BATEO = [
  { id: 'avg',    titulo: 'AVG',  etiqueta: 'Average',        formato: 'avg', minVB: 8 },
  { id: 'obp',    titulo: 'OBP',  etiqueta: 'Porcentaje de Embasarse', formato: 'avg', minVB: 8 },
  { id: 'slg',    titulo: 'SLG',  etiqueta: 'Slugging',        formato: 'avg', minVB: 8 },
  { id: 'ops',    titulo: 'OPS',  etiqueta: 'OPS',             formato: 'avg', minVB: 8 },
  { id: 'h',      titulo: 'H',    etiqueta: 'Hits',            formato: 'entero' },
  { id: 'hr',     titulo: 'HR',   etiqueta: 'Jonrones',        formato: 'entero' },
  { id: 'ci',     titulo: 'CI',   etiqueta: 'Carreras Impulsadas', formato: 'entero' },
  { id: 'ca',     titulo: 'CA',   etiqueta: 'Carreras Anotadas', formato: 'entero' },
  { id: 'bb',     titulo: 'BB',   etiqueta: 'Bases por Bolas', formato: 'entero' },
  { id: 'br',     titulo: 'BR',   etiqueta: 'Bases Robadas',   formato: 'entero' },
  { id: 'k',      titulo: 'K',    etiqueta: 'Ponches (menos es mejor)', formato: 'entero', orden: 'asc' },
];

const STATS_PITCHEO = [
  { id: 'era',  titulo: 'ERA',  etiqueta: 'Carreras Limpias Admitidas', formato: 'era', orden: 'asc', minIP: 3 },
  { id: 'whip', titulo: 'WHIP', etiqueta: 'WHIP',                       formato: 'era', orden: 'asc', minIP: 3 },
  { id: 'k',    titulo: 'K',    etiqueta: 'Ponches',                    formato: 'entero' },
  { id: 'g',    titulo: 'G',    etiqueta: 'Juegos Ganados',             formato: 'entero' },
  { id: 'sv',   titulo: 'SV',   etiqueta: 'Salvamentos',                formato: 'entero' },
  { id: 'ip',   titulo: 'IP',   etiqueta: 'Entradas Lanzadas',          formato: 'ip' },
];

async function iniciarLideres() {
  ESTADO_L = await cargarDatos();
  renderPatrocinadores(ESTADO_L.patrocinadores);

  iniciarSelectorTemporada(ESTADO_L.temporadas, (temp) => {
    temporadaActivaL = temp;
    renderLideres();
  });

  iniciarTabs(ESTADO_L.categorias, (cat) => {
    categoriaActivaL = cat;
    renderLideres();
  });
}

function acumularBateo() {
  const juegos = ESTADO_L.juegos.filter(j =>
    j.categoria_id === categoriaActivaL &&
    j.estatus === 'jugado' &&
    (!temporadaActivaL || j.temporada === temporadaActivaL)
  );

  const acumulado = {};
  const procesar = (lista, equipoId) => {
    (lista ?? []).forEach(b => {
      const jugador = ESTADO_L.jugadoresPorId[b.jugador];
      if (!jugador) return;
      const equipo = ESTADO_L.equiposPorId[equipoId];
      const acc = (acumulado[b.jugador] ??= { jugador, equipo, jj: 0, vb: 0, ca: 0, h: 0, dobles: 0, triples: 0, hr: 0, ci: 0, bb: 0, k: 0, br: 0 });
      acc.equipo = equipo;
      sumaBateo(acc, b);
    });
  };

  juegos.forEach(j => {
    procesar(j.bateo_local, j.local);
    procesar(j.bateo_visita, j.visita);
  });

  return Object.values(acumulado).map(a => ({ ...a, ...calculaTasasBateo(a) }));
}

function acumularPitcheo() {
  const juegos = ESTADO_L.juegos.filter(j =>
    j.categoria_id === categoriaActivaL &&
    j.estatus === 'jugado' &&
    (!temporadaActivaL || j.temporada === temporadaActivaL)
  );

  const acumulado = {};
  const procesar = (lista, equipoId) => {
    (lista ?? []).forEach(p => {
      const jugador = ESTADO_L.jugadoresPorId[p.jugador];
      if (!jugador) return;
      const equipo = ESTADO_L.equiposPorId[equipoId];
      const acc = (acumulado[p.jugador] ??= { jugador, equipo, j: 0, outs: 0, h: 0, c: 0, cl: 0, bb: 0, k: 0, g: 0, p: 0, sv: 0 });
      acc.equipo = equipo;
      sumaPitcheo(acc, p);
    });
  };

  juegos.forEach(j => {
    procesar(j.pitcheo_local, j.local);
    procesar(j.pitcheo_visita, j.visita);
  });

  return Object.values(acumulado).map(a => ({ ...a, ...calculaTasasPitcheo(a) }));
}

function valorFormateado(valor, formato) {
  if (formato === 'avg') return fmt3(valor);
  if (formato === 'era') return fmt2(valor);
  if (formato === 'ip') return String(valor);
  return String(valor);
}

function tablaTop10(filas, statDef, esBateo) {
  let elegibles = filas;
  if (esBateo && statDef.minVB) elegibles = filas.filter(f => f.vb >= statDef.minVB);
  if (!esBateo && statDef.minIP) elegibles = filas.filter(f => (f.outs / 3) >= statDef.minIP);
  if (elegibles.length === 0) elegibles = filas; // si nadie califica el mínimo, mostramos a todos igual

  const campo = statDef.id;
  const orden = statDef.orden ?? 'desc';
  const top = [...elegibles].sort((a,b) => orden === 'desc' ? b[campo] - a[campo] : a[campo] - b[campo]).slice(0, 10);

  if (top.length === 0) {
    return `<div class="empty">Sin datos de ${statDef.etiqueta.toLowerCase()} todavía.</div>`;
  }

  return `
    <div class="table-scroll">
      <table class="standing-table">
        <thead><tr><th>#</th><th>Jugador</th><th>Equipo</th><th>${esBateo ? 'JJ' : 'J'}</th><th>${statDef.titulo}</th></tr></thead>
        <tbody>
          ${top.map((f,i) => `
            <tr>
              <td class="rank">${i+1}</td>
              <td style="text-align:left; font-weight:600; color:var(--navy);">
                <a href="${RUTA_IMG}jugador/index.html?id=${f.jugador.id}" class="jugador-link">${f.jugador.nombre}</a>
              </td>
              <td style="text-align:left; font-size:12px; color:var(--text-dim);">${f.equipo?.nombre ?? '—'}</td>
              <td>${esBateo ? f.jj : f.j}</td>
              <td class="mono" style="font-weight:700;">${valorFormateado(f[campo], statDef.formato)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderLideres() {
  const cont = document.getElementById('contenido');
  if (!categoriaActivaL) return;

  const stats = grupoActivoL === 'bateo' ? STATS_BATEO : STATS_PITCHEO;
  if (!stats.find(s => s.id === statActivoL)) statActivoL = stats[0].id;

  const grupoTabsHTML = `
    <div class="tabs ranking-subtabs">
      <button class="tab ${grupoActivoL === 'bateo' ? 'is-active' : ''}" data-grupo="bateo">⚾ Bateo</button>
      <button class="tab ${grupoActivoL === 'pitcheo' ? 'is-active' : ''}" data-grupo="pitcheo">🥎 Pitcheo</button>
    </div>
  `;

  const statSelectHTML = `
    <div style="margin-bottom:18px;">
      <select id="lideres-stat-select" class="temporada-select">
        ${stats.map(s => `<option value="${s.id}" ${s.id === statActivoL ? 'selected' : ''}>${s.titulo} — ${s.etiqueta}</option>`).join('')}
      </select>
    </div>
  `;

  const filas = grupoActivoL === 'bateo' ? acumularBateo() : acumularPitcheo();
  const statDef = stats.find(s => s.id === statActivoL) ?? stats[0];

  const tablaHTML = filas.length === 0
    ? `<div class="empty">Todavía no hay estadísticas individuales capturadas para esta categoría/temporada.</div>`
    : tablaTop10(filas, statDef, grupoActivoL === 'bateo');

  cont.innerHTML = grupoTabsHTML + statSelectHTML + tablaHTML;

  cont.querySelectorAll('.ranking-subtabs .tab').forEach(btn => {
    btn.addEventListener('click', () => {
      grupoActivoL = btn.dataset.grupo;
      statActivoL = null;
      renderLideres();
    });
  });

  const select = document.getElementById('lideres-stat-select');
  if (select) {
    select.addEventListener('change', () => {
      statActivoL = select.value;
      renderLideres();
    });
  }
}

iniciarLideres();
