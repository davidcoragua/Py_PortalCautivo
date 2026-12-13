/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Antenas WiFi»: rendimiento por zona, mapa de calor y administración de antenas. */
import {
  G, $, $$, fmt, esc, estado, api, postJson, aviso, cargarEn, conPeriodo, delta, hace, ico,
  fCorta, diaConFecha, hora2, rangoHora, porcentaje, DIAS, DIAS_LARGO, LUNES_A_DOMINGO,
} from "./comun.js";
import { contador } from "./modulos.js";

const nombreAntena = (a) => a.nombre || `Sin nombre (${a.mac.slice(-5)})`;

export async function cargar() {
  const d = await cargarEn($("#vista-antenas"), api(conPeriodo("/admin/api/antenas")), "No se pudieron cargar las antenas");
  if (!d) return;
  estado.ultimasAntenas = d;
  contador("antenas", "gestion", d.antenas.filter((a) => !a.nombre).length);
  pintar(d);
}

export function pintar(d) {
  // Colores fijos por antena (según su orden de registro) para que no cambien al filtrar
  const porRegistro = [...d.antenas].sort((a, b) => (a.registrada || "~").localeCompare(b.registrada || "~") || a.mac.localeCompare(b.mac));
  const color = Object.fromEntries(porRegistro.map((a, i) => [a.mac, G.PALETA[i % G.PALETA.length]]));
  const conDatos = d.antenas.filter((a) => a.visitas);

  pintarTarjetas(d.antenas.filter((a) => a.visitas || a.nombre), color);
  $("#leyAntenas").innerHTML = conDatos.map((a) => `<span><i style="background:${color[a.mac]}"></i>${esc(nombreAntena(a))}</span>`).join("");
  G.area($("#g-antenas-serie"), d.fechas.map((f, i) => ({
    etiqueta: fCorta(f), titulo: diaConFecha(f),
    valores: Object.fromEntries(conDatos.map((a) => [a.mac, a.serie[i]])),
  })), conDatos.map((a) => ({ clave: a.mac, nombre: nombreAntena(a), color: color[a.mac], relleno: 0, grosor: 2.2 })), 280);
  G.dona($("#g-antenas-dona"), conDatos.map((a) => ({ nombre: nombreAntena(a), valor: a.visitas, color: color[a.mac] })), { centro: "conexiones" });
  pintarCalor(d, "#g-calor");
  pintarGestion(d);
}

function pintarTarjetas(antenas, color) {
  $("#antenasCards").innerHTML = antenas.length ? antenas.map((a, i) => {
    const reciente = a.ultima && Date.now() - new Date(a.ultima).getTime() < 24 * 3600e3;
    return `<div class="antena${a.nombre ? "" : " antena--sin-nombre"}" style="--c:${color[a.mac]}">
      <div class="antena__top">
        <div><div class="antena__rank">${a.visitas ? "#" + (i + 1) : "Sin uso"}</div>
          <h3>${esc(nombreAntena(a))}</h3><div class="antena__zona">${esc(a.zona || a.mac)}</div></div>
        <span class="antena__icono">${ico("antena")}</span>
      </div>
      <div class="antena__v num">${fmt.format(a.visitas)}<small>conexiones</small></div>
      <div class="antena__barra"><div data-w="${a.participacion}"></div></div>
      <div class="antena__datos">
        <div><small>Participación</small><b>${a.participacion}%</b></div>
        <div><small>vs. periodo anterior</small>${delta(a.visitas, a.previo)}</div>
        <div><small>Clientes únicos</small><b class="num">${fmt.format(a.clientes)}</b></div>
        <div><small>Extranjeros</small><b>${porcentaje(a.extranjeros, a.clientes)}%</b></div>
        <div><small>Hora pico</small><b>${a.horaPico == null ? "—" : hora2(a.horaPico)}</b></div>
        <div><small>Día pico</small><b>${a.diaPico == null ? "—" : DIAS_LARGO[a.diaPico]}</b></div>
      </div>
      <div class="antena__estado${reciente ? "" : " inactiva"}"><i></i>${a.ultima ? "Última conexión " + hace(a.ultima) : "Sin conexiones aún"}</div>
    </div>`;
  }).join("") : '<div class="bloque s12" style="grid-column:1/-1"><div class="vacio">Aún no hay antenas registradas. Agrégalas en «Administrar antenas» con su MAC.</div></div>';
  requestAnimationFrame(() => $$(".antena__barra div").forEach((b) => { b.style.width = b.dataset.w + "%"; }));
}

