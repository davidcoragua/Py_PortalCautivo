/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Usuarios y auditoría» (solo Soporte, Redes y Telecomunicaciones): cuentas y registro de actividad. */
import { $, esc, api, postJson, aviso, cargarEn, hace, fHora, iniciales } from "./comun.js";
import { contador } from "./modulos.js";

const AREA_TXT = { soporte: "Soporte, Redes y Telecom.", comercial: "Área Comercial" };
const PERMISOS = {
  comercial: "Podrá ver el resumen, las antenas y los clientes, y descargar el Excel para campañas. No puede cambiar antenas ni cuentas.",
  soporte: "Acceso total: además de todo lo comercial, gestiona antenas, cuentas de colaboradores y revisa el registro de actividad.",
};
const ACCIONES = {
  login_ok: "Ingresó", login_fallido: "Intento fallido", login_bloqueado: "Bloqueado por intentos",
  acceso_denegado: "Acceso denegado", usuario_creado: "Creó cuenta", usuario_modificado: "Modificó cuenta",
  clave_cambiada: "Cambió su contraseña", antena_guardada: "Editó antena", exportacion: "Descargó Excel",
};
const ACCIONES_DE_RIESGO = ["login_fallido", "login_bloqueado", "acceso_denegado"];

/** Contraseña temporal fácil de dictar, ej. KmPa-472xQtz (sin letras o números que se confundan). */
function claveTemporal() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz", nums = "23456789";
  const azar = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  let c = "";
  for (let i = 0; i < 8; i++) c += letras[azar(letras.length)];
  return c.slice(0, 4) + "-" + nums[azar(8)] + nums[azar(8)] + nums[azar(8)] + c.slice(4);
}

export async function cargar() {
  const r = await cargarEn($("#vista-usuarios"), Promise.all([api("/admin/api/usuarios"), api("/admin/api/auditoria")]),
    "No se pudo cargar la lista de usuarios");
  if (!r) return;
  const [u, a] = r;
  contador("usuarios", "colaboradores", u.usuarios.length);
  contador("usuarios", "actividad", a.eventos.length);
  pintarColaboradores(u);
  pintarActividad(a.eventos);
}

function pintarColaboradores(u) {
  $("#tbodyUsuarios").innerHTML = u.usuarios.map((x) => {
    const soyYo = x.id === u.yo;
    const estadoCuenta = !x.activo ? '<span class="badge b-demo">Desactivada</span>'
      : x.debe_cambiar ? '<span class="badge b-local">Clave temporal</span>' : '<span class="badge b-ok">Activa</span>';
    const area = soyYo ? `<span class="badge b-${x.rol}">${AREA_TXT[x.rol]}</span>` : `
      <select class="input" data-rol aria-label="Área de ${esc(x.usuario)}">
        ${Object.keys(AREA_TXT).map((k) => `<option value="${k}"${k === x.rol ? " selected" : ""}>${AREA_TXT[k]}</option>`).join("")}
      </select>`;
    const acciones = soyYo ? "" : `
      <button class="btn" data-reset>Restablecer clave</button>
      <button class="btn" data-activo="${x.activo ? 0 : 1}">${x.activo ? "Desactivar" : "Activar"}</button>`;
    return `
    <tr data-id="${x.id}" data-codigo="${esc(x.usuario)}" class="${x.activo ? "" : "fila-inactiva"}">
      <td><div class="cel-cliente"><span class="avatar">${esc(iniciales(...x.nombre.split(" ")))}</span>
        <div><b>${esc(x.nombre)}</b><small>${esc(x.usuario)}${soyYo ? " · tú" : ""}</small></div></div></td>
      <td>${area}</td>
      <td>${estadoCuenta}</td>
      <td>${x.ultimo_acceso ? hace(x.ultimo_acceso) : "Nunca"}</td>
      <td><div class="acciones-usuario">${acciones}</div></td>
    </tr>`;
  }).join("");
}

function pintarActividad(eventos) {
  const clase = (accion) => (ACCIONES_DE_RIESGO.includes(accion) ? "b-error" : accion === "login_ok" ? "b-ok" : "b-local");
  $("#tbodyAuditoria").innerHTML = eventos.length ? eventos.map((e) => `
    <tr><td>${fHora(e.fecha)}</td><td><b>${esc(e.usuario || "—")}</b></td>
      <td><span class="badge ${clase(e.accion)}">${esc(ACCIONES[e.accion] || e.accion)}</span></td>
      <td>${esc(e.detalle || "")}</td><td><small>${esc(e.ip || "")}</small></td></tr>`).join("")
    : '<tr><td colspan="5"><div class="vacio">Sin actividad registrada</div></td></tr>';
}

/* ---------------- acciones sobre las cuentas ---------------- */
const editar = (id, cambios) => postJson(`/admin/api/usuarios/${id}`, cambios);

$("#tbodyUsuarios").addEventListener("change", async (e) => {
  if (!e.target.matches("[data-rol]")) return;
  const tr = e.target.closest("tr");
  const r = await editar(tr.dataset.id, { rol: e.target.value });
  aviso(r.ok ? `✔ ${tr.dataset.codigo} ahora es de ${AREA_TXT[e.target.value]}` : r.error);
  cargar();
});

$("#tbodyUsuarios").addEventListener("click", async (e) => {
  const tr = e.target.closest("tr");
  if (!tr) return;
  const codigo = tr.dataset.codigo;
  if (e.target.closest("[data-reset]")) {
    const clave = claveTemporal();
    if (!confirm(`Se asignará a ${codigo} esta contraseña temporal:\n\n${clave}\n\nDeberá cambiarla al ingresar y se cerrarán sus sesiones abiertas. ¿Continuar?`)) return;
    const r = await editar(tr.dataset.id, { clave });
    if (r.ok) alert(`Contraseña temporal de ${codigo}:\n\n${clave}\n\nEntrégala en persona; no se volverá a mostrar.`);
    else aviso(r.error);
    cargar();
  }
  const boton = e.target.closest("[data-activo]");
  if (boton) {
    const activar = boton.dataset.activo === "1";
    if (!activar && !confirm(`¿Desactivar la cuenta de ${codigo}? No podrá ingresar y se cerrarán sus sesiones.`)) return;
    const r = await editar(tr.dataset.id, { activo: activar });
    aviso(r.ok ? `✔ Cuenta ${activar ? "activada" : "desactivada"}` : r.error);
    cargar();
  }
});

/* ---------------- nuevo colaborador ---------------- */
const form = $("#nuevoUsuario");
const pintarPermisos = () => { $("#permisosArea").textContent = PERMISOS[form.rol.value]; };
pintarPermisos();
form.rol.addEventListener("change", pintarPermisos);
form.usuario.addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase(); });
$("#generarClave").addEventListener("click", () => { form.clave.value = claveTemporal(); });
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.clave.value) form.clave.value = claveTemporal();
  const datos = { usuario: form.usuario.value.trim(), nombre: form.nombre.value.trim(), rol: form.rol.value, clave: form.clave.value };
  const r = await postJson("/admin/api/usuarios", datos);
  if (!r.ok) return aviso(r.error);
  alert(`Cuenta creada para ${datos.nombre} (${datos.usuario.toUpperCase()}).\n\nContraseña temporal: ${datos.clave}\n\nEntrégala en persona; deberá cambiarla en su primer ingreso.`);
  form.reset();
  pintarPermisos();
  cargar();
});
