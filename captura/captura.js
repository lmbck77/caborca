const OWNER = 'lmbck77';
const REPO = 'caborca';
const BRANCH = 'main';

const CATEGORIAS_CAP = [
  { id: 'pf', nombre: 'Primera Fuerza' },
  { id: 'sf', nombre: 'Segunda Fuerza' },
  { id: 'sinf', nombre: 'Sin Fuerza' },
];

const CAMPOS_BATEO = [
  { id: 'vb', label: 'VB' }, { id: 'ca', label: 'CA' }, { id: 'h', label: 'H' },
  { id: 'dobles', label: '2B' }, { id: 'triples', label: '3B' }, { id: 'hr', label: 'HR' },
  { id: 'ci', label: 'CI' }, { id: 'bb', label: 'BB' }, { id: 'k', label: 'K' }, { id: 'br', label: 'BR' },
];

let EQUIPOS = [], JUGADORES = [];
let juegosCatActual = null;
let categoriaActual = '';
let juegoElegido = null;

function token() { return localStorage.getItem('jk77_gh_token') || ''; }

function actualizarEstadoToken() {
  const t = document.getElementById('token');
  const estado = document.getElementById('token-estado');
  if (token()) {
    t.value = token();
    estado.textContent = 'Token guardado ✓';
    estado.className = 'estado ok';
  }
}
document.getElementById('token').addEventListener('input', (e) => {
  localStorage.setItem('jk77_gh_token', e.target.value.trim());
  actualizarEstadoToken();
});

async function ghFetch(path) {
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}?ref=${BRANCH}`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (res.status === 401) throw new Error('Token inválido o expirado. Genera uno nuevo en GitHub y pégalo arriba.');
  if (res.status === 404) throw new Error(`No se encontró ${path} en ${OWNER}/${REPO} (rama "${BRANCH}"). Revisa que OWNER, REPO y el nombre de la rama sean exactos, y que el token tenga acceso a ESTE repositorio.`);
  if (res.status === 403) throw new Error('Acceso denegado (403). El token no tiene permiso "Contents: Read and write" sobre este repositorio, o se llegó al límite de peticiones.');
  if (!res.ok) throw new Error(`No se pudo leer ${path} (código ${res.status})`);
  const data = await res.json();
  // GitHub devuelve el contenido en base64 partido en líneas de 60
  // caracteres — hay que quitar los saltos de línea antes de decodificar,
  // si no atob() truena (este era el bug real, no el token).
  const base64Limpio = data.content.replace(/\s/g, '');
  const contenido = JSON.parse(decodeURIComponent(escape(atob(base64Limpio))));
  return { sha: data.sha, contenido };
}

async function ghGuardar(path, sha, objeto, mensaje) {
  const contenidoB64 = btoa(unescape(encodeURIComponent(JSON.stringify(objeto, null, 2))));
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: mensaje, content: contenidoB64, sha, branch: BRANCH }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Error al guardar (${res.status})`);
  }
}

async function cargarBase() {
  const [eqRes, rosRes] = await Promise.all([
    fetch('../data/equipos.json').then(r => r.json()),
    fetch('../data/roster.json').then(r => r.json()),
  ]);
  EQUIPOS = eqRes.equipos ?? [];
  JUGADORES = rosRes.jugadores ?? [];

  const selCat = document.getElementById('sel-cat');
  selCat.innerHTML = '<option value="">Elige la categoría…</option>' +
    CATEGORIAS_CAP.map(c => `<option value="${c.id}">${c.nombre}</option>`).join('');
  selCat.addEventListener('change', () => {
    categoriaActual = selCat.value;
    cargarJuegosDeCategoria();
  });

  document.getElementById('sel-juego').addEventListener('change', mostrarJuegoElegido);
  document.getElementById('sel-forfeit').addEventListener('change', actualizarVisibilidadRoster);
  document.getElementById('btn-guardar').addEventListener('click', guardar);
}

