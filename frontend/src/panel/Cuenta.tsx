/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Cuenta del colaborador: perfil al pie del menú, cambio de contraseña y salida. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { postJson, type Yo } from "./api";
import { aviso, iniciales } from "./formato";
import { Ico } from "./iconos";

const AREA_CORTA: Record<string, string> = { soporte: "Soporte y Redes", comercial: "Área Comercial" };

/** Perfil de la persona al pie de la barra oscura: contraseña y salida. */
export function Perfil({ yo, alCambiarClave }: { yo: Yo | null; alCambiarClave: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const clic = (e: MouseEvent) => { if (!(e.target as Element).closest(".yo")) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener("click", clic);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("click", clic); document.removeEventListener("keydown", tecla); };
  }, [abierto]);

  const [nombre, apellido] = (yo?.nombre || yo?.usuario || "").split(" ");
  const ini = yo ? iniciales(nombre, apellido) : "··";
  const salir = async () => {
    await postJson("/admin/api/logout");
    location.replace("/admin/login");
  };
  return (
    <div className="yo">
      <button className="yo__btn" id="btnYo" type="button" aria-haspopup="true" aria-expanded={abierto} aria-label="Mi perfil" ref={boton}
        onClick={(e) => { e.stopPropagation(); setAbierto(!abierto); }}>
        <span className="avatar" id="yoIni">{ini}</span>
        <span className="yo__txt"><b id="yoNombre">{yo ? yo.nombre : "Cargando…"}</b>
          <small id="yoUsuario">{yo ? `${String(yo.usuario).toUpperCase()} · ${AREA_CORTA[yo.rol] || yo.area}` : ""}</small></span>
        <Ico nombre="flechaArriba" className="yo__flecha" />
      </button>
      <div className="menu menu--yo" id="menuYo" role="menu" hidden={!abierto}>
        <div className="menu__cab"><span className="avatar" id="yoIni2">{ini}</span>
          <span><b id="yoNombre2">{yo?.nombre}</b><small id="yoArea">{yo ? `${yo.usuario} · ${yo.area}` : ""}</small></span></div>
        <hr />
        <button role="menuitem" type="button" id="abrirClave" onClick={() => { setAbierto(false); alCambiarClave(); }}>Cambiar mi contraseña</button>
        <hr />
        <button role="menuitem" type="button" id="salir" className="menu__salir" onClick={() => { setAbierto(false); salir(); }}>Cerrar sesión</button>
      </div>
    </div>
  );
}

/** Cambiar mi contraseña. obligatorio = la persona tiene una clave temporal y no puede seguir sin crear la suya. */
export function ModalClave({ abierto, obligatorio, alCerrar, alGuardar }:
  { abierto: boolean; obligatorio: boolean; alCerrar: () => void; alGuardar: (eraObligatorio: boolean) => void }) {
  const vacio = { actual: "", nueva: "", repite: "" };
  const [f, setF] = useState(vacio);
  const [error, setError] = useState("");
  const actual = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!abierto) return;
    setF(vacio);
    setError("");
    const t = setTimeout(() => actual.current?.focus(), 50);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, obligatorio]);

  const cerrar = () => { if (!obligatorio) alCerrar(); };
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  });

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.actual || !f.nueva) return setError("Completa todos los campos.");
    if (f.nueva !== f.repite) return setError("Las contraseñas nuevas no coinciden.");
    const r = await postJson("/admin/api/mi-clave", { actual: f.actual, nueva: f.nueva });
    if (!r.ok) return setError(r.error || "");
    aviso("✔ Contraseña actualizada");
    alGuardar(obligatorio);
  };
  const campo = (k: keyof typeof vacio) => ({
    value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setError(""); },
  });

  return (
    <div className="modal" id="modalClave" hidden={!abierto} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <form className="modal__caja" id="formClave" noValidate onSubmit={enviar}>
        <h2 id="claveTitulo">{obligatorio ? "Crea tu contraseña personal" : "Cambiar mi contraseña"}</h2>
        <p className="modal__sub" id="claveSub">{obligatorio
          ? "Estás usando una contraseña temporal. Crea una nueva de al menos 12 caracteres (una frase fácil de recordar es ideal)."
          : "Usa al menos 12 caracteres. Una frase fácil de recordar es ideal; evita contraseñas comunes o parecidas a tu código."}</p>
        <div className="form__error" id="claveError" role="alert" hidden={!error}>{error}</div>
        <label className="campo"><span>Contraseña actual</span><input className="input" type="password" name="actual" autoComplete="current-password" ref={actual} {...campo("actual")} /></label>
        <label className="campo"><span>Nueva contraseña</span><input className="input" type="password" name="nueva" autoComplete="new-password" {...campo("nueva")} /></label>
        <label className="campo"><span>Repite la nueva contraseña</span><input className="input" type="password" name="repite" autoComplete="new-password" {...campo("repite")} /></label>
        <div className="modal__acciones">
          <button className="btn" type="button" id="cancelarClave" hidden={obligatorio} onClick={cerrar}>Cancelar</button>
          <button className="btn btn--p" type="submit">Guardar contraseña</button>
        </div>
      </form>
    </div>
  );
}