/* ---------------- mapa de calor (también se usa en Inicio) ---------------- */
export function pintarCalor(d, destino) {
  const filas = d.antenas.filter((a) => a.visitas);
  if (estado.calor === "horas") {
    const horas = Array.from({ length: 24 }, (_, h) => h);
    G.mapaCalor($(destino), filas.map((a) => ({ nombre: nombreAntena(a), valores: a.horas })),
      horas.map((h) => `${h}h`), { titulos: horas.map(rangoHora) });
  } else {
    G.mapaCalor($(destino), filas.map((a) => ({ nombre: nombreAntena(a), valores: LUNES_A_DOMINGO.map((i) => a.semana[i]) })),
      LUNES_A_DOMINGO.map((i) => DIAS[i]), { titulos: LUNES_A_DOMINGO.map((i) => DIAS_LARGO[i]) });
  }
}

// Los botones «Por hora / Por día» de Inicio y de Antenas van sincronizados
$$("[data-calor]").forEach((b) => b.addEventListener("click", () => {
  estado.calor = b.dataset.calor;
  $$("[data-calor]").forEach((x) => x.classList.toggle("activo", x.dataset.calor === estado.calor));
  if (estado.ultimasAntenas) pintarCalor(estado.ultimasAntenas, estado.vista === "resumen" ? "#g-calor-resumen" : "#g-calor");
}));

/* ---------------- administrar antenas (solo Soporte) ---------------- */
function pintarGestion(d) {
  const lista = [...d.antenas].sort((a, b) => (a.nombre ? 0 : -1) - (b.nombre ? 0 : -1) || b.visitas - a.visitas);
  $("#tbodyAntenas").innerHTML = lista.length ? lista.map((a) => `
    <tr data-mac="${esc(a.mac)}">
      <td><code>${esc(a.mac)}</code>${a.nombre ? "" : ' <span class="badge b-error">sin nombre</span>'}</td>
      <td><input class="input" name="nombre" value="${esc(a.nombre || "")}" placeholder="Ej. Piscina Norte" maxlength="40" aria-label="Nombre de ${esc(a.mac)}"></td>
      <td><input class="input" name="zona" value="${esc(a.zona || "")}" placeholder="Ej. Piscinas" maxlength="40" aria-label="Zona de ${esc(a.mac)}"></td>
      <td class="num">${fmt.format(a.visitas)}</td>
      <td>${a.ultima ? hace(a.ultima) : "—"}</td>
      <td><button class="btn" data-guardar>Guardar</button></td>
    </tr>`).join("") : '<tr><td colspan="6"><div class="vacio">Sin antenas registradas</div></td></tr>';
}

async function guardar(mac, nombre, zona) {
  const r = await postJson("/admin/api/antenas", { mac, nombre, zona });
  aviso(r.ok ? `✔ Antena "${nombre}" guardada` : r.error);
  if (r.ok) cargar();
  return r.ok;
}

$("#tbodyAntenas").addEventListener("click", (e) => {
  const tr = e.target.closest("[data-guardar]")?.closest("tr");
  if (tr) guardar(tr.dataset.mac, $("[name=nombre]", tr).value, $("[name=zona]", tr).value);
});
$("#tbodyAntenas").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input")) $("[data-guardar]", e.target.closest("tr")).click();
});
$("#nuevaAntena").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  if (await guardar(f.mac.value, f.nombre.value, f.zona.value)) f.reset();
});