async function cargarJuegosDeCategoria() {
  const selJuego = document.getElementById('sel-juego');
  ocultarTodo();
  if (!categoriaActual) {
    selJuego.innerHTML = '<option value="">Elige categoría primero…</option>';
    return;
  }
  selJuego.innerHTML = '<option value="">Cargando…</option>';

  try {
    juegosCatActual = await ghFetch(`data/juegos_${categoriaActual}.json`);
    const juegos = juegosCatActual.contenido.juegos ?? [];
    const nombreEquipo = (id) => EQUIPOS.find(e => e.id === id)?.nombre ?? id;

    const ordenados = [...juegos].sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (ordenados.length === 0) {
      selJuego.innerHTML = '<option value="">No hay juegos en esta categoría</option>';
      return;
    }
    selJuego.innerHTML = '<option value="">Elige el juego…</option>' +
      ordenados.map(j => {
        const marcador = j.estatus === 'jugado' ? ` (${j.marcador_local}-${j.marcador_visita})` : ' — programado';
        return `<option value="${j.id}">${j.fecha} — ${nombreEquipo(j.local)} vs ${nombreEquipo(j.visita)}${marcador}</option>`;
      }).join('');
  } catch (err) {
    selJuego.innerHTML = '<option value="">Error al cargar</option>';
    mostrarMsg(err.message, true);
  }
}

function ocultarTodo() {
  document.getElementById('cap-marcador').classList.remove('visible');
  document.getElementById('aviso-forfeit').classList.remove('visible');
  document.getElementById('cap-bloques').style.display = '';
  document.getElementById('tabla-bateo-local').innerHTML = '';
  document.getElementById('tabla-bateo-visita').innerHTML = '';
  document.getElementById('lista-pitcheo-local').innerHTML = '';
  document.getElementById('lista-pitcheo-visita').innerHTML = '';
  document.getElementById('btn-guardar').disabled = true;
  ocultarMsg();
}

function mostrarJuegoElegido() {
  const juegoId = document.getElementById('sel-juego').value;
  ocultarTodo();
  if (!juegoId || !juegosCatActual) return;

  juegoElegido = juegosCatActual.contenido.juegos.find(j => j.id === juegoId);
  if (!juegoElegido) return;

  const nombreLocal = EQUIPOS.find(e => e.id === juegoElegido.local)?.nombre ?? juegoElegido.local;
  const nombreVisita = EQUIPOS.find(e => e.id === juegoElegido.visita)?.nombre ?? juegoElegido.visita;

  document.getElementById('lbl-local').textContent = `Carreras ${nombreLocal}`;
  document.getElementById('lbl-visita').textContent = `Carreras ${nombreVisita}`;
  document.getElementById('marcador-local').value = juegoElegido.marcador_local ?? 0;
  document.getElementById('marcador-visita').value = juegoElegido.marcador_visita ?? 0;
  document.getElementById('sel-estatus').value = juegoElegido.estatus ?? 'programado';
  document.getElementById('sel-forfeit').value = juegoElegido.forfeit ?? 'ninguno';
  document.getElementById('cap-marcador').classList.add('visible');

  const bateoExistLocal = Object.fromEntries((juegoElegido.bateo_local ?? []).map(b => [b.jugador, b]));
  const bateoExistVisita = Object.fromEntries((juegoElegido.bateo_visita ?? []).map(b => [b.jugador, b]));
  const pitcheoExistLocal = Object.fromEntries((juegoElegido.pitcheo_local ?? []).map(p => [p.jugador, p]));
  const pitcheoExistVisita = Object.fromEntries((juegoElegido.pitcheo_visita ?? []).map(p => [p.jugador, p]));

  pintarBateo('local', juegoElegido.local, bateoExistLocal);
  pintarBateo('visita', juegoElegido.visita, bateoExistVisita);
  pintarPitcheo('local', juegoElegido.local, pitcheoExistLocal);
  pintarPitcheo('visita', juegoElegido.visita, pitcheoExistVisita);

  actualizarVisibilidadRoster();
  document.getElementById('btn-guardar').disabled = false;
}

function actualizarVisibilidadRoster() {
  const esForfeit = document.getElementById('sel-forfeit').value !== 'ninguno';
  document.getElementById('cap-bloques').style.display = esForfeit ? 'none' : '';
  document.getElementById('aviso-forfeit').classList.toggle('visible', esForfeit);
}

