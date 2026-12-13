/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Periodo de trabajo: año y mes de la cabecera (como el ERP), atajos Hoy/7/30/90 días y fechas libres. */
import { $, $$, estado, hoyLima, sumarDias } from "./comun.js";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const PRIMER_ANIO = 2025;   // el portal empezó a registrar visitantes en 2025
const LIBRE = "libre";      // el periodo no coincide con un mes ni con un año completo

const chips = $$(".chip[data-dias]");
const selAnio = $("#anio"), selMes = $("#mes");
let alCambiar = () => {};

/** Prepara los controles; «cambio» se llama cada vez que la persona elige otro periodo. */
export function iniciarPeriodo(cambio) {
  alCambiar = cambio;
  const hoy = hoyLima();
  for (let a = Number(hoy.slice(0, 4)); a >= PRIMER_ANIO; a--) selAnio.add(new Option(String(a), String(a)));
  ultimosDias(30);
}

const finDeMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);   // mes 1-12
const tope = (iso) => (iso > hoyLima() ? hoyLima() : iso);   // nunca más allá de hoy

// Meses que se pueden elegir: los del año, sin pasar del mes actual
function pintarMeses(anio) {
  const hoy = hoyLima();
  const ultimo = Number(anio) === Number(hoy.slice(0, 4)) ? Number(hoy.slice(5, 7)) : 12;
  selMes.innerHTML = `<option value="${LIBRE}" hidden>Otro periodo</option><option value="0">Todo el año</option>`
    + MESES.slice(0, ultimo).map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
}

// Los selectores muestran el mes o el año cuando el periodo coincide; si no, «Otro periodo»
function reflejarEnSelectores() {
  const anio = estado.hasta.slice(0, 4);
  selAnio.value = anio;
  pintarMeses(anio);
  const [y, m] = [Number(anio), Number(estado.desde.slice(5, 7))];
  let valor = LIBRE;
  if (estado.desde === `${anio}-01-01` && estado.hasta === tope(`${anio}-12-31`)) valor = "0";
  else if (estado.desde === `${anio}-${String(m).padStart(2, "0")}-01` && estado.hasta === tope(finDeMes(y, m))) valor = String(m);
  selMes.value = valor;
}

function fijar(desde, hasta, chipActivo = null) {
  estado.desde = desde;
  estado.hasta = hasta;
  $("#desde").value = desde;
  $("#hasta").value = hasta;
  chips.forEach((c) => c.classList.toggle("activo", c === chipActivo));
  reflejarEnSelectores();
}

function ultimosDias(dias) {
  const hasta = hoyLima();
  fijar(sumarDias(hasta, -(dias - 1)), hasta, chips.find((c) => +c.dataset.dias === dias));
}

function desdeSelectores() {
  const anio = Number(selAnio.value), mes = Number(selMes.value);
  if (selMes.value === LIBRE) return;
  if (mes === 0) fijar(`${anio}-01-01`, tope(`${anio}-12-31`));
  else fijar(`${anio}-${String(mes).padStart(2, "0")}-01`, tope(finDeMes(anio, mes)));
  alCambiar();
}

chips.forEach((c) => c.addEventListener("click", () => { ultimosDias(+c.dataset.dias); alCambiar(); }));
["#desde", "#hasta"].forEach((id) => $(id).addEventListener("change", () => {
  if (!$("#desde").value || !$("#hasta").value) return;
  fijar($("#desde").value, $("#hasta").value);
  alCambiar();
}));
selAnio.addEventListener("change", () => {
  // Al cambiar de año se mantiene el mes elegido si existe en ese año; si no, todo el año
  const mes = selMes.value;
  pintarMeses(selAnio.value);
  selMes.value = [...selMes.options].some((o) => o.value === mes) && mes !== LIBRE ? mes : "0";
  desdeSelectores();
});
selMes.addEventListener("change", desdeSelectores);
