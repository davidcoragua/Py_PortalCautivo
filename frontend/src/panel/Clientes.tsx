/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Clientes»: lista con filtros, contadores por submódulo y ficha de cada cliente. */
import { useEffect, useRef, useState } from "react";
import { api, type FichaCliente, type ListaClientes } from "./api";
import { usePanel, useCargando } from "./contexto";
import { TIPO_TXT, celular, fHora, fmt, hace, iniciales } from "./formato";
import { submodulosDe } from "./modulos";

const POR_PAGINA = 25;

export interface Filtros { q: string; tipo: string; promos: string; orden: string; rango: boolean; pagina: number }
export const FILTROS_INICIALES: Filtros = { q: "", tipo: "", promos: "", orden: "reciente", rango: false, pagina: 1 };

export default function Clientes({ oculto, filtros, setFiltros }:
  { oculto: boolean; filtros: Filtros; setFiltros: (f: Filtros) => void }) {
  const p = usePanel();
  const [d, setD] = useState<ListaClientes | null>(null);
  const [cargando, cargarEn] = useCargando();
  const [texto, setTexto] = useState(filtros.q);
  const contados = useRef(false);
  const espera = useRef<number>(undefined);

  useEffect(() => { setTexto(filtros.q); }, [filtros.q]);

  // Una consulta liviana por submódulo para mostrar cuántos clientes tiene cada uno
  const contarPorSubmodulo = async () => {
    const items = submodulosDe("clientes", p.yo?.rol).filter((i) => !i.sinContador);
    const totales = await Promise.all(items.map((i) => api<ListaClientes>("/admin/api/clientes?" + new URLSearchParams({
      tipo: i.filtro?.tipo || "", promos: i.filtro?.promos || "", porPagina: "5",
    })).then((r) => r.total).catch(() => 0)));
    items.forEach((i, n) => p.contador("clientes", i.id, totales[n]));
  };

  const cargar = async (f: Filtros) => {
    if (!contados.current) { contados.current = true; contarPorSubmodulo(); }
    const q = new URLSearchParams({ q: f.q.trim(), tipo: f.tipo, promos: f.promos, orden: f.orden,
      pagina: String(f.pagina), porPagina: String(POR_PAGINA) });
    if (f.rango) { q.set("desde", p.desde); q.set("hasta", p.hasta); }
    const r = await cargarEn(api<ListaClientes>("/admin/api/clientes?" + q), "No se pudo cargar la lista");
    if (!r) return;
    const paginas = Math.max(1, Math.ceil(r.total / r.porPagina));
    if (f.pagina > paginas) { setFiltros({ ...f, pagina: paginas }); return; }
    setD(r);
  };

  // Recarga al entrar al módulo (o cambiar el periodo) y cada vez que cambian los filtros, una sola vez por cambio
  useEffect(() => {
    if (p.vista === "clientes" && p.recarga.vista !== "") cargar(filtros);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.recarga, filtros]);

  const cambiar = (c: Partial<Filtros>) => setFiltros({ ...filtros, pagina: 1, ...c });
  const paginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const desde = d && d.total ? (d.pagina - 1) * d.porPagina + 1 : 0;
  const abrir = (id: number) => { location.hash = `clientes/${id}`; };

  return (
    <section id="vista-clientes" data-vista-panel="clientes" hidden={oculto} className={cargando ? "cargando" : undefined}>
      <section className="bloque">
        <div className="herr">
          <label className="filtro-buscar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <input className="input" id="q" type="search" placeholder="Buscar por nombre, documento, correo o celular" aria-label="Buscar clientes"
              value={texto} onChange={(e) => {
                const v = e.target.value;
                setTexto(v);
                clearTimeout(espera.current);
                espera.current = window.setTimeout(() => cambiar({ q: v }), 250);
              }} />
          </label>
          <select className="input" id="fTipo" aria-label="Procedencia" value={filtros.tipo} onChange={(e) => cambiar({ tipo: e.target.value })}>
            <option value="">Toda procedencia</option>
            <option value="local">Local (Chancay, Huaral, Huacho, Lima)</option>
            <option value="region">Otras regiones del Perú</option>
            <option value="pais">Extranjeros</option>
          </select>
          <select className="input" id="fPromos" aria-label="Promociones" value={filtros.promos} onChange={(e) => cambiar({ promos: e.target.value })}>
            <option value="">Promociones: todos</option>
            <option value="1">Aceptan promociones</option>
            <option value="0">No aceptan</option>
          </select>
          <select className="input" id="fOrden" aria-label="Ordenar" value={filtros.orden} onChange={(e) => cambiar({ orden: e.target.value })}>
            <option value="reciente">Más recientes</option>
            <option value="visitas">Más visitas</option>
            <option value="nombre">Nombre A–Z</option>
            <option value="antiguos">Clientes más antiguos</option>
          </select>
          <label className="check"><input type="checkbox" id="fRango" checked={filtros.rango} onChange={(e) => cambiar({ rango: e.target.checked })} /> Solo en el periodo</label>
        </div>
        <div className="tabla">
          <table>
            <thead><tr><th>Cliente</th><th>Contacto</th><th>Procedencia</th><th className="n">Visitas</th><th>Última visita</th><th>Promociones</th></tr></thead>
            <tbody id="tbody">
              {d && (d.clientes.length ? d.clientes.map((c) => (
                <tr key={c.id} data-id={c.id} tabIndex={0} onClick={() => abrir(c.id)} onKeyDown={(e) => { if (e.key === "Enter") abrir(c.id); }}>
                  <td><div className="cel-cliente"><span className="avatar">{iniciales(c.nombre, c.apellido)}</span>
                    <div><b>{c.nombre} {c.apellido}</b><small>{c.tipo_documento} {c.numero_documento}</small></div></div></td>
                  <td className="cel-contacto">{c.correo}<small>{celular(c.celular)}</small></td>
                  <td>{c.procedencia || "—"}<br /><span className={`badge b-${c.procedencia_tipo}`}>{TIPO_TXT[c.procedencia_tipo] || ""}</span></td>
                  <td className="num"><b>{c.visitas}</b>{c.visitas > 1 && <> <span className="badge b-local">recurrente</span></>}</td>
                  <td>{fHora(c.ultima)}<br /><small className="kpi__d">{hace(c.ultima)}</small></td>
                  <td>{c.acepta_promociones ? <span className="badge b-promo">Sí</span> : <span className="badge b-nopromo">No</span>}</td>
                </tr>
              )) : <tr><td colSpan={6}><div className="vacio">No hay clientes que coincidan con la búsqueda</div></td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="paginacion">
          <span id="pagInfo">{d && `${fmt.format(desde)}–${fmt.format(Math.min(d.pagina * d.porPagina, d.total))} de ${fmt.format(d.total)} clientes`}</span>
          <div>
            <button className="btn btn--s" type="button" id="pagAnt" disabled={!d || d.pagina <= 1}
              onClick={() => { if (filtros.pagina > 1) setFiltros({ ...filtros, pagina: filtros.pagina - 1 }); }}>← Anterior</button>{" "}
            <button className="btn btn--s" type="button" id="pagSig" disabled={!d || d.pagina >= paginas}
              onClick={() => setFiltros({ ...filtros, pagina: filtros.pagina + 1 })}>Siguiente →</button>
          </div>
        </div>
      </section>
    </section>
  );
}

/* ---------------- ficha del cliente (panel lateral) ---------------- */
export function Ficha({ id, volverA }: { id: number | null; volverA: string }) {
  const [abierta, setAbierta] = useState(false);
  const [veloVisible, setVeloVisible] = useState(false);
  const [d, setD] = useState<FichaCliente | null | "error">(null);
  const cerrarBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (id == null) {
      setAbierta(false);
      const t = setTimeout(() => setVeloVisible(false), 220);
      return () => clearTimeout(t);
    }
    let vigente = true;
    setD(null);
    setVeloVisible(true);
    const raf = requestAnimationFrame(() => setAbierta(true));
    api<FichaCliente>("/admin/api/clientes/" + id)
      .then((r) => { if (vigente) setD(r); })
      .catch(() => { if (vigente) setD("error"); });
    return () => { vigente = false; cancelAnimationFrame(raf); };
  }, [id]);

  useEffect(() => { if (d && d !== "error") cerrarBtn.current?.focus(); }, [d]);

  const cerrar = () => { location.hash = volverA; };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && abierta) cerrar(); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  });

  return <>
    <div className={`velo${abierta ? " abierto" : ""}`} id="velo" hidden={!veloVisible} onClick={cerrar}></div>
    <aside className={`ficha${abierta ? " abierto" : ""}`} id="ficha" aria-hidden={!abierta} aria-label="Ficha del cliente">
      {id != null && (d === null ? <div className="vacio">Cargando…</div>
        : d === "error" ? <div className="vacio">No se encontró el cliente</div>
        : <ContenidoFicha d={d} cerrar={cerrar} boton={cerrarBtn} />)}
    </aside>
  </>;
}

