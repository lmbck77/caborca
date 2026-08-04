import json, random, os

random.seed(42)
BASE = os.path.dirname(os.path.abspath(__file__))

CATS = ['pf', 'sf', 'sinf']
CAT_NOMBRE = {'pf': 'Primera Fuerza', 'sf': 'Segunda Fuerza', 'sinf': 'Sin Fuerza'}
TEMPORADA = '2026-2'
SEDES = ['estadio-jk77', 'campo-municipal', 'campo-norte']

NOMBRES = ["Jose","Juan","Luis","Carlos","Miguel","Jesus","Francisco","Alejandro","Manuel","Ricardo",
"Fernando","Roberto","Eduardo","Raul","Sergio","Javier","Arturo","Hector","Ramon","Guillermo",
"Alberto","Daniel","Rafael","Victor","Gerardo","Ivan","Oscar","Pablo","Martin","Adrian",
"Cesar","Emilio","Felipe","Gilberto","Hugo","Ignacio","Jorge","Leonardo","Marco","Nestor",
"Omar","Pedro","Rodrigo","Salvador","Tomas","Ulises","Vicente","Wilfrido","Ximena","Yahir"]
APELLIDOS = ["Garcia","Martinez","Rodriguez","Hernandez","Lopez","Gonzalez","Perez","Sanchez","Ramirez","Flores",
"Torres","Diaz","Vargas","Castro","Ortiz","Gomez","Ruiz","Morales","Reyes","Jimenez",
"Mendoza","Romero","Alvarez","Chavez","Ramos","Guzman","Medina","Aguilar","Salazar","Vega",
"Nunez","Cortes","Pena","Rios","Cabrera","Contreras","Silva","Espinoza","Fuentes","Delgado",
"Gutierrez","Zamora","Beltran","Ibarra","Camacho","Duarte","Estrada","Fierro","Galindo","Robles"]

MASCOTAS = ["Tigres","Aguilas","Leones","Dorados","Broncos","Vaqueros","Toros","Piratas","Halcones","Charros",
"Diablos","Gallos","Osos","Coyotes","Panteras","Rayos","Guerreros","Cardenales","Marlins","Yaquis",
"Naranjeros","Algodoneros","Venados","Mineros","Potros","Lobos","Cactus","Sultanes","Bravos","Correcaminos",
"Rojos","Azules","Serpientes","Jaguares","Tuzos","Sarahuis","Trigueros","Camoteros","Petroleros","Rieleros",
"Cañeros","Fresneros","Vikingos","Titanes","Centauros","Gigantes","Piñeros","Cimarrones","Pumas","Escorpiones"]

def slug(s):
    return ''.join(c for c in s.upper() if c.isalnum())

equipos = {c: [] for c in CATS}
roster = []
player_id_counter = {}

used_mascotas = random.sample(MASCOTAS, len(CATS) * 8)
mi = 0
for cat in CATS:
    for n in range(1, 9):
        mascota = used_mascotas[mi]; mi += 1
        nombre_equipo = f"{mascota} de {random.choice(['Caborca','JK77','Norte','Bella Vista','El Claro','Sonora','La Ciudad'])}"
        eq_id = f"{cat}-{slug(mascota)[:6]}{n:02d}"
        equipos[cat].append({
            "id": eq_id,
            "nombre": nombre_equipo,
            "logo": "img/equipos/placeholder.svg",
            "categorias": [cat],
        })

# Roster: 12-14 players per team, all batting; ~5 of them also pitch
jugadores_por_equipo = {}
todos_jugadores = []
pid_used = set()

def nuevo_pid(nombre_completo):
    base = slug(nombre_completo)[:9]
    pid = base
    i = 1
    while pid in pid_used:
        i += 1
        pid = f"{base}{i}"
    pid_used.add(pid)
    return pid

for cat in CATS:
    for eq in equipos[cat]:
        n_jug = random.randint(12, 14)
        jugadores_equipo = []
        numeros_usados = set()
        for i in range(n_jug):
            nombre = f"{random.choice(NOMBRES)} {random.choice(APELLIDOS)}"
            pid = nuevo_pid(nombre)
            numero = random.randint(1, 55)
            while numero in numeros_usados:
                numero = random.randint(1, 55)
            numeros_usados.add(numero)
            es_pitcher = i < random.choice([3,4,5])  # algunos también lanzan
            jugador = {
                "id": pid, "nombre": nombre.upper(), "numero": str(numero),
                "categoria_id": cat, "equipo_id": eq["id"], "es_pitcher": es_pitcher
            }
            jugadores_equipo.append(jugador)
            todos_jugadores.append(jugador)
        jugadores_por_equipo[eq["id"]] = jugadores_equipo

