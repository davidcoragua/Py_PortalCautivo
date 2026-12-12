/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Módulos del menú lateral y sus submódulos, igual que en los demás sistemas del castillo. */
import { estado, fmt } from "./comun.js";

export const MODULOS = {
  resumen: { titulo: "Inicio", lema: "Cómo crece la comunidad conectada del castillo" },
  antenas: { titulo: "Antenas WiFi", lema: "Dónde se conectan más los visitantes del castillo" },
  clientes: { titulo: "Clientes", lema: "Todas las personas que se sumaron a la red por el portal" },
  usuarios: { titulo: "Usuarios y auditoría", lema: "Quién puede ingresar al panel y qué hizo", solo: "soporte" },
};

// Grupos de submódulos de cada módulo. «solo»: única área que lo ve · «filtro»: filtros de la lista de clientes
const SUBMODULOS = {
  resumen: [
    ["", [{ id: "general", t: "Resumen general", ico: "cuadros" }]],
  ],
  antenas: [
    ["Monitoreo", [
      { id: "rendimiento", t: "Rendimiento", ico: "grafico" },
      { id: "calor", t: "Mapa de calor", ico: "cuadros" }]],
    ["Configuración", [
      { id: "gestion", t: "Administrar antenas", ico: "ajustes", solo: "soporte" }]],
  ],
  clientes: [
    ["Directorio", [
      { id: "todos", t: "Todos los clientes", ico: "personas", filtro: {} },
      { id: "frecuentes", t: "Más frecuentes", ico: "estrella", filtro: { orden: "visitas" }, sinContador: true },
      { id: "promociones", t: "Aceptan promociones", ico: "megafono", filtro: { promos: "1" } }]],
    ["Procedencia", [
      { id: "local", t: "Locales", ico: "casa", filtro: { tipo: "local" } },
      { id: "region", t: "Otras regiones", ico: "mapa", filtro: { tipo: "region" } },
      { id: "pais", t: "Extranjeros", ico: "avion", filtro: { tipo: "pais" } }]],
  ],
  usuarios: [
    ["Accesos", [{ id: "colaboradores", t: "Colaboradores", ico: "usuario" }]],
    ["Seguridad", [{ id: "actividad", t: "Registro de actividad", ico: "escudo" }]],
  ],
};

const permitido = (item) => !item.solo || estado.yo?.rol === item.solo;

/** Grupos visibles para la persona que ingresó: [[nombre del grupo, [submódulos]], …] */
export const gruposDe = (modulo) => (SUBMODULOS[modulo] || [])
  .map(([grupo, items]) => [grupo, items.filter(permitido)])
  .filter(([, items]) => items.length);

/** Submódulos visibles de un módulo, en orden. */
export const submodulosDe = (modulo) => gruposDe(modulo).flatMap(([, items]) => items);

/* ---------------- contadores junto a cada submódulo ---------------- */
const contadores = {};
let alCambiar = () => {};
export const alCambiarContadores = (fn) => { alCambiar = fn; };
export const leerContador = (modulo, sub) => contadores[`${modulo}/${sub}`] || "";
export function contador(modulo, sub, valor) {
  contadores[`${modulo}/${sub}`] = valor ? fmt.format(valor) : "";
  if (estado.vista === modulo) alCambiar();
}
