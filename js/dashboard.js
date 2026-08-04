let ESTADO_D = null;

async function iniciarDashboard() {
  ESTADO_D = await cargarDatos();
  renderPatrocinadores(ESTADO_D.patrocinadores);
  render();
}

function juegosJugadosTemporada(temporadaId) {
  return ESTADO_D.juegos.filter(j => j.estatus === 'jugado' && (!temporadaId || j.temporada === temporadaId));
}

function calcularTopStandingCategoria(catId, temporadaId) {
  const equipos = ESTADO_D.equipos.filter(e => e.categoria_id === catId);
  const tabla = Object.fromEntries(equipos.map(e => [e.id, { equipo: e, jj: 0, g: 0, p: 0 }]));
  const juegos = juegosJugadosTemporada(temporadaId).filter(j => j.categoria_id === catId && (j.fase ?? 'regular') === 'regular');

  juegos.forEach(j => {
    const local = tabla[j.local], visita = tabla[j.visita];
    if (!local || !visita) return;
    local.jj++; visita.jj++;
    if (j.marcador_local > j.marcador_visita) { local.g++; visita.p++; }
    else if (j.marcador_visita > j.marcador_local) { visita.g++; local.p++; }
  });

  return Object.values(tabla)
    .filter(f => f.jj > 0)
    .map(f => ({ ...f, pct: f.g / f.jj }))
    .sort((a,b) => b.pct - a.pct)
    .slice(0, 3);
}

function topLideresBateo(catId, temporadaId, campo, n = 5) {
  const juegos = juegosJugadosTemporada(temporadaId).filter(j => j.categoria_id === catId);
  const acumulado = {};
  const procesar = (lista, equipoId) => {
    (lista ?? []).forEach(b => {
      const jugador = ESTADO_D.jugadoresPorId[b.jugador];
      if (!jugador) return;
      const acc = (acumulado[b.jugador] ??= { jugador, equipo: ESTADO_D.equiposPorId[equipoId], vb: 0, h: 0, hr: 0, ci: 0, ca: 0, bb: 0, k: 0, dobles: 0, triples: 0, br: 0 });
      sumaBateo(acc, b);
    });
  };
  juegos.forEach(j => { procesar(j.bateo_local, j.local); procesar(j.bateo_visita, j.visita); });
  return Object.values(acumulado)
    .map(a => ({ ...a, ...calculaTasasBateo(a) }))
    .filter(a => a.vb >= 5)
    .sort((a,b) => b[campo] - a[campo])
    .slice(0, n);
}

function proximosJuegos(n = 4) {
  const hoyISO = new Date().toISOString().slice(0, 10);
  return [...ESTADO_D.juegos]
    .filter(j => j.estatus === 'programado' && j.fecha >= hoyISO)
    .sort((a,b) => a.fecha === b.fecha ? a.hora.localeCompare(b.hora) : a.fecha.localeCompare(b.fecha))
    .slice(0, n);
}

function render() {
  const cont = document.getElementById('contenido');

  const temporadaActiva = ESTADO_D.temporadas.find(t => String(t.activa) === 'true')?.id ?? ESTADO_D.temporadas[0]?.id ?? null;

  const totalEquipos = ESTADO_D.equipos.length;
  const totalJugadores = new Set(ESTADO_D.jugadores.map(j => j.id)).size;
  const totalJuegos = juegosJugadosTemporada(temporadaActiva).length;
  const totalCarreras = juegosJugadosTemporada(temporadaActiva).reduce((acc, j) => acc + Number(j.marcador_local ?? 0) + Number(j.marcador_visita ?? 0), 0);

  const resumenHTML = `
    <div class="dash-resumen">
      <div class="dash-tarjeta"><div class="dash-tarjeta__num">${totalEquipos}</div><div class="dash-tarjeta__label">Equipos</div></div>
      <div class="dash-tarjeta"><div class="dash-tarjeta__num">${totalJugadores}</div><div class="dash-tarjeta__label">Jugadores</div></div>
      <div class="dash-tarjeta"><div class="dash-tarjeta__num">${totalJuegos}</div><div class="dash-tarjeta__label">Juegos jugados</div></div>
      <div class="dash-tarjeta"><div class="dash-tarjeta__num">${totalCarreras}</div><div class="dash-tarjeta__label">Carreras anotadas</div></div>
    </div>
  `;

  const proximos = proximosJuegos();
  const proximosHTML = `
    <h3 class="lideres__titulo display" style="margin-top:30px;">Próximos Juegos</h3>
    ${proximos.length === 0 ? '<div class="empty">No hay juegos programados por el momento.</div>' : `
      <div class="dash-proximos">
        ${proximos.map(j => {
          const local = ESTADO_D.equiposPorId[j.local];
          const visita = ESTADO_D.equiposPorId[j.visita];
          const cat = ESTADO_D.categorias.find(c => c.id === j.categoria_id);
          const { diaSemana, texto } = formatearFecha(j.fecha);
          return `
            <div class="dash-proximo-item">
              <div class="mono" style="font-size:11px; color:var(--text-dim);">${cat?.nombre ?? ''} · ${diaSemana} ${texto} · ${j.hora} hrs</div>
              <div style="font-weight:700; color:var(--navy); margin-top:4px;">${local?.nombre ?? 'Por definir'} <span style="color:var(--text-dim); font-weight:400;">vs</span> ${visita?.nombre ?? 'Por definir'}</div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;

  const categoriasHTML = ESTADO_D.categorias.map(cat => {
    const top3 = calcularTopStandingCategoria(cat.id, temporadaActiva);
    const bateadores = topLideresBateo(cat.id, temporadaActiva, 'avg', 3);

    return `
      <div class="dash-categoria">
        <h3 class="lideres__titulo display">${cat.nombre}</h3>
        <div class="dash-categoria__grid">
          <div>
            <div class="dash-subtitulo">Standing (Top 3)</div>
            ${top3.length === 0 ? '<div class="empty" style="padding:12px;">Sin juegos jugados.</div>' : `
              <div class="table-scroll">
                <table class="standing-table">
                  <thead><tr><th>#</th><th>Equipo</th><th>G-P</th><th>%</th></tr></thead>
                  <tbody>
                    ${top3.map((f,i) => `
                      <tr>
                        <td class="rank">${i+1}</td>
                        <td><div class="equipo-cell"><img src="${RUTA_IMG}${f.equipo.logo}" alt="${f.equipo.nombre}"><span>${f.equipo.nombre}</span></div></td>
                        <td class="mono">${f.g}-${f.p}</td>
                        <td class="mono" style="font-weight:700;">${fmt3(f.pct)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
          <div>
            <div class="dash-subtitulo">Líderes de Average</div>
            ${bateadores.length === 0 ? '<div class="empty" style="padding:12px;">Sin datos suficientes.</div>' : `
              <div class="table-scroll">
                <table class="standing-table">
                  <thead><tr><th>#</th><th>Jugador</th><th>AVG</th></tr></thead>
                  <tbody>
                    ${bateadores.map((f,i) => `
                      <tr>
                        <td class="rank">${i+1}</td>
                        <td style="text-align:left;"><a href="${RUTA_IMG}jugador/index.html?id=${f.jugador.id}" class="jugador-link">${f.jugador.nombre}</a></td>
                        <td class="mono" style="font-weight:700;">${fmt3(f.avg)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </div>
        <a href="${RUTA_IMG}standing/index.html" class="dash-verall">Ver standing completo →</a>
      </div>
    `;
  }).join('');

  cont.innerHTML = resumenHTML + proximosHTML + categoriasHTML;
}

iniciarDashboard();
