/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* =========================================================
   Mini librería de gráficos SVG (sin dependencias externas)
   area(), barras(), barrasH(), dona(), mapaCalor() dibujan dentro de un contenedor;
   el componente <Grafico> de React los llama cuando cambian los datos o el ancho.
   Guía visual de los sistemas del castillo: rejilla #E4E9F0, columnas con
   esquinas de 3px y los colores de gráficos en el orden de PALETA.
   ========================================================= */
const NS = "http://www.w3.org/2000/svg";
export const fmt = new Intl.NumberFormat("es-PE");
// Colores de gráficos de la guía, usados siempre en este orden
export const PALETA = ["#004C94", "#3C93FA", "#0FA69D", "#73CC80", "#006ECF", "#00D4C6", "#028183", "#52647A"];
const REJILLA = "#e2e8ef";   // misma línea que el ERP

type Attrs = Record<string, string | number>;
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, padre?: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (padre) padre.appendChild(n);
  return n;
}
// Máximo del eje = 4 × un paso "redondo" (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10 × 10ⁿ), siempre entero
function escalaMax(v: number) {
  if (v <= 4) return 4;
  const crudo = v / 4, p = Math.pow(10, Math.floor(Math.log10(crudo)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    const paso = m * p;
    if (paso >= crudo && Number.isInteger(paso)) return paso * 4;
  }
  return Math.ceil(crudo) * 4;
}
function tooltip(cont: HTMLElement) {
  let t = cont.querySelector<HTMLDivElement>(".tooltip");
  if (!t) { t = document.createElement("div"); t.className = "tooltip"; cont.appendChild(t); }
  const caja = t;
  return {
    mostrar(x: number, y: number, html: string) { caja.innerHTML = html; caja.style.left = x + "px"; caja.style.top = y + "px"; caja.classList.add("visible"); },
    ocultar() { caja.classList.remove("visible"); },
  };
}
function vacio(cont: HTMLElement, msg = "Sin datos en este periodo") {
  cont.innerHTML = `<div class="vacio">${msg}</div>`;
}
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

export interface PuntoArea { etiqueta: string; titulo?: string; valores: Record<string, number> }
export interface Serie { clave: string; nombre: string; color: string; relleno?: number; grosor?: number; punteado?: boolean }

/** Área + línea con varias series. */
export function area(cont: HTMLElement, puntos: PuntoArea[], series: Serie[], alto = 260) {
  cont.innerHTML = "";
  if (!puntos.length || puntos.every((p) => series.every((s) => !p.valores[s.clave]))) return vacio(cont);
  const W = Math.max(cont.clientWidth, 280), H = alto, m = { t: 12, r: 12, b: 26, l: 36 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = escalaMax(Math.max(...puntos.flatMap((p) => series.map((s) => p.valores[s.clave]))));
  const x = (i: number) => m.l + (puntos.length === 1 ? iw / 2 : (i * iw) / (puntos.length - 1));
  const y = (v: number) => m.t + ih - (v / max) * ih;
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, cont);

  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, stroke: REJILLA }, svg);
    el("text", { x: m.l - 8, y: yy + 3, "text-anchor": "end" }, svg).textContent = fmt.format(Math.round(v));
  }
  const paso = Math.max(1, Math.ceil(puntos.length / Math.floor(iw / 64)));
  puntos.forEach((p, i) => {
    if (i % paso === 0 || i === puntos.length - 1)
      el("text", { x: x(i), y: H - 6, "text-anchor": "middle" }, svg).textContent = p.etiqueta;
  });

  const defs = el("defs", {}, svg);
  series.forEach((s, si) => {
    const id = `deg-${cont.id}-${si}`;
    const g = el("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: "0%", "stop-color": s.color, "stop-opacity": s.relleno ?? 0.18 }, g);
    el("stop", { offset: "100%", "stop-color": s.color, "stop-opacity": 0 }, g);
    const linea = puntos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.valores[s.clave]).toFixed(1)}`).join("");
    if (s.relleno !== 0) el("path", { d: `${linea}L${x(puntos.length - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: `url(#${id})` }, svg);
    const path = el("path", { d: linea, fill: "none", stroke: s.color, "stroke-width": s.grosor || 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    if (s.punteado) path.setAttribute("stroke-dasharray", "5 4");
    else {
      // pathLength=1: el trazo se anima completo aunque el SVG aún no esté en la página
      path.setAttribute("pathLength", "1");
      path.style.strokeDasharray = "1"; path.style.strokeDashoffset = "1";
      path.getBoundingClientRect();
      path.style.transition = "stroke-dashoffset .9s cubic-bezier(.22,1,.36,1)"; path.style.strokeDashoffset = "0";
    }
  });

  const guia = el("line", { y1: m.t, y2: m.t + ih, stroke: "#9aa8b8", "stroke-dasharray": "3 3", opacity: 0 }, svg);
  const marcas = series.map((s) => el("circle", { r: 4, fill: "#fff", stroke: s.color, "stroke-width": 2, opacity: 0 }, svg));
  const tt = tooltip(cont);
  const zona = el("rect", { x: m.l, y: m.t, width: iw, height: ih, class: "zona-hover" }, svg);
  zona.addEventListener("mousemove", (ev) => {
    const r = svg.getBoundingClientRect(), k = W / r.width;
    const px = (ev.clientX - r.left) * k;
    const i = Math.max(0, Math.min(puntos.length - 1, Math.round(((px - m.l) / iw) * (puntos.length - 1))));
    const p = puntos[i];
    guia.setAttribute("x1", String(x(i))); guia.setAttribute("x2", String(x(i))); guia.setAttribute("opacity", "1");
    series.forEach((s, si) => {
      marcas[si].setAttribute("cx", String(x(i))); marcas[si].setAttribute("cy", String(y(p.valores[s.clave]))); marcas[si].setAttribute("opacity", "1");
    });
    const filas = series.map((s) => `<div>${esc(s.nombre)}: <b class="num" style="display:inline">${fmt.format(p.valores[s.clave])}</b></div>`).join("");
    tt.mostrar(x(i) / k, y(Math.max(...series.map((s) => p.valores[s.clave]))) / k, `<b>${esc(p.titulo || p.etiqueta)}</b>${filas}`);
  });
  zona.addEventListener("mouseleave", () => { tt.ocultar(); guia.setAttribute("opacity", "0"); marcas.forEach((c) => c.setAttribute("opacity", "0")); });
}

