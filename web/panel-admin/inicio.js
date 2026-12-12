/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Inicio» → «Resumen general»: indicadores y gráficos del periodo. */
import {
  G, $, fmt, esc, estado, api, cargarEn, conPeriodo, delta, hace, ico, iniciales, porcentaje,
  fCorta, diaConFecha, rangoHora, COLORES, TIPO_TXT, DIAS, DIAS_LARGO, LUNES_A_DOMINGO,
} from "./comun.js";
import { pintarCalor } from "./antenas.js";
import { buscar } from "./clientes.js";

const [G1, G2, G3, G4, , , G7] = G.PALETA;

$("#buscador").addEventListener("submit", (e) => {
  e.preventDefault();
  buscar($("#qResumen").value.trim());
});

export async function cargar() {
  // El mapa de calor usa los datos por antena; se piden en paralelo con el resumen
  api(conPeriodo("/admin/api/antenas")).then((a) => {
    estado.ultimasAntenas = a;
    if (estado.vista === "resumen") pintarCalor(a, "#g-calor-resumen");
  }).catch(() => {});
  const d = await cargarEn($("#vista-resumen"), api(conPeriodo("/admin/api/dashboard")), "No se pudieron cargar los datos");
  if (!d) return;
  estado.ultimoResumen = d;
  pintar(d);
}

/** Redibuja con los últimos datos (al cambiar el tamaño de la ventana). */
export function redibujar() {
  if (estado.ultimoResumen) pintar(estado.ultimoResumen);
  if (estado.ultimasAntenas) pintarCalor(estado.ultimasAntenas, "#g-calor-resumen");
}

// Indicador compacto: ícono + título, cifra con mini línea (serie) o barra de % (pct), y nota al pie
function kpi({ titulo, icono, valor, sufijo = "", serie, pct, nota, acento, tono = "" }) {
  const grafico = serie ? G.spark(serie, acento)
    : pct != null ? `<span class="kpi__barra"><small>${pct}%</small><i><b style="width:${Math.min(pct, 100)}%;background:${acento}"></b></i></span>` : "";
  return `<div class="kpi" style="--acento:${acento}">
    <span class="kpi__t"><span class="kpi__ico ${tono}">${ico(icono)}</span>${titulo}</span>
    <span class="kpi__v">${valor}<small>${sufijo}</small></span>${grafico}
    <span class="kpi__d">${nota}</span></div>`;
}

function pintar(d) {
  pintarIndicadores(d);

  G.area($("#g-serie"), d.serie.map((s) => ({
    etiqueta: fCorta(s.dia), titulo: diaConFecha(s.dia), valores: { visitas: s.visitas, nuevos: s.nuevos },
  })), [
    { clave: "visitas", nombre: "Visitas", color: COLORES.principal },
    { clave: "nuevos", nombre: "Clientes nuevos", color: G3, relleno: 0.1, grosor: 2 },
  ], 215);
  G.dona($("#g-tipos"), [
    { nombre: "Local", valor: d.tipos.local, color: COLORES.local },
    { nombre: "Otras regiones", valor: d.tipos.region, color: COLORES.region },
    { nombre: "Extranjeros", valor: d.tipos.pais, color: COLORES.pais },
  ], { centro: "clientes" });

  G.barrasH($("#g-top"), d.topProcedencias.map((t) => ({ nombre: t.nombre, detalle: TIPO_TXT[t.tipo], valor: t.visitas, color: COLORES[t.tipo] })));
  G.barrasH($("#g-aps"), d.puntosAcceso.map((a) => ({ nombre: a.nombre, valor: a.visitas, color: COLORES.principal })));

  G.barras($("#g-horas"), d.horas.map((v, h) => ({ etiqueta: `${h}h`, titulo: rangoHora(h), valor: v })), { color: G2, pico: G1, alto: 165 });
  G.barras($("#g-semana"), LUNES_A_DOMINGO.map((i) => ({ etiqueta: DIAS[i], titulo: DIAS_LARGO[i], valor: d.semana[i] })), { color: G3, pico: G7, alto: 165 });
  $("#feed").innerHTML = d.recientes.length ? d.recientes.map((r) => `
    <a href="#resumen/${r.id}">
      <span class="avatar">${esc(iniciales(r.nombre, r.apellido))}</span>
      <span><b>${esc(r.nombre)} ${esc(r.apellido)}</b><small>${esc(r.procedencia)}${r.ap ? " · " + esc(r.ap) : ""}</small></span>
      <small>${hace(r.inicio)}</small>
    </a>`).join("") : '<div class="vacio">Aún no hay conexiones</div>';

  G.dona($("#g-sistemas"), d.sistemas.map((s, i) => ({ nombre: s.nombre, valor: s.visitas, color: G.PALETA[i % G.PALETA.length] })), { centro: "conexiones" });
  G.dona($("#g-fidel"), [
    { nombre: "Nuevos", valor: d.kpi.nuevos, color: G1 },
    { nombre: "Regresaron", valor: d.kpi.recurrentes, color: G2 },
  ], { centro: "clientes" });
  G.dona($("#g-docs"), [
    { nombre: "DNI", valor: d.documentos.DNI, color: G1 },
    { nombre: "Carné ext.", valor: d.documentos.CE, color: G2 },
    { nombre: "Pasaporte", valor: d.documentos.PAS, color: G3 },
  ], { centro: "clientes" });
}

