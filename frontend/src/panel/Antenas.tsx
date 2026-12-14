/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Antenas WiFi»: rendimiento por zona, mapa de calor y administración de antenas. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { api, postJson, type Antena, type Antenas as DatosAntenas } from "./api";
import { BotonesCalor, Delta, MapaCalor, nombreAntena } from "./comunes";
import { conPeriodo, usePanel, useCargando, useDibujo, useRecarga } from "./contexto";
import { DIAS_LARGO, aviso, diaConFecha, fCorta, fmt, hace, hora2, porcentaje } from "./formato";
import { PALETA, area, dona } from "./graficos";
import { Ico } from "./iconos";

export default function Antenas({ oculto }: { oculto: boolean }) {
  const p = usePanel();
  const [d, setD] = useState<DatosAntenas | null>(null);
  const [cargando, cargarEn] = useCargando();

  const cargar = async () => {
    const r = await cargarEn(api<DatosAntenas>(conPeriodo("/admin/api/antenas", p)), "No se pudieron cargar las antenas");
    if (!r) return;
    setD(r);
    p.contador("antenas", "gestion", r.antenas.filter((a) => !a.nombre).length);
  };
  useRecarga("antenas", cargar);

  // Colores fijos por antena (según su orden de registro) para que no cambien al filtrar
  const color = useMemo(() => {
    const porRegistro = [...(d?.antenas || [])].sort((a, b) => (a.registrada || "~").localeCompare(b.registrada || "~") || a.mac.localeCompare(b.mac));
    return Object.fromEntries(porRegistro.map((a, i) => [a.mac, PALETA[i % PALETA.length]])) as Record<string, string>;
  }, [d]);
  const conDatos = d ? d.antenas.filter((a) => a.visitas) : [];

  const gSerie = useDibujo((c) => d && area(c, d.fechas.map((f, i) => ({
    etiqueta: fCorta(f), titulo: diaConFecha(f),
    valores: Object.fromEntries(conDatos.map((a) => [a.mac, a.serie[i]])),
  })), conDatos.map((a) => ({ clave: a.mac, nombre: nombreAntena(a), color: color[a.mac], relleno: 0, grosor: 2.2 })), 280), [d]);
  const gDona = useDibujo((c) => d && dona(c, conDatos.map((a) => ({ nombre: nombreAntena(a), valor: a.visitas, color: color[a.mac] })),
    { centro: "conexiones" }), [d]);

  const es = (sub: string) => p.vista === "antenas" && p.sub !== sub;
  return (
    <section id="vista-antenas" data-vista-panel="antenas" hidden={oculto} className={cargando ? "cargando" : undefined}>
      <Tarjetas antenas={d ? d.antenas.filter((a) => a.visitas || a.nombre) : null} color={color} oculto={es("rendimiento")} />
      <div className="rej">
        <section className="bloque s8" data-sub="rendimiento" hidden={es("rendimiento")}>
          <header className="bloque__cab"><h2>Conexiones por antena cada día</h2><small>Evolución de cada zona</small>
            <div className="der ley" id="leyAntenas">
              {conDatos.map((a) => <span key={a.mac}><i style={{ background: color[a.mac] }}></i>{nombreAntena(a)}</span>)}
            </div></header>
          <div className="bloque__cuerpo"><div className="grafico" id="g-antenas-serie" ref={gSerie}></div></div>
        </section>
        <section className="bloque s4" data-sub="rendimiento" hidden={es("rendimiento")}>
          <header className="bloque__cab"><h2>Participación</h2><small>% de conexiones por zona</small></header>
          <div className="bloque__cuerpo"><div id="g-antenas-dona" ref={gDona}></div></div>
        </section>
        <section className="bloque s12" data-sub="calor" hidden={es("calor")}>
          <header className="bloque__cab"><h2>Mapa de calor: antena × hora del día</h2><small>Más oscuro = más conexiones</small>
            <div className="der"><BotonesCalor /></div></header>
          <div className="bloque__cuerpo">
            <MapaCalor id="g-calor" datos={d} />
            <div className="calor-ley">Menos <span></span> Más</div>
          </div>
        </section>
        <Gestion d={d} oculto={es("gestion")} alGuardar={cargar} />
      </div>
    </section>
  );
}

