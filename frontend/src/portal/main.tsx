/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Entrada del portal WiFi «El Rey Invita» (plantilla portal/index.html). */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Portal from "./Portal";
import "./styles.css";

createRoot(document.getElementById("raiz") as HTMLElement).render(<StrictMode><Portal /></StrictMode>);