function pintarIndicadores(d) {
  const k = d.kpi, p = d.previo;
  const pctPromo = porcentaje(k.promociones, k.visitantes);
  const antenasActivas = d.puntosAcceso.filter((a) => a.visitas).length;
  const visitasPorCliente = k.visitantes ? (k.visitas / k.visitantes).toLocaleString("es-PE", { maximumFractionDigits: 1 }) : "0";
  const visitasDia = d.serie.map((s) => s.visitas);
  $("#kpis").innerHTML = [
    { titulo: "Conexiones al WiFi", icono: "grafico", valor: fmt.format(k.visitas), serie: visitasDia, acento: G1,
      nota: `${delta(k.visitas, p.visitas)}vs. ${fCorta(d.rango.previoDesde)} – ${fCorta(d.rango.previoHasta)}` },
    { titulo: "Clientes únicos", icono: "personas", valor: fmt.format(k.visitantes), serie: visitasDia, acento: G2, tono: "t2",
      nota: `${delta(k.visitantes, p.visitantes)}${visitasPorCliente} visitas c/u` },
    { titulo: "Clientes nuevos", icono: "usuario", valor: fmt.format(k.nuevos), serie: d.serie.map((s) => s.nuevos), acento: G3, tono: "t3",
      nota: `${delta(k.nuevos, p.nuevos)}primera visita` },
    { titulo: "Regresaron", icono: "estrella", valor: fmt.format(k.recurrentes), pct: porcentaje(k.recurrentes, k.visitantes), acento: G7, tono: "t3",
      nota: "de los clientes del periodo" },
    { titulo: "Aceptan promociones", icono: "megafono", valor: fmt.format(k.promociones), pct: pctPromo, acento: G4, tono: "t4",
      nota: `${delta(pctPromo, porcentaje(p.promociones, p.visitantes))}contactos para marketing` },
    { titulo: "Extranjeros", icono: "avion", valor: fmt.format(k.extranjeros), pct: porcentaje(k.extranjeros, k.visitantes), acento: G2, tono: "t2",
      nota: "con carné o pasaporte" },
    { titulo: "Antenas activas", icono: "antena", valor: fmt.format(antenasActivas), sufijo: `/${fmt.format(d.puntosAcceso.length)}`,
      pct: porcentaje(antenasActivas, d.puntosAcceso.length), acento: G1, nota: "con conexiones en el periodo" },
  ].map(kpi).join("");
}
