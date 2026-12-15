/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulo «Usuarios y auditoría» (solo Soporte, Redes y Telecomunicaciones): cuentas y registro de actividad. */
import { useState, type FormEvent } from "react";
import { api, postJson, type Colaborador, type Evento, type ListaUsuarios } from "./api";
import { usePanel, useCargando, useRecarga } from "./contexto";
import { aviso, fHora, hace, iniciales } from "./formato";

const AREA_TXT: Record<string, string> = { soporte: "Soporte, Redes y Telecom.", comercial: "Área Comercial" };
const PERMISOS: Record<string, string> = {
  comercial: "Podrá ver el resumen, las antenas y los clientes, y descargar el Excel para campañas. No puede cambiar antenas ni cuentas.",
  soporte: "Acceso total: además de todo lo comercial, gestiona antenas, cuentas de colaboradores y revisa el registro de actividad.",
};
const ACCIONES: Record<string, string> = {
  login_ok: "Ingresó", login_fallido: "Intento fallido", login_bloqueado: "Bloqueado por intentos",
  acceso_denegado: "Acceso denegado", usuario_creado: "Creó cuenta", usuario_modificado: "Modificó cuenta",
  clave_cambiada: "Cambió su contraseña", antena_guardada: "Editó antena", exportacion: "Descargó Excel",
  totp_activado: "Activó verificación en dos pasos",
};
const ACCIONES_DE_RIESGO = ["login_fallido", "login_bloqueado", "acceso_denegado"];

/** Contraseña temporal fácil de dictar, ej. KmPa-472xQtz (sin letras o números que se confundan). */
function claveTemporal() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz", nums = "23456789";
  const azar = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  let c = "";
  for (let i = 0; i < 8; i++) c += letras[azar(letras.length)];
  return c.slice(0, 4) + "-" + nums[azar(8)] + nums[azar(8)] + nums[azar(8)] + c.slice(4);
}

