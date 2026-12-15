/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Cabecera, como el ERP: «Buscar o ir a…» (Ctrl+K), año y mes del periodo, y avisos. */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Yo } from "./api";
import { hoyLima } from "./formato";
import { MODULOS, ORDEN_MODULOS, gruposDe, puedeVer } from "./modulos";

/* ---------------- Buscar o ir a… (Ctrl+K) ---------------- */
interface Destino { nombre: string; detalle: string; c: string; ir: () => void }
const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function Paleta({ abierta, cerrar, yo, buscar }: { abierta: boolean; cerrar: () => void; yo: Yo | null; buscar: (t: string) => void }) {
  const [q, setQ] = useState("");
  const [elegida, setElegida] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!abierta) return;
    setQ(""); setElegida(0);
    entrada.current?.focus();
  }, [abierta]);

  // Todos los destinos que la persona puede abrir: cada módulo y cada una de sus secciones
  const texto = q.trim(), buscado = normalizar(texto);
  const opciones: Destino[] = ORDEN_MODULOS.filter((m) => puedeVer(m, yo?.rol))
    .flatMap((m) => gruposDe(m, yo?.rol).flatMap(([, items]) => items.map((i) => ({
      nombre: i.t, detalle: MODULOS[m].titulo, c: MODULOS[m].color, ir: () => { location.hash = `${m}/${i.id}`; },
    }))))
    .filter((d) => !buscado || normalizar(`${d.nombre} ${d.detalle}`).includes(buscado));
  if (texto) opciones.push({ nombre: `Buscar «${texto}» en clientes`, detalle: "Nombre, documento, correo o celular", c: MODULOS.clientes.color, ir: () => buscar(texto) });
  const actual = Math.min(elegida, Math.max(opciones.length - 1, 0));

  const elegir = (o?: Destino) => { if (o) { cerrar(); o.ir(); } };
  return (
    <div className="paleta" id="paleta" hidden={!abierta} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div className="paleta__caja" role="dialog" aria-label="Buscar o ir a">
        <input className="paleta__q" id="paletaQ" type="search" placeholder="Ir a un módulo o buscar un cliente…" autoComplete="off" aria-controls="paletaL"
          ref={entrada} value={q} onChange={(e) => { setQ(e.target.value); setElegida(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const n = (actual + (e.key === "ArrowDown" ? 1 : -1) + opciones.length) % (opciones.length || 1);
              setElegida(n);
              lista.current?.children[n]?.scrollIntoView({ block: "nearest" });
            } else if (e.key === "Enter") { e.preventDefault(); elegir(opciones[actual]); }
          }} />
        <ul className="paleta__l" id="paletaL" role="listbox" ref={lista}>
          {opciones.map((o, i) => (
            <li key={i} role="option" aria-selected={i === actual} style={{ "--c": o.c } as CSSProperties} onClick={() => elegir(o)}>
              <i></i><span>{o.nombre}</span><small>{o.detalle}</small></li>
          ))}
        </ul>
        <p className="paleta__pie"><kbd>↑</kbd><kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar</p>
      </div>
    </div>
  );
}

/* ---------------- Avisos ---------------- */
export interface Aviso { modulo: string; ir: string; t: string; d: string }

export function Avisos({ avisos }: { avisos: Aviso[] }) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const clic = (e: MouseEvent) => { if (!(e.target as Element).closest(".avisos")) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("click", clic);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("click", clic); document.removeEventListener("keydown", tecla); };
  }, [abierto]);
  return (
    <div className="avisos">
      <button className="icono" id="btnAvisos" type="button" aria-label="Avisos" aria-haspopup="true" aria-expanded={abierto} data-tip="Avisos"
        onClick={(e) => { e.stopPropagation(); setAbierto(!abierto); }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        <i className="punto" id="nAvisos">{avisos.length || ""}</i>
      </button>
      <div className="menu menu--avisos" id="menuAvisos" role="menu" hidden={!abierto} onClick={(e) => { if ((e.target as Element).closest("a")) setAbierto(false); }}>
        <div className="menu__t">Avisos</div>
        {avisos.length
          ? avisos.map((a) => <a key={a.ir} role="menuitem" className="aviso" href={`#${a.ir}`}><b>{a.t}</b><small>{a.d}</small></a>)
          : <div className="aviso vacio">Sin avisos por ahora</div>}
      </div>
    </div>
  );
}

/* ---------------- Periodo: año y mes de la cabecera ---------------- */
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const PRIMER_ANIO = 2025;   // el portal empezó a registrar visitantes en 2025
const LIBRE = "libre";      // el periodo no coincide con un mes ni con un año completo

export const finDeMes = (anio: number, mes: number) => new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);   // mes 1-12
export const tope = (iso: string) => (iso > hoyLima() ? hoyLima() : iso);   // nunca más allá de hoy

/** Rango del año completo (mes 0) o de un mes, sin pasar de hoy. */
export function rangoDe(anio: number, mes: number): [string, string] {
  if (mes === 0) return [`${anio}-01-01`, tope(`${anio}-12-31`)];
  return [`${anio}-${String(mes).padStart(2, "0")}-01`, tope(finDeMes(anio, mes))];
}

// Meses que se pueden elegir: los del año, sin pasar del mes actual
const ultimoMes = (anio: number) => { const hoy = hoyLima(); return anio === Number(hoy.slice(0, 4)) ? Number(hoy.slice(5, 7)) : 12; };

export function SelectorPeriodo({ desde, hasta, fijar }: { desde: string; hasta: string; fijar: (d: string, h: string) => void }) {
  const hoy = hoyLima();
  const anios: number[] = [];
  for (let a = Number(hoy.slice(0, 4)); a >= PRIMER_ANIO; a--) anios.push(a);
  // Los selectores muestran el mes o el año cuando el periodo coincide; si no, «Otro periodo»
  const anio = Number(hasta.slice(0, 4) || hoy.slice(0, 4));
  const m = Number(desde.slice(5, 7));
  let mes = LIBRE;
  if (desde === `${anio}-01-01` && hasta === tope(`${anio}-12-31`)) mes = "0";
  else if (desde === `${anio}-${String(m).padStart(2, "0")}-01` && hasta === tope(finDeMes(anio, m))) mes = String(m);

  const cambiarAnio = (nuevo: number) => {
    // Al cambiar de año se mantiene el mes elegido si existe en ese año; si no, todo el año
    const conservar = mes !== LIBRE && Number(mes) <= ultimoMes(nuevo) ? Number(mes) : 0;
    fijar(...rangoDe(nuevo, conservar));
  };
  return (
    <div className="selector" role="group" aria-label="Periodo de trabajo">
      <select id="anio" aria-label="Año" value={String(anio)} onChange={(e) => cambiarAnio(Number(e.target.value))}>
        {anios.map((a) => <option key={a} value={String(a)}>{a}</option>)}
      </select>
      <select id="mes" aria-label="Mes" value={mes} onChange={(e) => { if (e.target.value !== LIBRE) fijar(...rangoDe(anio, Number(e.target.value))); }}>
        <option value={LIBRE} hidden>Otro periodo</option>
        <option value="0">Todo el año</option>
        {MESES.slice(0, ultimoMes(anio)).map((n, i) => <option key={n} value={String(i + 1)}>{n}</option>)}
      </select>
    </div>
  );
}
