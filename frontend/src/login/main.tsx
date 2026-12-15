/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Entrada de la pantalla de ingreso (plantilla panel/login.html). */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Login from "./Login";
import "./login.css";

createRoot(document.getElementById("raiz") as HTMLElement).render(<StrictMode><Login /></StrictMode>);
