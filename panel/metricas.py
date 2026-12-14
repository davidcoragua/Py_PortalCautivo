# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Datos de la plataforma: resumen ejecutivo, clientes y antenas WiFi.

EST-DAT-001 A05: todas las consultas usan parámetros (?). Los fragmentos que se arman con f-string son nombres de
tabla del estándar (tabla()), constantes de este archivo o salen de una lista cerrada (el ORDER BY), nunca del usuario.
Solo se cuentan registros vigentes (FLG_ACTIVO = 1).
"""
from __future__ import annotations

import logging
import re
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from nucleo.bd import ahora, filas, fila, tabla, tuplas, valor
from nucleo.seguridad import para_log
from portal.models import PuntoAcceso

from .usuarios import auditar

log = logging.getLogger("portal.metricas")

LIMA = timezone(timedelta(hours=-5))
FECHA_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MAC_RE = re.compile(r"^([0-9a-f]{2}:){5}[0-9a-f]{2}$")

VISITANTE, VISITA, PUNTO, DISPOSITIVO, CONSENTIMIENTO = (
    tabla("VISITANTE"), tabla("VISITA"), tabla("PUNTO_ACCESO"), tabla("DISPOSITIVO"), tabla("CONSENTIMIENTO"))
F_VISITA = "v.FLG_ACTIVO = 1 AND to_char((v.FHR_INICIO AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD') BETWEEN ? AND ?"   # periodo en hora de Lima
J_ANTENA = f"{VISITA} v JOIN {PUNTO} pa ON pa.ID_PUNTO_ACCESO = v.ID_PUNTO_ACCESO"


def rango_fechas(qs) -> tuple[str, str]:
    """Periodo pedido (?desde=&hasta=), validado. Por defecto, los últimos 30 días."""
    hoy = datetime.now(LIMA).date()
    hasta, desde = qs.get("hasta", ""), qs.get("desde", "")
    h = date.fromisoformat(hasta) if FECHA_RE.match(hasta) else hoy
    d = date.fromisoformat(desde) if FECHA_RE.match(desde) else h - timedelta(days=29)
    if d > h:
        d, h = h, d
    if (h - d).days > 1100:
        d = h - timedelta(days=1100)
    return d.isoformat(), h.isoformat()


def sistema_operativo(user_agent: str | None) -> str:
    ua = (user_agent or "").lower()
    if "iphone" in ua or "ipad" in ua:
        return "iPhone / iPad"
    if "android" in ua:
        return "Android"
    if "windows" in ua:
        return "Windows"
    if "mac os" in ua or "macintosh" in ua:
        return "Mac"
    if "linux" in ua or "cros" in ua:
        return "ChromeOS"
    return "Otro"


# ---------------------------------------------------------------- resumen ejecutivo
def _indicadores(d: str, h: str) -> dict:
    r = fila(f"""SELECT COUNT(*) AS visitas, COUNT(DISTINCT ID_VISITANTE) AS unicos,
                        COUNT(DISTINCT CASE WHEN COD_TIPO_PROCEDENCIA = 'pais' THEN ID_VISITANTE END) AS extranjeros
                 FROM {VISITA} v WHERE {F_VISITA}""", (d, h))
    nuevos = valor(f"SELECT COUNT(*) FROM {VISITANTE} WHERE FLG_ACTIVO = 1 AND to_char((FHR_CREACION AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD') BETWEEN ? AND ?",
                   (d, h))
    promos = valor(f"""SELECT COUNT(DISTINCT p.ID_VISITANTE) FROM {VISITA} v
                       JOIN {VISITANTE} p ON p.ID_VISITANTE = v.ID_VISITANTE
                       WHERE {F_VISITA} AND p.FLG_ACEPTA_PROMOCIONES = 1""", (d, h))
    unicos = r["unicos"]
    return {"visitas": r["visitas"], "visitantes": unicos, "nuevos": nuevos,
            "recurrentes": max(unicos - nuevos, 0), "promociones": promos, "extranjeros": r["extranjeros"]}


def resumen(d: str, h: str) -> dict:
    d0, h0 = date.fromisoformat(d), date.fromisoformat(h)
    dias = (h0 - d0).days + 1
    pd, ph = (d0 - timedelta(days=dias)).isoformat(), (d0 - timedelta(days=1)).isoformat()
    kpi, previo = _indicadores(d, h), _indicadores(pd, ph)

    por_dia = {f["dia"]: f for f in filas(f"""
        SELECT to_char((v.FHR_INICIO AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD') AS dia, COUNT(*) AS visitas, COUNT(DISTINCT ID_VISITANTE) AS visitantes
        FROM {VISITA} v WHERE {F_VISITA} GROUP BY dia""", (d, h))}
    nuevos_dia = dict(tuplas(f"SELECT to_char((FHR_CREACION AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD'), COUNT(*) FROM {VISITANTE} "
                             "WHERE FLG_ACTIVO = 1 AND to_char((FHR_CREACION AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD') BETWEEN ? AND ? GROUP BY 1", (d, h)))
    serie = []
    for i in range(dias):
        dia = (d0 + timedelta(days=i)).isoformat()
        f = por_dia.get(dia)
        serie.append({"dia": dia, "visitas": f["visitas"] if f else 0,
                      "visitantes": f["visitantes"] if f else 0, "nuevos": nuevos_dia.get(dia, 0)})

    horas = [0] * 24
    for hora, n in tuplas(f"SELECT CAST(EXTRACT(HOUR FROM (v.FHR_INICIO AT TIME ZONE 'America/Lima')) AS INTEGER), COUNT(*) "
                          f"FROM {VISITA} v WHERE {F_VISITA} GROUP BY 1", (d, h)):
        horas[hora] = n
    semana = [0] * 7   # 0 = domingo
    for dia, n in tuplas(f"SELECT CAST(EXTRACT(DOW FROM (v.FHR_INICIO AT TIME ZONE 'America/Lima')) AS INTEGER), COUNT(*) "
                         f"FROM {VISITA} v WHERE {F_VISITA} GROUP BY 1", (d, h)):
        semana[dia] = n

    tipos = dict(tuplas(f"SELECT COD_TIPO_PROCEDENCIA, COUNT(DISTINCT ID_VISITANTE) FROM {VISITA} v WHERE {F_VISITA} GROUP BY 1",
                        (d, h)))
    top = filas(f"""SELECT NOM_PROCEDENCIA AS nombre, COD_TIPO_PROCEDENCIA AS tipo, COUNT(*) AS visitas
                    FROM {VISITA} v WHERE {F_VISITA}
                    GROUP BY NOM_PROCEDENCIA, COD_TIPO_PROCEDENCIA ORDER BY visitas DESC LIMIT 10""", (d, h))
    antenas = filas(f"""SELECT COALESCE(pa.NOM_PUNTO_ACCESO, pa.COD_MAC, 'Sin antena') AS nombre, COUNT(*) AS visitas
                        FROM {VISITA} v LEFT JOIN {PUNTO} pa ON pa.ID_PUNTO_ACCESO = v.ID_PUNTO_ACCESO
                        WHERE {F_VISITA} GROUP BY 1 ORDER BY visitas DESC LIMIT 8""", (d, h))
    docs = dict(tuplas(f"""SELECT p.COD_TIPO_DOCUMENTO, COUNT(DISTINCT p.ID_VISITANTE) FROM {VISITA} v
                           JOIN {VISITANTE} p ON p.ID_VISITANTE = v.ID_VISITANTE WHERE {F_VISITA} GROUP BY 1""", (d, h)))
    sistemas: dict[str, int] = defaultdict(int)
    for (ua,) in tuplas(f"SELECT DES_USER_AGENT FROM {VISITA} v WHERE {F_VISITA}", (d, h)):
        sistemas[sistema_operativo(ua)] += 1
    recientes = filas(f"""
        SELECT p.ID_VISITANTE AS id, p.NOM_NOMBRES AS nombre, p.NOM_APELLIDOS AS apellido, v.NOM_PROCEDENCIA AS procedencia,
               v.COD_TIPO_PROCEDENCIA AS procedencia_tipo, v.FHR_INICIO AS inicio, v.EST_VISITA AS estado,
               COALESCE(pa.NOM_PUNTO_ACCESO, '') AS ap
        FROM {VISITA} v JOIN {VISITANTE} p ON p.ID_VISITANTE = v.ID_VISITANTE
        LEFT JOIN {PUNTO} pa ON pa.ID_PUNTO_ACCESO = v.ID_PUNTO_ACCESO
        WHERE v.FLG_ACTIVO = 1 ORDER BY v.FHR_INICIO DESC LIMIT 8""")
    return {
        "rango": {"desde": d, "hasta": h, "dias": dias, "previoDesde": pd, "previoHasta": ph},
        "kpi": kpi, "previo": previo, "serie": serie, "horas": horas, "semana": semana,
        "tipos": {k: tipos.get(k, 0) for k in ("local", "region", "pais")},
        "topProcedencias": top, "puntosAcceso": antenas,
        "documentos": {k: docs.get(k, 0) for k in ("DNI", "CE", "PAS")},
        "sistemas": sorted(({"nombre": k, "visitas": v} for k, v in sistemas.items()), key=lambda x: -x["visitas"]),
        "recientes": recientes,
    }


# ---------------------------------------------------------------- clientes
def clientes(qs) -> dict:
    g = lambda k, dflt="": (qs.get(k) or dflt).strip()  # noqa: E731
    try:
        pagina = max(int(g("pagina", "1")), 1)
        por_pagina = min(max(int(g("porPagina", "25")), 5), 100)
    except ValueError:
        pagina, por_pagina = 1, 25
    donde, args = ["p.FLG_ACTIVO = 1"], []
    q = g("q")[:80]
    if q:   # el texto se escapa para LIKE y viaja como parámetro
        patron = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        donde.append("""(p.NOM_NOMBRES || ' ' || p.NOM_APELLIDOS ILIKE ? ESCAPE '\\' OR p.NUM_DOCUMENTO ILIKE ? ESCAPE '\\'
                         OR p.DES_CORREO ILIKE ? ESCAPE '\\' OR p.NUM_CELULAR ILIKE ? ESCAPE '\\')""")
        args += [patron] * 4
    if g("tipo") in ("local", "region", "pais"):
        donde.append(f"EXISTS (SELECT 1 FROM {VISITA} x WHERE x.ID_VISITANTE = p.ID_VISITANTE AND x.FLG_ACTIVO = 1 "
                     "AND x.COD_TIPO_PROCEDENCIA = ?)")
        args.append(g("tipo"))
    if g("promos") in ("0", "1"):
        donde.append("p.FLG_ACEPTA_PROMOCIONES = ?")
        args.append(int(g("promos")))
    if FECHA_RE.match(g("desde")) and FECHA_RE.match(g("hasta")):
        donde.append(f"EXISTS (SELECT 1 FROM {VISITA} v WHERE v.ID_VISITANTE = p.ID_VISITANTE AND {F_VISITA})")
        args += [g("desde"), g("hasta")]
    orden = {   # lista cerrada: el usuario solo elige una clave
        "reciente": "s.ultima DESC", "visitas": "s.n DESC, s.ultima DESC",
        "nombre": "lower(p.NOM_NOMBRES), lower(p.NOM_APELLIDOS)", "antiguos": "s.primera ASC",
    }.get(g("orden"), "s.ultima DESC")
    base = f"""FROM {VISITANTE} p
               JOIN (SELECT ID_VISITANTE, COUNT(*) AS n, MAX(FHR_INICIO) AS ultima, MIN(FHR_INICIO) AS primera
                     FROM {VISITA} WHERE FLG_ACTIVO = 1 GROUP BY ID_VISITANTE) s ON s.ID_VISITANTE = p.ID_VISITANTE"""
    where = " WHERE " + " AND ".join(donde)
    total = valor(f"SELECT COUNT(*) {base}{where}", args)
    lista = filas(f"""
        SELECT p.ID_VISITANTE AS id, p.NOM_NOMBRES AS nombre, p.NOM_APELLIDOS AS apellido,
               p.COD_TIPO_DOCUMENTO AS tipo_documento, p.NUM_DOCUMENTO AS numero_documento, p.DES_CORREO AS correo,
               p.NUM_CELULAR AS celular, p.FLG_ACEPTA_PROMOCIONES AS acepta_promociones, s.n AS visitas, s.ultima, s.primera,
               (SELECT NOM_PROCEDENCIA FROM {VISITA} WHERE ID_VISITANTE = p.ID_VISITANTE AND FLG_ACTIVO = 1
                ORDER BY FHR_INICIO DESC LIMIT 1) AS procedencia,
               (SELECT COD_TIPO_PROCEDENCIA FROM {VISITA} WHERE ID_VISITANTE = p.ID_VISITANTE AND FLG_ACTIVO = 1
                ORDER BY FHR_INICIO DESC LIMIT 1) AS procedencia_tipo
        {base}{where} ORDER BY {orden} LIMIT ? OFFSET ?""", [*args, por_pagina, (pagina - 1) * por_pagina])
    return {"total": total, "pagina": pagina, "porPagina": por_pagina, "clientes": lista}


def cliente(cid: int) -> dict | None:
    p = fila(f"""SELECT ID_VISITANTE AS id, COD_TIPO_DOCUMENTO AS tipo_documento, NUM_DOCUMENTO AS numero_documento,
                        NOM_NOMBRES AS nombre, NOM_APELLIDOS AS apellido, DES_CORREO AS correo, NUM_CELULAR AS celular,
                        FLG_ACEPTA_PROMOCIONES AS acepta_promociones, CANT_VISITAS AS total_visitas,
                        FHR_CREACION AS creado_en, FHR_MODIFICACION AS actualizado_en
                 FROM {VISITANTE} WHERE ID_VISITANTE = ? AND FLG_ACTIVO = 1""", (cid,))
    if not p:
        return None
    visitas = filas(f"""
        SELECT v.ID_VISITA AS id, v.FHR_INICIO AS inicio, v.FHR_EXPIRA AS expira_en, v.EST_VISITA AS estado,
               v.NOM_PROCEDENCIA AS procedencia, v.COD_TIPO_PROCEDENCIA AS procedencia_tipo, v.COD_SSID AS ssid,
               v.COD_IP AS ip, v.CANT_MINUTOS AS minutos_otorgados, v.DES_USER_AGENT AS user_agent,
               pa.COD_MAC AS ap_mac, COALESCE(pa.NOM_PUNTO_ACCESO, '') AS ap, d.COD_MAC AS mac
        FROM {VISITA} v LEFT JOIN {PUNTO} pa ON pa.ID_PUNTO_ACCESO = v.ID_PUNTO_ACCESO
        LEFT JOIN {DISPOSITIVO} d ON d.ID_DISPOSITIVO = v.ID_DISPOSITIVO
        WHERE v.ID_VISITANTE = ? AND v.FLG_ACTIVO = 1 ORDER BY v.FHR_INICIO DESC LIMIT 100""", (cid,))
    for v in visitas:
        v["sistema"] = sistema_operativo(v.pop("user_agent"))
    dispositivos = filas(f"""SELECT COD_MAC AS mac, FHR_PRIMERA_CONEXION AS primera_conexion, FHR_ULTIMA_CONEXION AS ultima_conexion
                             FROM {DISPOSITIVO} WHERE ID_VISITANTE = ? AND FLG_ACTIVO = 1
                             ORDER BY FHR_ULTIMA_CONEXION DESC""", (cid,))
    consentimientos = filas(f"""SELECT COD_TIPO_CONSENTIMIENTO AS tipo, FLG_ACEPTADO AS aceptado,
                                       COD_VERSION_TERMINOS AS version_terminos, COD_IP AS ip, FHR_REGISTRO AS fecha
                                FROM {CONSENTIMIENTO} WHERE ID_VISITANTE = ? AND FLG_ACTIVO = 1
                                ORDER BY FHR_REGISTRO DESC LIMIT 20""", (cid,))
    return {"cliente": p, "visitas": visitas, "dispositivos": dispositivos, "consentimientos": consentimientos}


# ---------------------------------------------------------------- antenas
def antenas(d: str, h: str) -> dict:
    d0, h0 = date.fromisoformat(d), date.fromisoformat(h)
    dias = (h0 - d0).days + 1
    pd, ph = (d0 - timedelta(days=dias)).isoformat(), (d0 - timedelta(days=1)).isoformat()
    fechas = [(d0 + timedelta(days=i)).isoformat() for i in range(dias)]

    def vacia(mac, nombre=None, zona=None, registrada=None):
        return {"mac": mac, "nombre": nombre, "zona": zona, "registrada": registrada, "visitas": 0, "clientes": 0,
                "extranjeros": 0, "nuevos": 0, "previo": 0, "horas": [0] * 24, "semana": [0] * 7,
                "serie": [0] * dias, "ultima": None}

    aps = {mac: vacia(mac, nombre, zona, creado) for mac, nombre, zona, creado in tuplas(
        f"SELECT COD_MAC, NOM_PUNTO_ACCESO, NOM_ZONA, FHR_CREACION FROM {PUNTO} WHERE FLG_ACTIVO = 1")}
    ap = lambda mac: aps.setdefault(mac, vacia(mac))  # noqa: E731

    for f in filas(f"""
        SELECT pa.COD_MAC AS mac, COUNT(*) AS visitas, COUNT(DISTINCT v.ID_VISITANTE) AS clientes,
               COUNT(DISTINCT CASE WHEN v.COD_TIPO_PROCEDENCIA = 'pais' THEN v.ID_VISITANTE END) AS extranjeros,
               COUNT(DISTINCT CASE WHEN to_char((p.FHR_CREACION AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD') BETWEEN ? AND ? THEN p.ID_VISITANTE END) AS nuevos
        FROM {J_ANTENA} JOIN {VISITANTE} p ON p.ID_VISITANTE = v.ID_VISITANTE
        WHERE {F_VISITA} GROUP BY pa.COD_MAC""", (d, h, d, h)):
        ap(f["mac"]).update(visitas=f["visitas"], clientes=f["clientes"], extranjeros=f["extranjeros"], nuevos=f["nuevos"])
    for mac, n in tuplas(f"SELECT pa.COD_MAC, COUNT(*) FROM {J_ANTENA} WHERE {F_VISITA} GROUP BY 1", (pd, ph)):
        ap(mac)["previo"] = n
    for mac, ultima in tuplas(f"SELECT pa.COD_MAC, MAX(v.FHR_INICIO) FROM {J_ANTENA} WHERE v.FLG_ACTIVO = 1 GROUP BY 1"):
        ap(mac)["ultima"] = ultima
    for mac, hora, n in tuplas(f"""SELECT pa.COD_MAC, CAST(EXTRACT(HOUR FROM (v.FHR_INICIO AT TIME ZONE 'America/Lima')) AS INTEGER), COUNT(*)
                                   FROM {J_ANTENA} WHERE {F_VISITA} GROUP BY 1, 2""", (d, h)):
        ap(mac)["horas"][hora] = n
    for mac, dia, n in tuplas(f"""SELECT pa.COD_MAC, CAST(EXTRACT(DOW FROM (v.FHR_INICIO AT TIME ZONE 'America/Lima')) AS INTEGER), COUNT(*)
                                  FROM {J_ANTENA} WHERE {F_VISITA} GROUP BY 1, 2""", (d, h)):
        ap(mac)["semana"][dia] = n
    indice = {dia: i for i, dia in enumerate(fechas)}
    for mac, dia, n in tuplas(f"""SELECT pa.COD_MAC, to_char((v.FHR_INICIO AT TIME ZONE 'America/Lima'), 'YYYY-MM-DD'), COUNT(*)
                                  FROM {J_ANTENA} WHERE {F_VISITA} GROUP BY 1, 2""", (d, h)):
        if dia in indice:
            ap(mac)["serie"][indice[dia]] = n
    lista = sorted(aps.values(), key=lambda a: (-a["visitas"], a["nombre"] or "~"))
    total = sum(a["visitas"] for a in lista)
    for a in lista:
        a["participacion"] = round(a["visitas"] * 100 / total, 1) if total else 0
        a["horaPico"] = max(range(24), key=lambda i: a["horas"][i]) if a["visitas"] else None
        a["diaPico"] = max(range(7), key=lambda i: a["semana"][i]) if a["visitas"] else None
    return {"rango": {"desde": d, "hasta": h, "dias": dias}, "fechas": fechas, "total": total, "antenas": lista}


def guardar_antena(mac: str, nombre: str, zona: str, quien, ip: str) -> str | None:
    """Crea o renombra una antena. Devuelve un mensaje de error o None si todo salió bien."""
    mac = mac.strip().lower().replace("-", ":")
    if not MAC_RE.match(mac):
        return "La MAC debe tener el formato aa:bb:cc:dd:ee:ff"
    nombre, zona = " ".join(nombre.split())[:40], " ".join(zona.split())[:40]
    if not nombre:
        return "Ponle un nombre a la antena"
    t = ahora()
    antena, creada = PuntoAcceso.objects.get_or_create(
        cod_mac=mac, defaults={"nom_punto_acceso": nombre, "nom_zona": zona or None,
                               "usr_creacion": quien.cod_usuario, "fhr_creacion": t})
    if not creada:
        PuntoAcceso.objects.filter(pk=antena.pk).update(nom_punto_acceso=nombre, nom_zona=zona or None, flg_activo=1,
                                                        usr_modificacion=quien.cod_usuario, fhr_modificacion=t)
    log.info("✔ Antena %s → %s", mac, para_log(nombre, 40))
    auditar("antena_guardada", f"{mac} → {nombre} ({zona or 'sin zona'})", ip, quien)
    return None
