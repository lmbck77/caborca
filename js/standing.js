let ESTADO_S = null;
let categoriaActivaS = null;
let temporadaActivaS = null;

async function iniciarStanding() {
  ESTADO_S = await cargarDatos();
  renderPatrocinadores(ESTADO_S.patrocinadores);

  iniciarSelectorTemporada(ESTADO_S.temporadas, (temp) => {
    temporadaActivaS = temp;
    renderStanding();
  });

  iniciarTabs(ESTADO_S.categorias, (cat) => {
    categoriaActivaS = cat;
    renderStanding();
  });
}

// Juegos de temporada regular, jugados, de la categoría y temporada activas.
function juegosRegularesVigentes() {
  return ESTADO_S.juegos.filter(j =>
    j.categoria_id === categoriaActivaS &&
    j.estatus === 'jugado' &&
    (j.fase ?? 'regular') === 'regular' &&
    (!temporadaActivaS || j.temporada === temporadaActivaS)
  );
}

// Reglas de béisbol: gana quien anota más carreras. Un forfeit se cuenta
// como victoria/derrota normal (9-0) para el equipo que sí se presentó.
function calcularStanding() {
  const equipos = ESTADO_S.equipos.filter(e => e.categoria_id === categoriaActivaS);
  const tabla = Object.fromEntries(equipos.map(e => [e.id, {
    equipo: e, jj: 0, g: 0, p: 0, ca: 0, cp: 0, historial: []
  }]));

  const juegos = [...juegosRegularesVigentes()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));

  juegos.forEach(j => {
    const local = tabla[j.local];
    const visita = tabla[j.visita];
    if (!local || !visita) return;

    local.jj++; visita.jj++;
    local.ca += j.marcador_local; local.cp += j.marcador_visita;
    visita.ca += j.marcador_visita; visita.cp += j.marcador_local;

    if (j.marcador_local > j.marcador_visita) {
      local.g++; visita.p++;
      local.historial.push('G'); visita.historial.push('P');
    } else if (j.marcador_visita > j.marcador_local) {
      visita.g++; local.p++;
      visita.historial.push('G'); local.historial.push('P');
    }
  });

  const filas = Object.values(tabla).map(f => ({
    ...f,
    pct: f.jj > 0 ? f.g / f.jj : 0,
    dif: f.ca - f.cp,
    racha: calcularRacha(f.historial),
  }));

  return ordenarConDesempates(filas, juegos);
}

function calcularRacha(historial) {
  if (historial.length === 0) return '—';
  const ultimo = historial[historial.length - 1];
  let n = 0;
  for (let i = historial.length - 1; i >= 0 && historial[i] === ultimo; i--) n++;
  return `${ultimo}${n}`;
}

// Orden oficial: 1) % de victorias. Empates: 2 equipos -> resultado del
// enfrentamiento directo; si se dividieron los juegos, o 3+ equipos ->
// diferencial de carreras (CA-CP).
function ordenarConDesempates(filas, juegos) {
  const porPct = {};
  filas.forEach(f => { const k = f.pct.toFixed(6); (porPct[k] ??= []).push(f); });

  const pctOrdenados = Object.keys(porPct).map(Number).sort((a,b) => b - a);
  let resultado = [];

  pctOrdenados.forEach(pctKey => {
    const grupo = porPct[pctKey.toFixed(6)];

    if (grupo.length === 1) {
      resultado.push(...grupo);
      return;
    }

    if (grupo.length === 2) {
      const [a, b] = grupo;
      const entreEllos = juegos.filter(j =>
        (j.local === a.equipo.id && j.visita === b.equipo.id) ||
        (j.local === b.equipo.id && j.visita === a.equipo.id)
      );
      let victoriasA = 0, victoriasB = 0;
      entreEllos.forEach(j => {
        const aEsLocal = j.local === a.equipo.id;
        const marcadorA = aEsLocal ? j.marcador_local : j.marcador_visita;
        const marcadorB = aEsLocal ? j.marcador_visita : j.marcador_local;
        if (marcadorA > marcadorB) victoriasA++;
        else if (marcadorB > marcadorA) victoriasB++;
      });

      if (victoriasA > victoriasB) resultado.push(a, b);
      else if (victoriasB > victoriasA) resultado.push(b, a);
      else resultado.push(...[...grupo].sort((x,y) => y.dif - x.dif));
      return;
    }

    resultado.push(...[...grupo].sort((x,y) => y.dif - x.dif));
  });

  return resultado;
}

function renderStanding() {
  const cont = document.getElementById('contenido');
  if (!categoriaActivaS) return;
  const filas = calcularStanding();

  if (filas.length === 0) {
    cont.innerHTML = `<div class="empty">No hay equipos registrados en esta categoría todavía.</div>`;
    return;
  }

  cont.innerHTML = `
    <div class="table-scroll"><table class="standing-table">
      <thead>
        <tr>
          <th>#</th><th>Equipo</th><th>JJ</th><th>G</th><th>P</th><th>%</th><th>CA</th><th>CP</th><th>Dif</th><th>Racha</th>
        </tr>
      </thead>
      <tbody>
        ${filas.map((f, i) => `
          <tr>
            <td class="rank">${i + 1}</td>
            <td>
              <div class="equipo-cell">
                <img src="${RUTA_IMG}${f.equipo.logo}" alt="${f.equipo.nombre}" loading="lazy">
                <span>${f.equipo.nombre}</span>
              </div>
            </td>
            <td>${f.jj}</td>
            <td>${f.g}</td>
            <td>${f.p}</td>
            <td class="mono" style="font-weight:700;">${fmt3(f.pct)}</td>
            <td>${f.ca}</td>
            <td>${f.cp}</td>
            <td class="mono">${f.dif >= 0 ? '+' : ''}${f.dif}</td>
            <td class="mono ${f.racha[0] === 'G' ? 'gano' : f.racha[0] === 'P' ? 'perdio' : ''}">${f.racha}</td>
          </tr>
        `).join('')}
      </tbody>
    </table></div>
    <p style="color:var(--text-dim); font-size:12px; margin-top:14px;">
      % = juegos ganados / juegos jugados. En caso de empate: entre 2 equipos decide el resultado entre ellos;
      con 3 o más equipos empatados decide el diferencial de carreras (CA-CP).
    </p>
  `;
}

iniciarStanding();
