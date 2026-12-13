/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Clientes»: lista con filtros, contadores por submódulo y ficha de cada cliente. */
import { $, fmt, esc, estado, api, cargarEn, hace, fHora, iniciales, celular, TIPO_TXT } from "./comun.js";
import { contador, submodulosDe } from "./modulos.js";

const POR_PAGINA = 25;
let pagina = 1;
let busquedaPendiente = null;   // texto que llega desde el buscador de Inicio
let contados = false;

/** Busca desde otro módulo: abre «Todos los clientes» con ese texto. */
export function buscar(texto) {
  if (location.hash === "#clientes/todos") {   // ya está abierto: solo se aplica la búsqueda
    $("#q").value = texto;
    pagina = 1;
    cargar();
    return;
  }
  busquedaPendiente = texto;
  location.hash = "clientes/todos";
}

/** Fija los filtros del submódulo elegido (Locales, Extranjeros, Aceptan promociones…). */
export function aplicarFiltros(filtro) {
  $("#q").value = busquedaPendiente ?? "";
  busquedaPendiente = null;
  $("#fTipo").value = filtro.tipo || "";
  $("#fPromos").value = filtro.promos || "";
  $("#fOrden").value = filtro.orden || "reciente";
  pagina = 1;
}

export async function cargar() {
  if (!contados) { contados = true; contarPorSubmodulo(); }
  const p = new URLSearchParams({ q: $("#q").value.trim(), tipo: $("#fTipo").value, promos: $("#fPromos").value,
    orden: $("#fOrden").value, pagina, porPagina: POR_PAGINA });
  if ($("#fRango").checked) { p.set("desde", estado.desde); p.set("hasta", estado.hasta); }
  const d = await cargarEn($("#vista-clientes"), api("/admin/api/clientes?" + p), "No se pudo cargar la lista");
  if (!d) return;
  const paginas = Math.max(1, Math.ceil(d.total / d.porPagina));
  if (pagina > paginas) { pagina = paginas; return cargar(); }
  pintarLista(d, paginas);
}

// Una consulta liviana por submódulo para mostrar cuántos clientes tiene cada uno
async function contarPorSubmodulo() {
  const items = submodulosDe("clientes").filter((i) => !i.sinContador);
  const totales = await Promise.all(items.map((i) => api("/admin/api/clientes?" + new URLSearchParams({
    tipo: i.filtro.tipo || "", promos: i.filtro.promos || "", porPagina: 5,
  })).then((d) => d.total).catch(() => 0)));
  items.forEach((i, n) => contador("clientes", i.id, totales[n]));
}

function pintarLista(d, paginas) {
  $("#tbody").innerHTML = d.clientes.length ? d.clientes.map((c) => `
    <tr data-id="${c.id}" tabindex="0">
      <td><div class="cel-cliente"><span class="avatar">${esc(iniciales(c.nombre, c.apellido))}</span>
        <div><b>${esc(c.nombre)} ${esc(c.apellido)}</b><small>${esc(c.tipo_documento)} ${esc(c.numero_documento)}</small></div></div></td>
      <td class="cel-contacto">${esc(c.correo)}<small>${esc(celular(c.celular))}</small></td>
      <td>${esc(c.procedencia || "—")}<br><span class="badge b-${c.procedencia_tipo}">${TIPO_TXT[c.procedencia_tipo] || ""}</span></td>
      <td class="num"><b>${c.visitas}</b>${c.visitas > 1 ? ' <span class="badge b-local">recurrente</span>' : ""}</td>
      <td>${fHora(c.ultima)}<br><small class="kpi__d">${hace(c.ultima)}</small></td>
      <td>${c.acepta_promociones ? '<span class="badge b-promo">Sí</span>' : '<span class="badge b-nopromo">No</span>'}</td>
    </tr>`).join("") : '<tr><td colspan="6"><div class="vacio">No hay clientes que coincidan con la búsqueda</div></td></tr>';
  const desde = d.total ? (d.pagina - 1) * d.porPagina + 1 : 0;
  $("#pagInfo").textContent = `${fmt.format(desde)}–${fmt.format(Math.min(d.pagina * d.porPagina, d.total))} de ${fmt.format(d.total)} clientes`;
  $("#pagAnt").disabled = d.pagina <= 1;
  $("#pagSig").disabled = d.pagina >= paginas;
}

/* ---------------- filtros y paginación ---------------- */
const desdePrimeraPagina = () => { pagina = 1; cargar(); };
let espera;
$("#q").addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(desdePrimeraPagina, 250); });
["#fTipo", "#fPromos", "#fOrden", "#fRango"].forEach((id) => $(id).addEventListener("change", desdePrimeraPagina));
$("#pagAnt").addEventListener("click", () => { if (pagina > 1) { pagina--; cargar(); } });
$("#pagSig").addEventListener("click", () => { pagina++; cargar(); });
$("#tbody").addEventListener("click", (e) => {
  const tr = e.target.closest("tr[data-id]");
  if (tr) location.hash = `clientes/${tr.dataset.id}`;
});
$("#tbody").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.closest("tr[data-id]")?.click(); });