function ContenidoFicha({ d, cerrar, boton }: { d: FichaCliente; cerrar: () => void; boton: React.RefObject<HTMLButtonElement | null> }) {
  const c = d.cliente;
  const promos = d.consentimientos.find((x) => x.tipo === "promociones");
  const terminos = d.consentimientos.find((x) => x.tipo === "terminos");
  return <>
    <div className="ficha__head">
      <button className="btn btn--ghost cerrar" aria-label="Cerrar" onClick={cerrar} ref={boton}>✕</button>
      <div className="avatar">{iniciales(c.nombre, c.apellido)}</div>
      <h2>{c.nombre} {c.apellido}</h2>
      <p>Cliente desde {fHora(c.creado_en)}</p>
    </div>
    <div className="ficha__body">
      <div className="mini-kpis">
        <div><b className="num">{c.total_visitas}</b><small>visitas</small></div>
        <div><b className="num">{d.dispositivos.length}</b><small>dispositivos</small></div>
        <div><b>{c.acepta_promociones ? "Sí" : "No"}</b><small>promociones</small></div>
      </div>
      <div className="card"><h3>Datos de contacto</h3><p className="card__sub">Registrados en su última visita</p>
        <div className="datos">
          <div><small>Documento</small><b>{c.tipo_documento} {c.numero_documento}</b></div>
          <div><small>Celular</small><b>{celular(c.celular)}</b></div>
          <div><small>Correo</small><b><a href={`mailto:${c.correo}`}>{c.correo}</a></b></div>
          <div><small>Procedencia</small><b>{d.visitas[0]?.procedencia || "—"}</b></div>
        </div>
      </div>
      <div className="card"><h3>Historial de visitas</h3><p className="card__sub">{d.visitas.length} conexiones registradas</p>
        <div className="linea-tiempo">{d.visitas.map((v, i) => (
          <div className="hito" key={i}><i></i><div><b>{fHora(v.inicio)}</b>{" "}
            <span className={`badge b-${v.estado === "autorizado" ? "ok" : v.estado}`}>{v.estado}</span>
            <small>{v.procedencia} · {v.ap || v.ap_mac || "AP desconocido"} · {v.sistema} · {v.minutos_otorgados} min</small></div></div>
        ))}</div>
      </div>
      <div className="card"><h3>Dispositivos</h3><p className="card__sub">Identificados por su dirección MAC</p>
        <div className="lista-simple">{d.dispositivos.length
          ? d.dispositivos.map((x) => <div key={x.mac}><code>{x.mac}</code><small>última vez {hace(x.ultima_conexion)}</small></div>)
          : <small>Sin dispositivos</small>}</div>
      </div>
      <div className="card"><h3>Consentimientos (Ley N.° 29733)</h3><p className="card__sub">Último registro de cada autorización</p>
        <div className="lista-simple">
          {terminos && <div><span>Términos y tratamiento de datos</span><small>{terminos.aceptado ? "Aceptó" : "No aceptó"} · v{terminos.version_terminos} · {fHora(terminos.fecha)}</small></div>}
          {promos && <div><span>Promociones</span><small>{promos.aceptado ? "Aceptó" : "No aceptó"} · {fHora(promos.fecha)}</small></div>}
        </div>
      </div>
    </div>
  </>;
}