# Build roster.json structure: one record per player with membresias
roster_out = []
for j in todos_jugadores:
    roster_out.append({
        "id": j["id"],
        "nombre": j["nombre"],
        "numero": j["numero"],
        "membresias": [
            {"categoria_id": j["categoria_id"], "equipo_id": j["equipo_id"], "temporada": TEMPORADA}
        ]
    })

# ===== Calendario y estadísticas =====
FECHA_BASE = "2026-06-28"  # Domingo de arranque, calculado para que el calendario luzca vigente al 2026-08-04
import datetime
fecha_base_dt = datetime.date(2026, 6, 28)

juegos_por_cat = {c: [] for c in CATS}
playoffs_por_cat = {c: [] for c in CATS}

def outs_a_ip(outs):
    entero = outs // 3
    resto = outs % 3
    return round(entero + resto / 10, 1)

def genera_linea_bateo(jugador_id, es_bueno=False):
    vb = random.randint(2, 5)
    h = min(vb, max(0, round(random.gauss(1.3 if es_bueno else 1.0, 1.0))))
    dobles = 1 if h >= 2 and random.random() < 0.28 else 0
    triples = 1 if h >= 3 and random.random() < 0.10 else 0
    hr = 1 if h >= 1 and random.random() < (0.14 if es_bueno else 0.07) else 0
    dobles = min(dobles, h)
    triples = min(triples, h - dobles)
    hr = min(hr, h - dobles - triples)
    ca = random.randint(0, 1) if h > 0 or random.random() < 0.2 else 0
    ci = random.randint(0, 2) if h > 0 else (1 if random.random() < 0.15 else 0)
    bb = 1 if random.random() < 0.22 else 0
    k = 1 if random.random() < (0.18 if es_bueno else 0.30) else 0
    br = 1 if random.random() < 0.12 else 0
    return {
        "jugador": jugador_id, "vb": vb, "ca": ca, "h": h, "dobles": dobles,
        "triples": triples, "hr": hr, "ci": ci, "bb": bb, "k": k, "br": br
    }

def genera_linea_pitcheo(jugador_id, outs_asignados, decision=None):
    ip = outs_a_ip(outs_asignados)
    h = max(0, round(random.gauss(outs_asignados / 3 * 1.1, 1.5)))
    c = max(0, round(random.gauss(outs_asignados / 3 * 0.9, 1.3)))
    cl = max(0, min(c, round(c * random.uniform(0.6, 1.0))))
    bb = max(0, round(random.gauss(outs_asignados / 3 * 0.6, 1)))
    k = max(0, round(random.gauss(outs_asignados / 3 * 1.1, 1.4)))
    sal = {"jugador": jugador_id, "ip": ip, "h": h, "c": c, "cl": cl, "bb": bb, "k": k, "decision": decision or ""}
    return sal

game_counter = {c: 1 for c in CATS}

