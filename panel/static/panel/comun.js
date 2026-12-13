/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Piezas compartidas por todos los módulos del panel: estado, servidor, formatos e íconos. */
import G from "./graficos.js";

export { G };
export const { fmt, esc } = G;
export const $ = (s, c = document) => c.querySelector(s);
export const $$ = (s, c = document) => [...c.querySelectorAll(s)];

/* ---------------- estado de la pantalla ---------------- */
export const estado = {
  yo: null,                // colaborador que ingresó
  desde: "", hasta: "",    // periodo elegido (AAAA-MM-DD, hora de Lima)
  vista: "resumen",        // módulo abierto
  sub: null,               // submódulo abierto
  cargado: {},             // módulos que ya pidieron sus datos
  calor: "horas",          // mapa de calor: "horas" o "semana"
  ultimoResumen: null,     // últimas respuestas, para redibujar al cambiar el tamaño
  ultimasAntenas: null,
};

/* ---------------- textos y colores ---------------- */
const [G1, G2, G3, G4] = G.PALETA;
export const COLORES = { principal: G1, local: G2, region: G3, pais: G4 };
export const TIPO_TXT = { local: "Local", region: "Región", pais: "Extranjero" };
export const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const DIAS_LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const LUNES_A_DOMINGO = [1, 2, 3, 4, 5, 6, 0];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/* ---------------- fechas y formatos ---------------- */
export const hoyLima = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
export function sumarDias(iso, n) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const fCorta = (iso) => { const [, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]}`; };
export const fLarga = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]} ${y}`; };
export const diaConFecha = (iso) => `${DIAS_LARGO[new Date(iso + "T12:00:00Z").getUTCDay()]} ${fLarga(iso)}`;
export const hora2 = (h) => `${String(h).padStart(2, "0")}:00`;
export const rangoHora = (h) => `${hora2(h)} – ${String(h).padStart(2, "0")}:59`;

export function fHora(isoUtc) {
  if (!isoUtc) return "—";
  return new Date(isoUtc).toLocaleString("es-PE",
    { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function hace(isoUtc) {
  const s = (Date.now() - new Date(isoUtc).getTime()) / 1000;
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `hace ${Math.floor(s / 86400)} d`;
  return fHora(isoUtc);
}
export const iniciales = (n, a) => (((n || "?")[0] || "?") + ((a || "")[0] || "")).toUpperCase();
export function celular(c) {
  const m = /^\+51(\d{3})(\d{3})(\d{3})$/.exec(c || "");
  return m ? `+51 ${m[1]} ${m[2]} ${m[3]}` : c || "";
}
export const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/** Variación contra el periodo anterior: ▲ 12% · ▼ 3% · = · nuevo */
export function delta(actual, previo) {
  if (!previo && !actual) return '<span class="delta igual">=</span>';
  if (!previo) return '<span class="delta sube">nuevo</span>';
  const p = Math.round(((actual - previo) / previo) * 100);
  const cls = p > 0 ? "sube" : p < 0 ? "baja" : "igual";
  return `<span class="delta ${cls}">${p > 0 ? "▲" : p < 0 ? "▼" : "="} ${Math.abs(p)}%</span>`;
}

/* ---------------- servidor ---------------- */
// Token CSRF de Django (ASVS V3.5): la plantilla lo deja en <meta name="csrf-token">; sin él, el servidor rechaza el POST
const CSRF = document.querySelector('meta[name="csrf-token"]')?.content || "";
export const avisos = { debeCambiarClave: () => {} };       // lo completa cuenta.js

/** GET a la API. Si la sesión venció vuelve al login; si la clave es temporal pide cambiarla. */
export async function api(url) {
  const r = await fetch(url, { credentials: "same-origin" });
  if (r.status === 401) { location.replace("/admin/login"); throw new Error("sesión"); }
  if (r.status === 403 && (await r.clone().json().catch(() => ({}))).debeCambiar) {
    avisos.debeCambiarClave();
    throw new Error("sesión");
  }
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

/** POST con JSON. Devuelve { ok, error } para mostrar el mensaje del servidor. */
export async function postJson(url, cuerpo) {
  try {
    const r = await fetch(url, { method: "POST", credentials: "same-origin",
      headers: { "X-CSRFToken": CSRF, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo ?? {}) });
    if (r.status === 401) { location.replace("/admin/login"); return { ok: false }; }
    const d = await r.json().catch(() => ({}));
    return r.ok && d.ok ? { ok: true } : { ok: false, error: d.error || "No se pudo completar la acción" };
  } catch (_) { return { ok: false, error: "Sin conexión con el servidor" }; }
}

/** Pide datos mostrando la sección «cargando»; ante un error avisa y devuelve null. */
export async function cargarEn(seccion, peticion, error) {
  seccion.classList.add("cargando");
  try { return await peticion; }
  catch (e) { if (e.message !== "sesión") aviso(error); return null; }
  finally { seccion.classList.remove("cargando"); }
}
export const conPeriodo = (url) => `${url}${url.includes("?") ? "&" : "?"}desde=${estado.desde}&hasta=${estado.hasta}`;

export function aviso(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

/* ---------------- íconos (trazos de 24×24) ---------------- */
const ICONOS = {
  grafico: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  cuadros: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  personas: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c0-3-1.5-5-4-5.7"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  estrella: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  megafono: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  mapa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  avion: '<path d="M10.5 13.5L3 11l1.5-1.5 8 1 4-4a2 2 0 0 1 3 3l-4 4 1 8L15 23l-2.5-7.5L9 19v2l-1.5 1L6 18l-4-1.5L3 15h2z"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  plegar: '<path d="M15 18l-6-6 6-6"/>',
  antena: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>',
};
export const ico = (nombre) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre]}</svg>`;