function jugadoresDelEquipo(equipoId) {
  return JUGADORES.filter(j =>
    (j.membresias ?? []).some(m =>
      m.categoria_id === categoriaActual &&
      m.equipo_id === equipoId &&
      (!juegoElegido?.temporada || m.temporada === juegoElegido.temporada)
    )
  );
}

// El roster completo del equipo aparece automáticamente — no hay que
// seleccionar jugadores a mano, solo llenar los números de quien jugó.
function pintarBateo(lado, equipoId, existentes) {
  const equipo = EQUIPOS.find(e => e.id === equipoId);
  document.getElementById(`titulo-bateo-${lado}`).textContent = equipo ? equipo.nombre : (lado === 'local' ? 'Local' : 'Visitante');

  const jugadoresEquipo = jugadoresDelEquipo(equipoId);
  const tabla = document.getElementById(`tabla-bateo-${lado}`);

  if (jugadoresEquipo.length === 0) {
    tabla.innerHTML = '<tr><td class="empty" style="padding:14px;font-size:12px;">Sin jugadores en el roster de este equipo/categoría.</td></tr>';
    return;
  }

  tabla.innerHTML = `
    <thead><tr><th style="text-align:left;">Jugador</th>${CAMPOS_BATEO.map(c => `<th>${c.label}</th>`).join('')}</tr></thead>
    <tbody>
      ${jugadoresEquipo.map(j => {
        const prev = existentes[j.id];
        return `
          <tr data-jugador="${j.id}" data-lado="${lado}" class="fila-bateo">
            <td class="nombre">${j.nombre}${j.numero ? ` <span style="color:var(--text-dim);">#${j.numero}</span>` : ''}</td>
            ${CAMPOS_BATEO.map(c => `<td><input type="number" min="0" class="in-${c.id}" value="${prev?.[c.id] ?? 0}"></td>`).join('')}
          </tr>
        `;
      }).join('')}
    </tbody>
  `;
}

function pintarPitcheo(lado, equipoId, existentes) {
  const equipo = EQUIPOS.find(e => e.id === equipoId);
  document.getElementById(`titulo-pitcheo-${lado}`).textContent = equipo ? equipo.nombre : (lado === 'local' ? 'Local' : 'Visitante');

  const jugadoresEquipo = jugadoresDelEquipo(equipoId);
  const cont = document.getElementById(`lista-pitcheo-${lado}`);

  if (jugadoresEquipo.length === 0) {
    cont.innerHTML = '<div class="empty" style="padding:14px;font-size:12px;">Sin jugadores en el roster de este equipo/categoría.</div>';
    return;
  }

  cont.innerHTML = jugadoresEquipo.map(j => {
    const prev = existentes[j.id];
    const marcado = !!prev;
    return `
    <div class="cap-pitcheo-fila ${marcado ? 'activo' : ''}" data-jugador="${j.id}">
      <input type="checkbox" class="chk-lanzo" ${marcado ? 'checked' : ''}>
      <span>${j.nombre}</span>
      <span></span>
      <div class="campos">
        <div><label class="mini">IP</label><input type="number" step="0.1" min="0" class="in-ip" value="${prev?.ip ?? 0}"></div>
        <div><label class="mini">H</label><input type="number" min="0" class="in-h" value="${prev?.h ?? 0}"></div>
        <div><label class="mini">C</label><input type="number" min="0" class="in-c" value="${prev?.c ?? 0}"></div>
        <div><label class="mini">CL</label><input type="number" min="0" class="in-cl" value="${prev?.cl ?? 0}"></div>
        <div><label class="mini">BB</label><input type="number" min="0" class="in-bb" value="${prev?.bb ?? 0}"></div>
        <div><label class="mini">K</label><input type="number" min="0" class="in-k" value="${prev?.k ?? 0}"></div>
        <div><label class="mini">Dec</label>
          <select class="in-decision">
            <option value="" ${!prev?.decision ? 'selected' : ''}>—</option>
            <option value="G" ${prev?.decision === 'G' ? 'selected' : ''}>G</option>
            <option value="P" ${prev?.decision === 'P' ? 'selected' : ''}>P</option>
            <option value="SV" ${prev?.decision === 'SV' ? 'selected' : ''}>SV</option>
          </select>
        </div>
      </div>
    </div>`;
  }).join('');

  cont.querySelectorAll('.chk-lanzo').forEach(chk => {
    chk.addEventListener('change', (e) => {
      e.target.closest('.cap-pitcheo-fila').classList.toggle('activo', e.target.checked);
    });
  });
}