for cat in CATS:
    eqs = equipos[cat]
    n = len(eqs)
    # round-robin parcial: cada equipo juega contra varios rivales, varias jornadas ya disputadas
    pares = []
    for i in range(n):
        for j in range(i + 1, n):
            pares.append((eqs[i], eqs[j]))
    random.shuffle(pares)
    n_jugados = min(len(pares), 22)  # partidos ya disputados en la temporada
    n_programados = 6

    fecha_actual = fecha_base_dt
    jornada = 0
    idx = 0
    while idx < n_jugados:
        # 4 juegos por jornada (domingo)
        juegos_hoy = pares[idx: idx + 4]
        idx += 4
        jornada += 1
        for gi, (local, visita) in enumerate(juegos_hoy):
            jid = f"{cat}-j{game_counter[cat]:03d}"
            game_counter[cat] += 1
            sede = random.choice(SEDES)
            hora = ["10:00", "12:30", "15:00", "17:30"][gi % 4]

            forfeit = "ninguno"
            if random.random() < 0.04:
                forfeit = random.choice(["local", "visita"])

            jug_local = jugadores_por_equipo[local["id"]]
            jug_visita = jugadores_por_equipo[visita["id"]]

            if forfeit != "ninguno":
                marcador_local = 9 if forfeit == "visita" else 0
                marcador_visita = 9 if forfeit == "local" else 0
                bateo_local, bateo_visita, pitcheo_local, pitcheo_visita = [], [], [], []
                mvp_jugador = None
            else:
                bateo_local = [genera_linea_bateo(j["id"], es_bueno=random.random() < 0.3) for j in jug_local]
                bateo_visita = [genera_linea_bateo(j["id"], es_bueno=random.random() < 0.3) for j in jug_visita]
                marcador_local = sum(b["ca"] for b in bateo_local)
                marcador_visita = sum(b["ca"] for b in bateo_visita)
                # evitar empates (el beisbol no empata)
                if marcador_local == marcador_visita:
                    marcador_local += 1

                # pitcheo: repartir 27 outs entre 1-3 pitchers de cada equipo
                def reparte_pitcheo(jug_equipo, marcador_recibido):
                    pitchers = [j for j in jug_equipo if j["es_pitcher"]]
                    if not pitchers:
                        pitchers = jug_equipo[:2]
                    random.shuffle(pitchers)
                    n_p = random.choice([1, 1, 2, 2, 3])
                    usados = pitchers[:max(1, min(n_p, len(pitchers)))]
                    outs_totales = 21  # 7 entradas reglamentarias en veteranos/liga municipal
                    partes = []
                    restante = outs_totales
                    for i2, p in enumerate(usados):
                        if i2 == len(usados) - 1:
                            outs = restante
                        else:
                            outs = random.randint(6, max(6, restante - 6 * (len(usados) - i2 - 1)))
                            outs = min(outs, restante - 3 * (len(usados) - i2 - 1))
                            outs = max(3, outs)
                        restante -= outs
                        partes.append((p["id"], outs))
                    return partes

                partes_local = reparte_pitcheo(jug_local, marcador_visita)
                partes_visita = reparte_pitcheo(jug_visita, marcador_local)

                pitcheo_local = []
                for i2, (pid, outs) in enumerate(partes_local):
                    decision = None
                    if i2 == 0:
                        if marcador_local > marcador_visita:
                            decision = "G"
                        else:
                            decision = "P"
                    elif marcador_local > marcador_visita and i2 == len(partes_local) - 1 and len(partes_local) > 1:
                        decision = "SV" if random.random() < 0.5 else ""
                    pitcheo_local.append(genera_linea_pitcheo(pid, outs, decision))

                pitcheo_visita = []
                for i2, (pid, outs) in enumerate(partes_visita):
                    decision = None
                    if i2 == 0:
                        if marcador_visita > marcador_local:
                            decision = "G"
                        else:
                            decision = "P"
                    elif marcador_visita > marcador_local and i2 == len(partes_visita) - 1 and len(partes_visita) > 1:
                        decision = "SV" if random.random() < 0.5 else ""
                    pitcheo_visita.append(genera_linea_pitcheo(pid, outs, decision))

                # MVP: mejor bateador del bando ganador (por CI+H)
                gano_local = marcador_local > marcador_visita
                candidatos = bateo_local if gano_local else bateo_visita
                if candidatos:
                    mejor = max(candidatos, key=lambda b: b["h"] + b["ci"] * 1.5 + b["hr"] * 2)
                    mvp_jugador = mejor["jugador"]
                else:
                    mvp_jugador = None

            juegos_por_cat[cat].append({
                "id": jid,
                "temporada": TEMPORADA,
                "fecha": fecha_actual.isoformat(),
                "hora": hora,
                "sede_id": sede,
                "local": local["id"],
                "visita": visita["id"],
                "fase": "regular",
                "vuelta": 1,
                "estatus": "jugado",
                "forfeit": forfeit,
                "marcador_local": marcador_local,
                "marcador_visita": marcador_visita,
                "destacado": "false",
                "mvp_jugador": mvp_jugador,
                "mvp_nombre": "",
                "bateo_local": bateo_local,
                "bateo_visita": bateo_visita,
                "pitcheo_local": pitcheo_local,
                "pitcheo_visita": pitcheo_visita,
            })
        fecha_actual = fecha_actual + datetime.timedelta(days=7)

    # Próximos juegos programados
    restantes = pares[n_jugados: n_jugados + n_programados] if len(pares) > n_jugados else []
    if not restantes:
        # generar revanchas si ya no hay pares nuevos
        restantes = [(eqs[i], eqs[(i + 1) % n]) for i in range(min(n_programados, n))]
    for gi, (local, visita) in enumerate(restantes):
        jid = f"{cat}-j{game_counter[cat]:03d}"
        game_counter[cat] += 1
        sede = random.choice(SEDES)
        hora = ["10:00", "12:30", "15:00", "17:30"][gi % 4]
        destacado = "true" if gi == 0 else "false"
        juegos_por_cat[cat].append({
            "id": jid,
            "temporada": TEMPORADA,
            "fecha": fecha_actual.isoformat(),
            "hora": hora,
            "sede_id": sede,
            "local": local["id"],
            "visita": visita["id"],
            "fase": "regular",
            "vuelta": 1,
            "estatus": "programado",
            "forfeit": "ninguno",
            "marcador_local": 0,
            "marcador_visita": 0,
            "destacado": destacado,
            "mvp_jugador": None,
            "mvp_nombre": "",
            "bateo_local": [], "bateo_visita": [], "pitcheo_local": [], "pitcheo_visita": [],
        })
        if gi % 4 == 3:
            fecha_actual = fecha_actual + datetime.timedelta(days=7)

    # ===== Playoffs: Semifinal + Final (a partir de los 4 mejores por Dif de carreras/temp anterior simulada) =====
    # Elegimos 4 equipos al azar entre los que jugaron para armar semis + final,
    # con resultados parciales (serie a 2 de 3) coherentes.
    candidatos = random.sample(eqs, 4)
    semiA = {"equipoA": candidatos[0]["id"], "equipoB": candidatos[1]["id"]}
    semiB = {"equipoA": candidatos[2]["id"], "equipoB": candidatos[3]["id"]}

    def genera_serie(id_serie, ronda, equipoA, equipoB, temporada, ganador_final=None, fecha_ini=None):
        juegos_serie = []
        victoriasA, victoriasB = 0, 0
        fecha_s = fecha_ini or (fecha_actual + datetime.timedelta(days=7))
        numero = 1
        while max(victoriasA, victoriasB) < 2 and numero <= 3:
            if ganador_final == equipoA:
                gana_a = random.random() < 0.62
            elif ganador_final == equipoB:
                gana_a = random.random() < 0.38
            else:
                gana_a = random.random() < 0.5
            marcador_a = random.randint(2, 8)
            marcador_b = random.randint(0, marcador_a - 1) if gana_a else random.randint(marcador_a + 1, marcador_a + 5)
            if gana_a:
                victoriasA += 1
            else:
                victoriasB += 1
            juegos_serie.append({
                "jugado": "true", "numero": numero, "fecha": fecha_s.isoformat(),
                "marcador_a": marcador_a, "marcador_b": marcador_b,
            })
            fecha_s = fecha_s + datetime.timedelta(days=7)
            numero += 1
        return {
            "id": id_serie, "temporada": temporada, "ronda": ronda,
            "equipoA": equipoA, "equipoB": equipoB, "juegos": juegos_serie,
            "mvp_serie": "",
        }, (equipoA if victoriasA > victoriasB else equipoB)

    serie_semiA, ganadorSemiA = genera_serie(f"{cat}-semiA", "Semifinal", semiA["equipoA"], semiA["equipoB"], TEMPORADA)
    serie_semiB, ganadorSemiB = genera_serie(f"{cat}-semiB", "Semifinal", semiB["equipoA"], semiB["equipoB"], TEMPORADA)
    ganador_final_id = random.choice([ganadorSemiA, ganadorSemiB])
    serie_final, campeon = genera_serie(f"{cat}-final", "Final", ganadorSemiA, ganadorSemiB, TEMPORADA, ganador_final=ganador_final_id)

    # MVP de la final: nombre de un jugador del equipo campeón
    jugadores_campeon = jugadores_por_equipo[campeon]
    mvp_final = random.choice(jugadores_campeon)["nombre"]
    serie_final["mvp_serie"] = mvp_final

    playoffs_por_cat[cat] = [serie_semiA, serie_semiB, serie_final]

# ===== Guardar archivos =====
def guarda(nombre, obj):
    with open(os.path.join(BASE, 'data', nombre), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)

equipos_out = []
for cat in CATS:
    equipos_out.extend(equipos[cat])
guarda('equipos.json', {"equipos": equipos_out})
guarda('roster.json', {"jugadores": roster_out})

for cat in CATS:
    guarda(f'juegos_{cat}.json', {"juegos": juegos_por_cat[cat]})
    guarda(f'playoffs_{cat}.json', {"series": playoffs_por_cat[cat]})

print("Equipos por categoria:", {c: len(equipos[c]) for c in CATS})
print("Jugadores totales:", len(roster_out))
print("Juegos por categoria:", {c: len(juegos_por_cat[c]) for c in CATS})
print("OK")