function Tarjetas({ antenas, color, oculto }: { antenas: Antena[] | null; color: Record<string, string>; oculto: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => ref.current?.querySelectorAll<HTMLElement>(".antena__barra div")
      .forEach((b) => { b.style.width = b.dataset.w + "%"; }));
    return () => cancelAnimationFrame(id);
  }, [antenas]);
  return (
    <div className="antenas" id="antenasCards" data-sub="rendimiento" hidden={oculto} ref={ref}>
      {antenas && (antenas.length ? antenas.map((a, i) => {
        const reciente = a.ultima && Date.now() - new Date(a.ultima).getTime() < 24 * 3600e3;
        return (
          <div key={a.mac} className={`antena${a.nombre ? "" : " antena--sin-nombre"}`} style={{ "--c": color[a.mac] } as CSSProperties}>
            <div className="antena__top">
              <div><div className="antena__rank">{a.visitas ? "#" + (i + 1) : "Sin uso"}</div>
                <h3>{nombreAntena(a)}</h3><div className="antena__zona">{a.zona || a.mac}</div></div>
              <span className="antena__icono"><Ico nombre="antena" /></span>
            </div>
            <div className="antena__v num">{fmt.format(a.visitas)}<small>conexiones</small></div>
            <div className="antena__barra"><div data-w={a.participacion}></div></div>
            <div className="antena__datos">
              <div><small>Participación</small><b>{a.participacion}%</b></div>
              <div><small>vs. periodo anterior</small><Delta actual={a.visitas} previo={a.previo} /></div>
              <div><small>Clientes únicos</small><b className="num">{fmt.format(a.clientes)}</b></div>
              <div><small>Extranjeros</small><b>{porcentaje(a.extranjeros, a.clientes)}%</b></div>
              <div><small>Hora pico</small><b>{a.horaPico == null ? "—" : hora2(a.horaPico)}</b></div>
              <div><small>Día pico</small><b>{a.diaPico == null ? "—" : DIAS_LARGO[a.diaPico]}</b></div>
            </div>
            <div className={`antena__estado${reciente ? "" : " inactiva"}`}><i></i>{a.ultima ? "Última conexión " + hace(a.ultima) : "Sin conexiones aún"}</div>
          </div>
        );
      }) : (
        <div className="bloque s12" style={{ gridColumn: "1/-1" }}><div className="vacio">Aún no hay antenas registradas. Agrégalas en «Administrar antenas» con su MAC.</div></div>
      ))}
    </div>
  );
}

/* ---------------- administrar antenas (solo Soporte) ---------------- */
async function guardar(mac: string, nombre: string, zona: string, alGuardar: () => void) {
  const r = await postJson("/admin/api/antenas", { mac, nombre, zona });
  aviso(r.ok ? `✔ Antena "${nombre}" guardada` : r.error);
  if (r.ok) alGuardar();
  return r.ok;
}

function Gestion({ d, oculto, alGuardar }: { d: DatosAntenas | null; oculto: boolean; alGuardar: () => void }) {
  const lista = d ? [...d.antenas].sort((a, b) => (a.nombre ? 0 : -1) - (b.nombre ? 0 : -1) || b.visitas - a.visitas) : [];
  const [nueva, setNueva] = useState({ mac: "", nombre: "", zona: "" });
  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    if (await guardar(nueva.mac, nueva.nombre, nueva.zona, alGuardar)) setNueva({ mac: "", nombre: "", zona: "" });
  };
  return (
    <section className="bloque s12" data-sub="gestion" hidden={oculto}>
      <header className="bloque__cab"><h2>Gestionar antenas</h2><small>Identifícalas por su MAC (UniFi → Devices) y ponles el nombre de su zona</small></header>
      <div className="tabla">
        <table className="gestion">
          <thead><tr><th>MAC de la antena</th><th>Nombre</th><th>Zona / área</th><th className="n">Conexiones</th><th>Última conexión</th><th></th></tr></thead>
          <tbody id="tbodyAntenas">
            {d && (lista.length
              ? lista.map((a) => <FilaAntena key={`${a.mac}|${a.nombre}|${a.zona}`} a={a} alGuardar={alGuardar} />)
              : <tr><td colSpan={6}><div className="vacio">Sin antenas registradas</div></td></tr>)}
          </tbody>
        </table>
      </div>
      <div className="bloque__cuerpo">
        <form className="nueva-antena" id="nuevaAntena" noValidate onSubmit={agregar}>
          <input className="input" name="mac" placeholder="MAC (ej. f0:9f:c2:aa:bb:cc)" aria-label="MAC de la nueva antena" autoComplete="off" spellCheck={false}
            value={nueva.mac} onChange={(e) => setNueva({ ...nueva, mac: e.target.value })} />
          <input className="input" name="nombre" placeholder="Nombre (ej. Piscina Norte)" aria-label="Nombre" autoComplete="off"
            value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} />
          <input className="input" name="zona" placeholder="Zona (ej. Piscinas)" aria-label="Zona" autoComplete="off"
            value={nueva.zona} onChange={(e) => setNueva({ ...nueva, zona: e.target.value })} />
          <button className="btn btn--p" type="submit">Agregar antena</button>
        </form>
        <p className="ayuda">Las antenas nuevas también se registran solas la primera vez que alguien se conecta por ellas; solo tendrás que ponerles nombre.</p>
      </div>
    </section>
  );
}

function FilaAntena({ a, alGuardar }: { a: Antena; alGuardar: () => void }) {
  const [nombre, setNombre] = useState(a.nombre || "");
  const [zona, setZona] = useState(a.zona || "");
  const enviar = () => guardar(a.mac, nombre, zona, alGuardar);
  const enter = (e: KeyboardEvent) => { if (e.key === "Enter") enviar(); };
  return (
    <tr data-mac={a.mac}>
      <td><code>{a.mac}</code>{a.nombre ? "" : <> <span className="badge b-error">sin nombre</span></>}</td>
      <td><input className="input" name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={enter}
        placeholder="Ej. Piscina Norte" maxLength={40} aria-label={`Nombre de ${a.mac}`} /></td>
      <td><input className="input" name="zona" value={zona} onChange={(e) => setZona(e.target.value)} onKeyDown={enter}
        placeholder="Ej. Piscinas" maxLength={40} aria-label={`Zona de ${a.mac}`} /></td>
      <td className="num">{fmt.format(a.visitas)}</td>
      <td>{a.ultima ? hace(a.ultima) : "—"}</td>
      <td><button className="btn" type="button" onClick={enviar}>Guardar</button></td>
    </tr>
  );
}