// Solo se guardan como bateo los jugadores con al menos un dato distinto de
// cero (así el scorer no tiene que marcar manualmente quién jugó).
function armarBateo(lado) {
  const filas = document.querySelectorAll(`#tabla-bateo-${lado} .fila-bateo`);
  const resultado = [];
  filas.forEach(fila => {
    const linea = { jugador: fila.dataset.jugador };
    let tieneDatos = false;
    CAMPOS_BATEO.forEach(c => {
      const val = Number(fila.querySelector(`.in-${c.id}`).value || 0);
      linea[c.id] = val;
      if (val > 0) tieneDatos = true;
    });
    if (tieneDatos) resultado.push(linea);
  });
  return resultado;
}

function armarPitcheo(lado) {
  const filas = document.querySelectorAll(`#lista-pitcheo-${lado} .cap-pitcheo-fila`);
  const resultado = [];
  filas.forEach(fila => {
    if (!fila.querySelector('.chk-lanzo').checked) return;
    resultado.push({
      jugador: fila.dataset.jugador,
      ip: Number(fila.querySelector('.in-ip').value || 0),
      h: Number(fila.querySelector('.in-h').value || 0),
      c: Number(fila.querySelector('.in-c').value || 0),
      cl: Number(fila.querySelector('.in-cl').value || 0),
      bb: Number(fila.querySelector('.in-bb').value || 0),
      k: Number(fila.querySelector('.in-k').value || 0),
      decision: fila.querySelector('.in-decision').value || '',
    });
  });
  return resultado;
}

async function guardar() {
  const juegoId = document.getElementById('sel-juego').value;
  if (!juegoId || !juegosCatActual) return;

  const btn = document.getElementById('btn-guardar');
  btn.disabled = true;
  btn.textContent = 'Guardando…';
  ocultarMsg();

  try {
    const fresco = await ghFetch(`data/juegos_${categoriaActual}.json`);
    const juego = fresco.contenido.juegos.find(j => j.id === juegoId);
    if (!juego) throw new Error('El juego ya no existe en el archivo (¿lo borraron?)');

    juego.marcador_local = Number(document.getElementById('marcador-local').value || 0);
    juego.marcador_visita = Number(document.getElementById('marcador-visita').value || 0);
    juego.estatus = document.getElementById('sel-estatus').value;
    juego.forfeit = document.getElementById('sel-forfeit').value;

    if (juego.forfeit !== 'ninguno') {
      juego.bateo_local = []; juego.bateo_visita = [];
      juego.pitcheo_local = []; juego.pitcheo_visita = [];
    } else {
      juego.bateo_local = armarBateo('local');
      juego.bateo_visita = armarBateo('visita');
      juego.pitcheo_local = armarPitcheo('local');
      juego.pitcheo_visita = armarPitcheo('visita');
    }

    await ghGuardar(
      `data/juegos_${categoriaActual}.json`,
      fresco.sha,
      fresco.contenido,
      `Captura: ${juego.local} vs ${juego.visita} (${juego.fecha}) — vía Captura Rápida`
    );

    mostrarMsg('¡Guardado! Se publicará en el sitio en 1-2 minutos.', false);
    juegosCatActual = fresco;
  } catch (err) {
    mostrarMsg('Error al guardar: ' + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Guardar en GitHub';
  }
}

function mostrarMsg(texto, esError) {
  const msg = document.getElementById('msg');
  msg.textContent = texto;
  msg.className = 'cap-msg ' + (esError ? 'error' : 'ok');
  if (esError) msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function ocultarMsg() {
  const msg = document.getElementById('msg');
  msg.className = 'cap-msg';
  msg.textContent = '';
}

actualizarEstadoToken();
cargarBase();