export interface PuntoBarra { etiqueta: string; titulo?: string; valor: number }

/** Columnas verticales al estilo del ERP. El pico del periodo se resalta con el color «pico». */
export function barras(cont: HTMLElement, puntos: PuntoBarra[],
  { color = PALETA[1], pico: colorPico = PALETA[0], resaltar = true, alto = 200, sufijo = "conexiones" } = {}) {
  cont.innerHTML = "";
  if (!puntos.some((p) => p.valor)) return vacio(cont);
  const W = Math.max(cont.clientWidth, 280), H = alto, m = { t: 8, r: 4, b: 22, l: 34 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = escalaMax(Math.max(...puntos.map((p) => p.valor)));
  const pico = Math.max(...puntos.map((p) => p.valor));
  const gw = iw / puntos.length, bw = Math.max(Math.min(22, gw - 6), 2);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, cont);
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = m.t + ih - (v / max) * ih;
    el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, stroke: REJILLA }, svg);
    el("text", { x: m.l - 6, y: yy + 3, "text-anchor": "end" }, svg).textContent = fmt.format(Math.round(v));
  }
  const tt = tooltip(cont);
  const paso = Math.max(1, Math.ceil(puntos.length / Math.floor(iw / 30)));
  puntos.forEach((p, i) => {
    const h = (p.valor / max) * ih, bx = m.l + i * gw + (gw - bw) / 2;
    const r = el("rect", { x: bx, y: m.t + ih, width: bw, height: 0, rx: 3, fill: resaltar && p.valor === pico ? colorPico : color }, svg);
    requestAnimationFrame(() => {
      r.style.transition = `y .6s cubic-bezier(.22,1,.36,1) ${i * 12}ms, height .6s cubic-bezier(.22,1,.36,1) ${i * 12}ms`;
      r.setAttribute("y", String(m.t + ih - h)); r.setAttribute("height", String(h));
    });
    if (i % paso === 0) el("text", { x: bx + bw / 2, y: H - 6, "text-anchor": "middle" }, svg).textContent = p.etiqueta;
    const z = el("rect", { x: m.l + i * gw, y: m.t, width: gw, height: ih, class: "zona-hover" }, svg);
    z.addEventListener("mouseenter", () => {
      const k = W / svg.getBoundingClientRect().width;
      r.setAttribute("opacity", ".8");
      tt.mostrar((bx + bw / 2) / k, (m.t + ih - h) / k, `<b>${esc(p.titulo || p.etiqueta)}</b>${fmt.format(p.valor)} ${sufijo}`);
    });
    z.addEventListener("mouseleave", () => { r.setAttribute("opacity", "1"); tt.ocultar(); });
  });
}

export interface ItemBarraH { nombre: string; detalle?: string; valor: number; color?: string }

/** Barras horizontales (HTML, igual que .hbar del ERP). */
export function barrasH(cont: HTMLElement, items: ItemBarraH[], { sufijo = "" } = {}) {
  if (!items.length) return vacio(cont);
  const max = Math.max(...items.map((i) => i.valor)) || 1;
  cont.innerHTML = `<div class="hbar">${items.map((i) => `
    <div><span title="${esc(i.nombre)}${i.detalle ? " · " + esc(i.detalle) : ""}">${esc(i.nombre)}${i.detalle ? `<small>${esc(i.detalle)}</small>` : ""}</span>
      <i><b style="--c:${i.color || PALETA[0]}" data-w="${(i.valor / max) * 100}"></b></i>
      <em>${fmt.format(i.valor)}${sufijo}</em></div>`).join("")}</div>`;
  requestAnimationFrame(() => cont.querySelectorAll<HTMLElement>(".hbar b").forEach((r) => { r.style.width = r.dataset.w + "%"; }));
}