/* ---------------- ficha del cliente (panel lateral) ---------------- */
const ficha = $("#ficha"), velo = $("#velo");

export async function abrirFicha(id) {
  ficha.innerHTML = '<div class="vacio">Cargando…</div>';
  velo.hidden = false;
  requestAnimationFrame(() => { velo.classList.add("abierto"); ficha.classList.add("abierto"); });
  ficha.setAttribute("aria-hidden", "false");
  let d;
  try { d = await api("/admin/api/clientes/" + id); }
  catch (_) { ficha.innerHTML = '<div class="vacio">No se encontró el cliente</div>'; return; }

  // Al cerrar se vuelve al módulo y submódulo desde donde se abrió
  const volverA = estado.sub ? `${estado.vista}/${estado.sub}` : estado.vista;
  ficha.innerHTML = htmlFicha(d);
  const cerrar = () => { location.hash = volverA; };
  $(".cerrar", ficha).addEventListener("click", cerrar);
  velo.onclick = cerrar;
  $(".cerrar", ficha).focus();
}

export function cerrarFicha() {
  if (!ficha.classList.contains("abierto")) return;
  velo.classList.remove("abierto");
  ficha.classList.remove("abierto");
  ficha.setAttribute("aria-hidden", "true");
  setTimeout(() => { velo.hidden = true; }, 220);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ficha.classList.contains("abierto")) $(".cerrar", ficha)?.click(); });

function htmlFicha(d) {
  const c = d.cliente;
  const promos = d.consentimientos.find((x) => x.tipo === "promociones");
  const terminos = d.consentimientos.find((x) => x.tipo === "terminos");
  return `
    <div class="ficha__head">
      <button class="btn btn--ghost cerrar" aria-label="Cerrar">✕</button>
      <div class="avatar">${esc(iniciales(c.nombre, c.apellido))}</div>
      <h2>${esc(c.nombre)} ${esc(c.apellido)}</h2>
      <p>Cliente desde ${fHora(c.creado_en)}</p>
    </div>
    <div class="ficha__body">
      <div class="mini-kpis">
        <div><b class="num">${c.total_visitas}</b><small>visitas</small></div>
        <div><b class="num">${d.dispositivos.length}</b><small>dispositivos</small></div>
        <div><b>${c.acepta_promociones ? "Sí" : "No"}</b><small>promociones</small></div>
      </div>
      <div class="card"><h3>Datos de contacto</h3><p class="card__sub">Registrados en su última visita</p>
        <div class="datos">
          <div><small>Documento</small><b>${esc(c.tipo_documento)} ${esc(c.numero_documento)}</b></div>
          <div><small>Celular</small><b>${esc(celular(c.celular))}</b></div>
          <div><small>Correo</small><b><a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a></b></div>
          <div><small>Procedencia</small><b>${esc(d.visitas[0]?.procedencia || "—")}</b></div>
        </div>
      </div>
      <div class="card"><h3>Historial de visitas</h3><p class="card__sub">${d.visitas.length} conexiones registradas</p>
        <div class="linea-tiempo">${d.visitas.map((v) => `
          <div class="hito"><i></i><div><b>${fHora(v.inicio)}</b> <span class="badge b-${v.estado === "autorizado" ? "ok" : esc(v.estado)}">${esc(v.estado)}</span>
            <small>${esc(v.procedencia)} · ${esc(v.ap || v.ap_mac || "AP desconocido")} · ${esc(v.sistema)} · ${v.minutos_otorgados} min</small></div></div>`).join("")}
        </div>
      </div>
      <div class="card"><h3>Dispositivos</h3><p class="card__sub">Identificados por su dirección MAC</p>
        <div class="lista-simple">${d.dispositivos.map((x) => `<div><code>${esc(x.mac)}</code><small>última vez ${hace(x.ultima_conexion)}</small></div>`).join("") || "<small>Sin dispositivos</small>"}</div>
      </div>
      <div class="card"><h3>Consentimientos (Ley N.° 29733)</h3><p class="card__sub">Último registro de cada autorización</p>
        <div class="lista-simple">
          ${terminos ? `<div><span>Términos y tratamiento de datos</span><small>${terminos.aceptado ? "Aceptó" : "No aceptó"} · v${esc(terminos.version_terminos)} · ${fHora(terminos.fecha)}</small></div>` : ""}
          ${promos ? `<div><span>Promociones</span><small>${promos.aceptado ? "Aceptó" : "No aceptó"} · ${fHora(promos.fecha)}</small></div>` : ""}
        </div>
      </div>
    </div>`;
}
