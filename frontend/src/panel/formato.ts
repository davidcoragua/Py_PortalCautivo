/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Textos, colores, fechas y formatos compartidos por todos los módulos del panel. */
import { PALETA, fmt } from "./graficos";

export { fmt };

const [G1, G2, G3, G4] = PALETA;
export const COLORES = { principal: G1, local: G2, region: G3, pais: G4 } as const;
export type TipoProcedencia = "local" | "region" | "pais";
export const TIPO_TXT: Record<string, string> = { local: "Local", region: "Región", pais: "Extranjero" };
export const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const DIAS_LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const LUNES_A_DOMINGO = [1, 2, 3, 4, 5, 6, 0];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/* ---------------- fechas ---------------- */
export const hoyLima = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
export function sumarDias(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const fCorta = (iso: string) => { const [, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]}`; };
const fLarga = (iso: string) => { const [y, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]} ${y}`; };
export const diaConFecha = (iso: string) => `${DIAS_LARGO[new Date(iso + "T12:00:00Z").getUTCDay()]} ${fLarga(iso)}`;
export const hora2 = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const rangoHora = (h: number) => `${hora2(h)} – ${String(h).padStart(2, "0")}:59`;

export function fHora(isoUtc: string | null | undefined) {
  if (!isoUtc) return "—";
  return new Date(isoUtc).toLocaleString("es-PE",
    { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function hace(isoUtc: string) {
  const s = (Date.now() - new Date(isoUtc).getTime()) / 1000;
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `hace ${Math.floor(s / 86400)} d`;
  return fHora(isoUtc);
}
export const iniciales = (n?: string, a?: string) => (((n || "?")[0] || "?") + ((a || "")[0] || "")).toUpperCase();
export function celular(c: string | null | undefined) {
  const m = /^\+51(\d{3})(\d{3})(\d{3})$/.exec(c || "");
  return m ? `+51 ${m[1]} ${m[2]} ${m[3]}` : c || "";
}
export const porcentaje = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0);

export const saludo = () => {
  const hora = Number(new Intl.DateTimeFormat("es-PE", { hour: "numeric", hourCycle: "h23", timeZone: "America/Lima" }).format(new Date()));
  return hora < 12 ? "buenos días" : hora < 19 ? "buenas tardes" : "buenas noches";
};

/** Aviso flotante de 3 segundos (toast). */
export function aviso(msg: string | undefined) {
  if (!msg) return;
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}