export default function Usuarios({ oculto }: { oculto: boolean }) {
  const p = usePanel();
  const [u, setU] = useState<ListaUsuarios | null>(null);
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [cargando, cargarEn] = useCargando();

  const cargar = async () => {
    const r = await cargarEn(Promise.all([api<ListaUsuarios>("/admin/api/usuarios"), api<{ eventos: Evento[] }>("/admin/api/auditoria")]),
      "No se pudo cargar la lista de usuarios");
    if (!r) return;
    const [lista, a] = r;
    p.contador("usuarios", "colaboradores", lista.usuarios.length);
    p.contador("usuarios", "actividad", a.eventos.length);
    setU(lista);
    setEventos(a.eventos);
  };
  useRecarga("usuarios", cargar);

  const es = (sub: string) => p.vista === "usuarios" && p.sub !== sub;
  const clase = (accion: string) => (ACCIONES_DE_RIESGO.includes(accion) ? "b-error" : accion === "login_ok" ? "b-ok" : "b-local");
  return (
    <section id="vista-usuarios" data-vista-panel="usuarios" hidden={oculto} className={cargando ? "cargando" : undefined}>
      <div className="rej">
        <section className="bloque s8" data-sub="colaboradores" hidden={es("colaboradores")}>
          <header className="bloque__cab"><h2>Colaboradores con acceso al panel</h2><small>Área Comercial y Soporte, Redes y Telecomunicaciones</small></header>
          <div className="tabla">
            <table className="gestion">
              <thead><tr><th>Colaborador</th><th>Área</th><th>Estado</th><th>Último ingreso</th><th></th></tr></thead>
              <tbody id="tbodyUsuarios">
                {u && u.usuarios.map((x) => <FilaUsuario key={`${x.id}|${x.rol}`} x={x} soyYo={x.id === u.yo} alCambiar={cargar} />)}
              </tbody>
            </table>
          </div>
        </section>
        <section className="bloque s4" data-sub="colaboradores" hidden={es("colaboradores")}>
          <header className="bloque__cab"><h2>Nuevo colaborador</h2></header>
          <div className="bloque__cuerpo">
            <p className="nota">Recibirá una contraseña temporal que deberá cambiar al ingresar. En su primer ingreso configurará la verificación en dos pasos con una app de autenticación.</p>
            <NuevoUsuario alCrear={cargar} />
          </div>
        </section>
        <section className="bloque s12" data-sub="actividad" hidden={es("actividad")}>
          <header className="bloque__cab"><h2>Registro de actividad</h2><small>Ingresos, intentos fallidos, cambios de cuentas y antenas, y descargas de Excel</small></header>
          <div className="tabla">
            <table className="gestion">
              <thead><tr><th>Fecha</th><th>Colaborador</th><th>Acción</th><th>Detalle</th><th>IP</th></tr></thead>
              <tbody id="tbodyAuditoria">
                {eventos && (eventos.length ? eventos.map((e, i) => (
                  <tr key={i}><td>{fHora(e.fecha)}</td><td><b>{e.usuario || "—"}</b></td>
                    <td><span className={`badge ${clase(e.accion)}`}>{ACCIONES[e.accion] || e.accion}</span></td>
                    <td>{e.detalle || ""}</td><td><small>{e.ip || ""}</small></td></tr>
                )) : <tr><td colSpan={5}><div className="vacio">Sin actividad registrada</div></td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
  );
}

/* ---------------- acciones sobre las cuentas ---------------- */
const editar = (id: number, cambios: object) => postJson(`/admin/api/usuarios/${id}`, cambios);

function FilaUsuario({ x, soyYo, alCambiar }: { x: Colaborador; soyYo: boolean; alCambiar: () => void }) {
  const codigo = x.usuario;
  const estadoCuenta = !x.activo ? <span className="badge b-demo">Desactivada</span>
    : x.debe_cambiar ? <span className="badge b-local">Clave temporal</span> : <span className="badge b-ok">Activa</span>;
  const dosPasos = x.totp
    ? <span className="badge b-ok" title="Verificación en dos pasos activa">2 pasos ✓</span>
    : <span className="badge b-nopromo" title="Configurará su app de autenticación en el próximo ingreso">2 pasos pendiente</span>;

  const cambiarRol = async (rol: string) => {
    const r = await editar(x.id, { rol });
    aviso(r.ok ? `✔ ${codigo} ahora es de ${AREA_TXT[rol]}` : r.error);
    alCambiar();
  };
  const restablecer = async () => {
    const clave = claveTemporal();
    if (!confirm(`Se asignará a ${codigo} esta contraseña temporal:\n\n${clave}\n\nDeberá cambiarla al ingresar y se cerrarán sus sesiones abiertas. ¿Continuar?`)) return;
    const r = await editar(x.id, { clave });
    if (r.ok) alert(`Contraseña temporal de ${codigo}:\n\n${clave}\n\nEntrégala en persona; no se volverá a mostrar.`);
    else aviso(r.error);
    alCambiar();
  };
  const reiniciarTotp = async () => {
    if (!confirm(`¿Reiniciar la verificación en dos pasos de ${codigo}? Úsalo si perdió o cambió su celular: en su próximo ingreso escaneará un código QR nuevo y se cerrarán sus sesiones abiertas.`)) return;
    const r = await editar(x.id, { totp: false });
    aviso(r.ok ? `✔ Verificación en dos pasos de ${codigo} reiniciada` : r.error);
    alCambiar();
  };
  const activar = async () => {
    const act = !x.activo;
    if (!act && !confirm(`¿Desactivar la cuenta de ${codigo}? No podrá ingresar y se cerrarán sus sesiones.`)) return;
    const r = await editar(x.id, { activo: act });
    aviso(r.ok ? `✔ Cuenta ${act ? "activada" : "desactivada"}` : r.error);
    alCambiar();
  };

  const [nombre, apellido] = x.nombre.split(" ");
  return (
    <tr data-id={x.id} data-codigo={codigo} className={x.activo ? "" : "fila-inactiva"}>
      <td><div className="cel-cliente"><span className="avatar">{iniciales(nombre, apellido)}</span>
        <div><b>{x.nombre}</b><small>{x.usuario}{soyYo ? " · tú" : ""}</small></div></div></td>
      <td>{soyYo ? <span className={`badge b-${x.rol}`}>{AREA_TXT[x.rol]}</span> : (
        <select className="input" data-rol aria-label={`Área de ${x.usuario}`} defaultValue={x.rol} onChange={(e) => cambiarRol(e.target.value)}>
          {Object.keys(AREA_TXT).map((k) => <option key={k} value={k}>{AREA_TXT[k]}</option>)}
        </select>
      )}</td>
      <td>{estadoCuenta} {dosPasos}</td>
      <td>{x.ultimo_acceso ? hace(x.ultimo_acceso) : "Nunca"}</td>
      <td><div className="acciones-usuario">{!soyYo && <>
        <button className="btn" type="button" onClick={restablecer}>Restablecer clave</button>
        {x.totp ? <button className="btn" type="button" onClick={reiniciarTotp}>Reiniciar verificación en dos pasos</button> : null}
        <button className="btn" type="button" onClick={activar}>{x.activo ? "Desactivar" : "Activar"}</button>
      </>}</div></td>
    </tr>
  );
}

/* ---------------- nuevo colaborador ---------------- */
function NuevoUsuario({ alCrear }: { alCrear: () => void }) {
  const vacio = { usuario: "", nombre: "", rol: "comercial", clave: "" };
  const [f, setF] = useState(vacio);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const clave = f.clave || claveTemporal();
    if (!f.clave) setF({ ...f, clave });
    const datos = { usuario: f.usuario.trim(), nombre: f.nombre.trim(), rol: f.rol, clave };
    const r = await postJson("/admin/api/usuarios", datos);
    if (!r.ok) return aviso(r.error);
    alert(`Cuenta creada para ${datos.nombre} (${datos.usuario.toUpperCase()}).\n\nContraseña temporal: ${datos.clave}\n\nEntrégala en persona; deberá cambiarla en su primer ingreso.`);
    setF(vacio);
    alCrear();
  };
  return (
    <form className="form-usuario" id="nuevoUsuario" noValidate onSubmit={enviar}>
      <label className="campo"><span>Código de colaborador</span><input className="input" name="usuario" placeholder="Ej. CH0347" maxLength={30} autoComplete="off" spellCheck={false}
        value={f.usuario} onChange={(e) => setF({ ...f, usuario: e.target.value.toUpperCase() })} /></label>
      <label className="campo"><span>Nombre completo</span><input className="input" name="nombre" placeholder="Ej. María Torres" maxLength={60} autoComplete="off"
        value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
      <label className="campo"><span>Área</span>
        <select className="input" name="rol" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
          <option value="comercial">Área Comercial</option>
          <option value="soporte">Soporte, Redes y Telecomunicaciones</option>
        </select>
      </label>
      <label className="campo"><span>Contraseña temporal</span>
        <div className="fila-clave"><input className="input" name="clave" autoComplete="new-password" spellCheck={false}
          value={f.clave} onChange={(e) => setF({ ...f, clave: e.target.value })} />
          <button className="btn" type="button" id="generarClave" onClick={() => setF({ ...f, clave: claveTemporal() })}>Generar</button></div>
      </label>
      <p className="permisos" id="permisosArea">{PERMISOS[f.rol]}</p>
      <button className="btn btn--p ancho" type="submit">Crear cuenta</button>
    </form>
  );
}