/** Mini línea de tendencia de los KPI (igual que el ERP): puntos del polyline. */
export function puntosSpark(valores: number[], w = 64, h = 28) {
  const mx = Math.max(...valores), mn = Math.min(...valores);
  return valores.map((x, i) => `${((i / (valores.length - 1)) * w).toFixed(1)},${(h - 3 - ((x - mn) / (mx - mn || 1)) * (h - 6)).toFixed(1)}`).join(" ");
}

export interface ItemDona { nombre: string; valor: number; color: string }

/** Dona con leyenda. */
export function dona(cont: HTMLElement, items: ItemDona[], { centro = "total" } = {}) {
  const total = items.reduce((a, i) => a + i.valor, 0);
  if (!total) return vacio(cont);
  cont.innerHTML = "";
  const caja = document.createElement("div"); caja.className = "dona"; cont.appendChild(caja);
  const svg = el("svg", { viewBox: "0 0 120 120", role: "img" }, caja);
  const R = 48, C = 2 * Math.PI * R;
  el("circle", { cx: 60, cy: 60, r: R, fill: "none", stroke: "#eef2f6", "stroke-width": 14 }, svg);
  let acum = 0;
  items.forEach((i, idx) => {
    if (!i.valor) return;
    const frac = i.valor / total;
    const c = el("circle", { cx: 60, cy: 60, r: R, fill: "none", stroke: i.color, "stroke-width": 14,
      "stroke-dasharray": `0 ${C}`, transform: `rotate(${-90 + acum * 360} 60 60)` }, svg);
    const largo = Math.max(frac * C - (items.filter((x) => x.valor).length > 1 ? 1.5 : 0), 0);
    requestAnimationFrame(() => setTimeout(() => {
      c.style.transition = "stroke-dasharray .8s cubic-bezier(.22,1,.36,1)";
      c.setAttribute("stroke-dasharray", `${largo} ${C}`);
    }, idx * 90));
    acum += frac;
  });
  el("text", { x: 60, y: 58, "text-anchor": "middle", "font-size": 19, "font-weight": 700, fill: "#2D3F54" }, svg).textContent = fmt.format(total);
  el("text", { x: 60, y: 73, "text-anchor": "middle", "font-size": 9, fill: "#8a98a8" }, svg).textContent = centro;
  const ley = document.createElement("div"); ley.className = "dona__ley";
  ley.innerHTML = items.map((i) => `<div><i style="background:${i.color}"></i><span title="${esc(i.nombre)}">${esc(i.nombre)}</span>
    <b>${fmt.format(i.valor)}</b><small>${Math.round((i.valor / total) * 100)}%</small></div>`).join("");
  caja.appendChild(ley);
}

export interface FilaCalor { nombre: string; valores: number[] }

/** Mapa de calor (HTML). Con muchas columnas (24 horas) se rotula una de cada tres; con pocas (7 días), todas. */
export function mapaCalor(cont: HTMLElement, filas: FilaCalor[], columnas: string[],
  { titulos = columnas, sufijo = "conexiones", cada = columnas.length > 12 ? 3 : 1 } = {}) {
  const max = Math.max(0, ...filas.flatMap((f) => f.valores));
  if (!max) return vacio(cont);
  const celda = (v: number) => {
    const t = v / max;  // del fondo del ERP (#f2f5f8) al azul profundo (#004C94)
    const mezcla = (a: number, b: number) => Math.round(a + (b - a) * Math.pow(t, 0.8));
    return `rgb(${mezcla(242, 0)}, ${mezcla(245, 76)}, ${mezcla(248, 148)})`;
  };
  cont.innerHTML = `<div class="calor" style="--cols:${columnas.length}">
    <div></div>${columnas.map((c, i) => `<div class="calor__col">${i % cada === 0 ? esc(c) : ""}</div>`).join("")}
    ${filas.map((f) => `<div class="calor__fila" title="${esc(f.nombre)}">${esc(f.nombre)}</div>${f.valores.map((v, i) =>
      `<div class="calor__c${v / max > 0.55 ? " oscuro" : ""}" style="background:${celda(v)}" data-tip="${esc(f.nombre)} · ${esc(titulos[i])}|${fmt.format(v)} ${sufijo}">${v && v / max > 0.75 ? fmt.format(v) : ""}</div>`).join("")}`).join("")}
  </div>`;
  const tt = tooltip(cont);
  cont.querySelectorAll<HTMLElement>(".calor__c").forEach((c) => {
    c.addEventListener("mouseenter", () => {
      const [t, v] = (c.dataset.tip || "").split("|");
      const rc = c.getBoundingClientRect(), rb = cont.getBoundingClientRect();
      tt.mostrar(rc.left - rb.left + rc.width / 2, rc.top - rb.top, `<b>${t}</b>${v}`);
    });
    c.addEventListener("mouseleave", tt.ocultar);
  });
}
