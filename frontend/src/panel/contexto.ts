/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Estado compartido del panel (quién ingresó, periodo, qué módulo recargar) y utilidades de los módulos. */
import { createContext, useContext, useEffect, useRef, useState, type DependencyList } from "react";
import { SesionVencida, type Yo } from "./api";
import { aviso } from "./formato";
import type { Vista } from "./modulos";

export type ModoCalor = "horas" | "semana";

export interface EstadoPanel {
  yo: Yo | null;
  desde: string;
  hasta: string;
  vista: Vista;
  sub: string;
  /** Cada vez que cambia, el módulo indicado vuelve a pedir sus datos. */
  recarga: { n: number; vista: Vista | "" };
  /** Cambia al cambiar el ancho disponible: los gráficos se redibujan. */
  ancho: number;
  calor: ModoCalor;
  setCalor: (m: ModoCalor) => void;
  contador: (modulo: Vista, sub: string, valor: number) => void;
}

export const Panel = createContext<EstadoPanel | null>(null);

export function usePanel(): EstadoPanel {
  const p = useContext(Panel);
  if (!p) throw new Error("Panel sin contexto");
  return p;
}

export const conPeriodo = (url: string, p: { desde: string; hasta: string }) =>
  `${url}${url.includes("?") ? "&" : "?"}desde=${p.desde}&hasta=${p.hasta}`;

/** Recarga del módulo: se ejecuta cuando el panel pide recargar este módulo. */
export function useRecarga(vista: Vista, cargar: () => void) {
  const { recarga } = usePanel();
  const ultima = useRef(cargar);
  ultima.current = cargar;
  useEffect(() => {
    if (recarga.vista === vista) ultima.current();
  }, [recarga, vista]);
}

/** Pide datos mostrando la sección «cargando»; ante un error avisa y devuelve null. */
export function useCargando(): [boolean, <T>(peticion: Promise<T>, error: string) => Promise<T | null>] {
  const [cargando, setCargando] = useState(false);
  const cargar = async <T,>(peticion: Promise<T>, error: string): Promise<T | null> => {
    setCargando(true);
    try { return await peticion; }
    catch (e) { if (!(e instanceof SesionVencida)) aviso(error); return null; }
    finally { setCargando(false); }
  };
  return [cargando, cargar];
}

/** Dibuja un gráfico SVG en el contenedor cuando cambian sus datos o el ancho de la pantalla. */
export function useDibujo<E extends HTMLElement = HTMLDivElement>(dibujar: (el: E) => void, deps: DependencyList) {
  const ref = useRef<E>(null);
  const { ancho } = usePanel();
  useEffect(() => {
    if (ref.current) dibujar(ref.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, ancho]);
  return ref;
}
